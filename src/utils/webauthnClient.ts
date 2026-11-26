export function bufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToUint8Array(b64url: string): Uint8Array {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4);
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export async function checkBiometricSupport(): Promise<{
  supported: boolean;
  platformAuthenticatorAvailable: boolean;
}> {
  if (typeof window === 'undefined' || typeof window.PublicKeyCredential === 'undefined') {
    return { supported: false, platformAuthenticatorAvailable: false };
  }
  try {
    const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return { supported: true, platformAuthenticatorAvailable: Boolean(avail) };
  } catch {
    return { supported: true, platformAuthenticatorAvailable: false };
  }
}

export function formatWebAuthnError(err: unknown, language: string): string {
  const name = err instanceof Error ? err.name : '';
  const msg = err instanceof Error ? err.message : String(err || '');
  const isBn = language === 'bn';
  if (name === 'NotAllowedError') {
    if (/permissions policy|not enabled in this document/i.test(msg)) {
      return isBn
        ? 'প্রিভিউ ফ্রেমের কারণে এখানে ফিঙ্গারপ্রিন্ট ব্লক করা হয়েছে। মূল ওয়েবসাইটে খুলুন অথবা নিচের বিকল্প রিকভারি পদ্ধতি ব্যবহার করুন।'
        : 'Biometric prompt is restricted inside this embedded frame. Open the live site directly or use the alternative recovery method below.';
    }
    return isBn
      ? 'ফিঙ্গারপ্রিন্ট যাচাই বাতিল হয়েছে বা সময় শেষ হয়েছে। আবার চেষ্টা করুন অথবা বিকল্প রিকভারি ব্যবহার করুন।'
      : 'Fingerprint verification was cancelled or timed out. Try again or use the alternative recovery method.';
  }
  if (name === 'SecurityError') {
    return isBn
      ? 'এই ডোমেইন বা নিরাপদ সংযোগ ছাড়া বায়োমেট্রিক চালু করা যায়নি। বিকল্প রিকভারি পদ্ধতি ব্যবহার করুন।'
      : 'Biometric authentication requires a secure HTTPS origin. Use the alternative recovery method below.';
  }
  if (name === 'InvalidStateError') {
    return isBn
      ? 'এই ডিভাইসটি ইতিমধ্যেই নিবন্ধিত রয়েছে।'
      : 'This device is already enrolled.';
  }
  if (name === 'NotSupportedError') {
    return isBn
      ? 'এই ডিভাইস বা ব্রাউজারে ফিঙ্গারপ্রিন্ট সাপোর্ট নেই। বিকল্প রিকভারি ব্যবহার করুন।'
      : 'Fingerprint authentication is not supported on this device/browser. Use the alternative recovery method.';
  }
  return msg || (isBn ? 'ফিঙ্গারপ্রিন্ট যাচাই ব্যর্থ হয়েছে।' : 'Biometric verification failed.');
}

export async function startWebAuthnRegistration(options: {
  challenge: string;
  rp: { name: string; id: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: Array<{ type: 'public-key'; alg: number }>;
  excludeCredentials?: Array<{ id: string; type: 'public-key' }>;
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  timeout?: number;
}) {
  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge: base64UrlToUint8Array(options.challenge) as BufferSource,
    rp: options.rp,
    user: {
      id: base64UrlToUint8Array(options.user.id) as BufferSource,
      name: options.user.name,
      displayName: options.user.displayName,
    },
    pubKeyCredParams: options.pubKeyCredParams,
    excludeCredentials: (options.excludeCredentials || []).map((c) => ({
      type: 'public-key',
      id: base64UrlToUint8Array(c.id) as BufferSource,
    })),
    authenticatorSelection: options.authenticatorSelection || {
      authenticatorAttachment: 'platform',
      userVerification: 'required',
      residentKey: 'preferred',
    },
    attestation: 'none',
    timeout: options.timeout || 60000,
  };

  const cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
  if (!cred) {
    throw new Error('No credential returned from authenticator');
  }
  const resp = cred.response as AuthenticatorAttestationResponse & { getTransports?: () => string[] };
  return {
    id: cred.id,
    rawId: bufferToBase64Url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64Url(resp.clientDataJSON),
      attestationObject: bufferToBase64Url(resp.attestationObject),
      transports: typeof resp.getTransports === 'function' ? resp.getTransports() : [],
    },
  };
}

export async function startWebAuthnAuthentication(options: {
  challenge: string;
  rpId: string;
  allowCredentials: Array<{ id: string; type: 'public-key'; transports?: AuthenticatorTransport[] }>;
  userVerification?: UserVerificationRequirement;
  timeout?: number;
}) {
  const publicKey: PublicKeyCredentialRequestOptions = {
    challenge: base64UrlToUint8Array(options.challenge) as BufferSource,
    rpId: options.rpId,
    allowCredentials: options.allowCredentials.map((c) => ({
      type: 'public-key',
      id: base64UrlToUint8Array(c.id) as BufferSource,
      ...(c.transports && c.transports.length > 0 ? { transports: c.transports } : {}),
    })),
    userVerification: options.userVerification || 'required',
    timeout: options.timeout || 60000,
  };

  const assertion = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
  if (!assertion) {
    throw new Error('Biometric verification returned no assertion');
  }
  const resp = assertion.response as AuthenticatorAssertionResponse;
  return {
    id: assertion.id,
    rawId: bufferToBase64Url(assertion.rawId),
    type: assertion.type,
    response: {
      clientDataJSON: bufferToBase64Url(resp.clientDataJSON),
      authenticatorData: bufferToBase64Url(resp.authenticatorData),
      signature: bufferToBase64Url(resp.signature),
      userHandle: resp.userHandle ? bufferToBase64Url(resp.userHandle) : null,
    },
  };
}
