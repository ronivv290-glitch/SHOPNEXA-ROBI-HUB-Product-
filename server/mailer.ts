import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { db } from './db.ts';

export interface EmailConfigStatus {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'none';
  source: 'env' | 'db' | 'none';
  host: string;
  port: number;
  maskedUser: string;
  fromEmail: string;
}

interface ResolvedMailTransport {
  provider: 'resend' | 'smtp' | 'none';
  source: 'env' | 'db' | 'none';
  resendApiKey?: string;
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

function deriveDbCipherKey(adminEmailHash: string): Buffer {
  const baseSecret = process.env.SESSION_SECRET?.trim() || `shopnexa-smtp-v1:${adminEmailHash}`;
  return crypto.createHash('sha256').update(baseSecret).digest();
}

export function encryptSmtpSecret(plaintext: string, adminEmailHash: string): string {
  if (!plaintext) return '';
  const key = deriveDbCipherKey(adminEmailHash);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSmtpSecret(cipherText: string, adminEmailHash: string): string {
  if (!cipherText || !cipherText.includes(':')) return '';
  const parts = cipherText.split(':');
  if (parts.length !== 3) return '';
  try {
    const key = deriveDbCipherKey(adminEmailHash);
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const data = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

function maskEmailAddress(email: string): string {
  const trimmed = email.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 1) return trimmed ? '***' : '';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx);
  return `${local[0]}***${local[local.length - 1]}${domain}`;
}

function resolveMailTransport(): ResolvedMailTransport {
  const envUser = process.env.SMTP_USER?.trim() || '';
  const envPass = process.env.SMTP_PASS?.trim() || '';
  if (envUser && envPass) {
    const host = process.env.SMTP_HOST?.trim() || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT || 465);
    const from = process.env.SMTP_FROM?.trim() || `SHOPNEXA ROBI HUB <${envUser}>`;
    return {
      provider: 'smtp',
      source: 'env',
      host,
      port: Number.isFinite(port) && port > 0 ? port : 465,
      user: envUser,
      pass: envPass,
      from,
    };
  }

  const row = db
    .prepare(
      `SELECT admin_email_hash, smtp_host, smtp_port, smtp_user, smtp_pass_enc, smtp_from
       FROM admin_config
       WHERE id = 1`
    )
    .get() as
    | {
        admin_email_hash: string;
        smtp_host?: string;
        smtp_port?: number;
        smtp_user?: string;
        smtp_pass_enc?: string;
        smtp_from?: string;
      }
    | undefined;

  if (row?.smtp_user?.trim() && row?.smtp_pass_enc?.trim()) {
    const decryptedPass = decryptSmtpSecret(row.smtp_pass_enc, row.admin_email_hash || '');
    if (decryptedPass) {
      const host = row.smtp_host?.trim() || 'smtp.gmail.com';
      const port = Number(row.smtp_port || 465);
      const user = row.smtp_user.trim();
      const from = row.smtp_from?.trim() || `SHOPNEXA ROBI HUB <${user}>`;
      return {
        provider: 'smtp',
        source: 'db',
        host,
        port: Number.isFinite(port) && port > 0 ? port : 465,
        user,
        pass: decryptedPass,
        from,
      };
    }
  }

  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  if (resendKey) {
    const from = process.env.SMTP_FROM?.trim() || process.env.RESEND_FROM?.trim() || 'SHOPNEXA ROBI HUB <onboarding@resend.dev>';
    return {
      provider: 'resend',
      source: 'env',
      resendApiKey: resendKey,
      host: 'api.resend.com',
      port: 443,
      user: 'resend',
      pass: resendKey,
      from,
    };
  }

  return {
    provider: 'none',
    source: 'none',
    host: process.env.SMTP_HOST?.trim() || row?.smtp_host?.trim() || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || row?.smtp_port || 465),
    user: '',
    pass: '',
    from: '',
  };
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const cfg = resolveMailTransport();
  return {
    configured: cfg.provider !== 'none',
    provider: cfg.provider,
    source: cfg.source,
    host: cfg.host,
    port: cfg.port,
    maskedUser: cfg.user ? maskEmailAddress(cfg.user) : '',
    fromEmail: cfg.from ? cfg.from : '',
  };
}

export async function sendAdminVerificationEmail(params: {
  toEmail: string;
  otpCode: string;
  adminUsername: string;
  isTest?: boolean;
}): Promise<{ sent: boolean; provider: 'resend' | 'smtp' | 'none'; error?: string }> {
  const cfg = resolveMailTransport();
  if (cfg.provider === 'none') {
    return {
      sent: false,
      provider: 'none',
      error: 'Email SMTP or Resend is not configured on the server yet.',
    };
  }

  const subject = params.isTest
    ? 'SHOPNEXA ROBI HUB — Gmail Verification Test Successful'
    : `${params.otpCode} — SHOPNEXA ROBI HUB Admin Verification Code`;

  const textBody = params.isTest
    ? `Hello ${params.adminUsername},\n\nYour SHOPNEXA ROBI HUB Gmail verification service is working properly.\n\nTest Code: ${params.otpCode}`
    : `Hello ${params.adminUsername},\n\nYour 6-digit Admin Login Gmail Verification Code is:\n\n${params.otpCode}\n\nThis code expires in 10 minutes. Do not share this code with anyone.\nIf you did not request this login, ignore this message and check your Admin Security Logs.`;

  const escapeHtml = (s: string) =>
    s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));

  const htmlBody = `
    <div style="font-family:Arial,sans-serif;background:#09090b;color:#f4f4f5;padding:32px;border:1px solid #c9a227;">
      <div style="max-width:480px;margin:0 auto;background:#141417;border:1px solid #27272a;padding:28px;">
        <p style="font-size:12px;letter-spacing:0.2em;color:#e4c76b;margin:0 0 8px 0;font-weight:bold;">
          SHOPNEXA ROBI HUB ADMIN SECURITY
        </p>
        <h2 style="margin:0 0 12px 0;color:#ffffff;font-size:20px;">
          ${params.isTest ? 'Gmail Verification Test' : 'Verify Your Admin Gmail Login'}
        </h2>
        <p style="color:#a1a1aa;font-size:13px;line-height:1.6;margin:0 0 20px 0;">
          Hello <strong>${escapeHtml(params.adminUsername)}</strong>,<br />
          ${
            params.isTest
              ? 'Your Gmail SMTP delivery is connected and ready for 4-step Admin Verification.'
              : 'Enter the 6-digit verification code below to complete Step 4 and unlock the SHOPNEXA ROBI HUB Admin Dashboard.'
          }
        </p>
        <div style="background:#09090b;border:1px solid #c9a227;padding:18px;text-align:center;margin:0 0 20px 0;">
          <span style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:0.28em;color:#e4c76b;">
            ${escapeHtml(params.otpCode)}
          </span>
        </div>
        <p style="color:#71717a;font-size:12px;line-height:1.5;margin:0;">
          This verification code is valid for 10 minutes and can only be used once. Never share this code with anyone.
        </p>
      </div>
    </div>
  `;

  try {
    if (cfg.provider === 'resend' && cfg.resendApiKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.from,
          to: [params.toEmail],
          subject,
          text: textBody,
          html: htmlBody,
        }),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => 'Resend API request failed');
        return { sent: false, provider: 'resend', error: errText.slice(0, 240) };
      }
      return { sent: true, provider: 'resend' };
    }

    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      socketTimeout: 15000,
    });

    await transporter.sendMail({
      from: cfg.from,
      to: params.toEmail,
      subject,
      text: textBody,
      html: htmlBody,
    });

    return { sent: true, provider: 'smtp' };
  } catch (err) {
    return {
      sent: false,
      provider: cfg.provider,
      error: err instanceof Error ? err.message : 'Failed to send verification email.',
    };
  }
}
