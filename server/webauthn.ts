import crypto from 'crypto';
import type { Request } from 'express';

// Minimal deterministic CBOR decoder supporting WebAuthn attestationObject & COSE keys
function readUint(buf: Buffer, offset: number, ai: number): { value: number; nextOffset: number } {
  if (ai < 24) return { value: ai, nextOffset: offset };
  if (ai === 24) {
    if (offset + 1 > buf.length) throw new Error('CBOR truncated uint8');
    return { value: buf.readUInt8(offset), nextOffset: offset + 1 };
  }
  if (ai === 25) {
    if (offset + 2 > buf.length) throw new Error('CBOR truncated uint16');
    return { value: buf.readUInt16BE(offset), nextOffset: offset + 2 };
  }
  if (ai === 26) {
    if (offset + 4 > buf.length) throw new Error('CBOR truncated uint32');
    return { value: buf.readUInt32BE(offset), nextOffset: offset + 4 };
  }
  if (ai === 27) {
    if (offset + 8 > buf.length) throw new Error('CBOR truncated uint64');
    return { value: Number(buf.readBigUInt64BE(offset)), nextOffset: offset + 8 };
  }
  throw new Error(`Unsupported CBOR additional info: ${ai}`);
}

export function decodeCborAt(buf: Buffer, offset = 0): { value: any; nextOffset: number } {
  if (offset >= buf.length) throw new Error('CBOR unexpected end of buffer');
  const initial = buf[offset];
  const major = initial >> 5;
  const ai = initial & 0x1f;
  let cursor = offset + 1;

  if (major === 0) {
    return readUint(buf, cursor, ai);
  }
  if (major === 1) {
    const { value, nextOffset } = readUint(buf, cursor, ai);
    return { value: -1 - value, nextOffset };
  }
  if (major === 2) {
    const { value: len, nextOffset } = readUint(buf, cursor, ai);
    if (nextOffset + len > buf.length) throw new Error('CBOR truncated byte string');
    return { value: buf.subarray(nextOffset, nextOffset + len), nextOffset: nextOffset + len };
  }
  if (major === 3) {
    const { value: len, nextOffset } = readUint(buf, cursor, ai);
    if (nextOffset + len > buf.length) throw new Error('CBOR truncated text string');
    return {
      value: buf.subarray(nextOffset, nextOffset + len).toString('utf8'),
      nextOffset: nextOffset + len,
    };
  }
  if (major === 4) {
    const { value: count, nextOffset } = readUint(buf, cursor, ai);
    cursor = nextOffset;
    const arr: any[] = [];
    for (let i = 0; i < count; i++) {
      const item = decodeCborAt(buf, cursor);
      arr.push(item.value);
      cursor = item.nextOffset;
    }
    return { value: arr, nextOffset: cursor };
  }
  if (major === 5) {
    const { value: count, nextOffset } = readUint(buf, cursor, ai);
    cursor = nextOffset;
    const map = new Map<any, any>();
    for (let i = 0; i < count; i++) {
      const k = decodeCborAt(buf, cursor);
      const v = decodeCborAt(buf, k.nextOffset);
      map.set(k.value, v.value);
      cursor = v.nextOffset;
    }
    return { value: map, nextOffset: cursor };
  }
  if (major === 6) {
    const { nextOffset } = readUint(buf, cursor, ai);
    return decodeCborAt(buf, nextOffset);
  }
  if (major === 7) {
    if (ai === 20) return { value: false, nextOffset: cursor };
    if (ai === 21) return { value: true, nextOffset: cursor };
    if (ai === 22) return { value: null, nextOffset: cursor };
    if (ai === 23) return { value: undefined, nextOffset: cursor };
    if (ai === 24) return { value: buf.readUInt8(cursor), nextOffset: cursor + 1 };
    if (ai === 25) return { value: null, nextOffset: cursor + 2 };
    if (ai === 26) return { value: buf.readFloatBE(cursor), nextOffset: cursor + 4 };
    if (ai === 27) return { value: buf.readDoubleBE(cursor), nextOffset: cursor + 8 };
  }
  throw new Error(`Unsupported CBOR major type ${major}`);
}

export function getWebAuthnRequestContext(req: Request): { rpId: string; allowedOrigins: string[] } {
  const rawHost = (
    req.headers['x-forwarded-host']?.toString().split(',')[0] ||
    req.headers.host ||
    'localhost:3000'
  ).trim();
  const hostname = rawHost.split(':')[0].toLowerCase();
  const rawProto = (req.headers['x-forwarded-proto']?.toString().split(',')[0] || req.protocol || 'http')
    .trim()
    .toLowerCase();

  const allowedOrigins = new Set<string>([`${rawProto}://${rawHost}`, `https://${rawHost}`]);
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    allowedOrigins.add(`http://${rawHost}`);
  }
  const appUrl = (process.env.APP_URL || '').trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.hostname.toLowerCase() === hostname) {
        allowedOrigins.add(parsed.origin);
      }
    } catch {
      // ignore invalid APP_URL
    }
  }
  return {
    rpId: hostname,
    allowedOrigins: Array.from(allowedOrigins),
  };
}

function coseKeyToJwk(coseMap: Map<any, any>): { jwk: crypto.JsonWebKey; algorithm: number } {
  if (!(coseMap instanceof Map)) {
    throw new Error('Invalid COSE public key structure');
  }
  const kty = coseMap.get(1);
  const alg = coseMap.get(3);

  // EC2 ES256 (P-256)
  if (kty === 2 && alg === -7) {
    const crv = coseMap.get(-1);
    const xRaw = coseMap.get(-2);
    const yRaw = coseMap.get(-3);
    if (crv !== 1 || !Buffer.isBuffer(xRaw) || !Buffer.isBuffer(yRaw)) {
      throw new Error('Unsupported EC2 curve or missing coordinates');
    }
    const jwk: crypto.JsonWebKey = {
      kty: 'EC',
      crv: 'P-256',
      x: xRaw.toString('base64url'),
      y: yRaw.toString('base64url'),
    };
    crypto.createPublicKey({ key: jwk, format: 'jwk' });
    return { jwk, algorithm: -7 };
  }

  // RSA RS256
  if (kty === 3 && alg === -257) {
    const nRaw = coseMap.get(-1);
    const eRaw = coseMap.get(-2);
    if (!Buffer.isBuffer(nRaw) || !Buffer.isBuffer(eRaw)) {
      throw new Error('Invalid RSA COSE parameters');
    }
    const jwk: crypto.JsonWebKey = {
      kty: 'RSA',
      n: nRaw.toString('base64url'),
      e: eRaw.toString('base64url'),
    };
    crypto.createPublicKey({ key: jwk, format: 'jwk' });
    return { jwk, algorithm: -257 };
  }

  throw new Error(`Unsupported WebAuthn key algorithm (kty=${String(kty)}, alg=${String(alg)})`);
}

function parseClientDataJson(
  clientDataB64: string,
  expectedType: 'webauthn.create' | 'webauthn.get',
  expectedChallenge: string,
  allowedOrigins: string[]
): Buffer {
  const clientDataBuf = Buffer.from(clientDataB64, 'base64url');
  const parsed = JSON.parse(clientDataBuf.toString('utf8')) as {
    type?: string;
    challenge?: string;
    origin?: string;
  };
  if (parsed.type !== expectedType) {
    throw new Error('Invalid WebAuthn ceremony type');
  }
  if (!parsed.challenge || parsed.challenge !== expectedChallenge) {
    throw new Error('WebAuthn challenge mismatch');
  }
  if (!parsed.origin || !allowedOrigins.includes(parsed.origin)) {
    throw new Error('WebAuthn origin mismatch');
  }
  return clientDataBuf;
}

export function verifyWebAuthnRegistration(params: {
  credential: {
    id?: string;
    rawId?: string;
    response?: {
      clientDataJSON?: string;
      attestationObject?: string;
      transports?: string[];
    };
  };
  expectedChallenge: string;
  rpId: string;
  allowedOrigins: string[];
}): {
  credentialId: string;
  publicKeyJwk: string;
  algorithm: number;
  counter: number;
  transports: string[];
} {
  const { credential, expectedChallenge, rpId, allowedOrigins } = params;
  const clientDataB64 = credential?.response?.clientDataJSON;
  const attestationB64 = credential?.response?.attestationObject;
  if (!clientDataB64 || !attestationB64) {
    throw new Error('Missing WebAuthn registration payload');
  }

  parseClientDataJson(clientDataB64, 'webauthn.create', expectedChallenge, allowedOrigins);

  const attestationBuf = Buffer.from(attestationB64, 'base64url');
  const { value: attObj } = decodeCborAt(attestationBuf, 0);
  if (!(attObj instanceof Map)) {
    throw new Error('Invalid attestationObject CBOR');
  }
  const authData = attObj.get('authData');
  if (!Buffer.isBuffer(authData) || authData.length < 55) {
    throw new Error('Invalid WebAuthn authenticator data');
  }

  const rpIdHash = authData.subarray(0, 32);
  const expectedRpHash = crypto.createHash('sha256').update(rpId).digest();
  if (!crypto.timingSafeEqual(rpIdHash, expectedRpHash)) {
    throw new Error('WebAuthn RP ID verification failed');
  }

  const flags = authData[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  const hasAttestedCredData = (flags & 0x40) !== 0;
  if (!userPresent || !userVerified || !hasAttestedCredData) {
    throw new Error('Biometric user verification is required to enroll this device');
  }

  const counter = authData.readUInt32BE(33);
  const credIdLen = authData.readUInt16BE(53);
  if (authData.length < 55 + credIdLen) {
    throw new Error('Truncated attested credential ID');
  }

  const credentialIdBuf = authData.subarray(55, 55 + credIdLen);
  const credentialId = credentialIdBuf.toString('base64url');
  const coseSlice = authData.subarray(55 + credIdLen);
  const { value: coseMap } = decodeCborAt(coseSlice, 0);
  const { jwk, algorithm } = coseKeyToJwk(coseMap);

  const transports = Array.isArray(credential.response?.transports)
    ? credential.response.transports.filter((t): t is string => typeof t === 'string').slice(0, 10)
    : [];

  return {
    credentialId,
    publicKeyJwk: JSON.stringify(jwk),
    algorithm,
    counter,
    transports,
  };
}

export function verifyWebAuthnAssertion(params: {
  credential: {
    id?: string;
    rawId?: string;
    response?: {
      clientDataJSON?: string;
      authenticatorData?: string;
      signature?: string;
    };
  };
  storedCredential: {
    credential_id: string;
    public_key_jwk: string;
    algorithm: number;
    counter: number;
  };
  expectedChallenge: string;
  rpId: string;
  allowedOrigins: string[];
}): { verified: boolean; newCounter: number } {
  const { credential, storedCredential, expectedChallenge, rpId, allowedOrigins } = params;
  const clientDataB64 = credential?.response?.clientDataJSON;
  const authDataB64 = credential?.response?.authenticatorData;
  const signatureB64 = credential?.response?.signature;

  if (!clientDataB64 || !authDataB64 || !signatureB64) {
    throw new Error('Missing biometric assertion data');
  }

  const clientDataBuf = parseClientDataJson(clientDataB64, 'webauthn.get', expectedChallenge, allowedOrigins);
  const authData = Buffer.from(authDataB64, 'base64url');
  if (authData.length < 37) {
    throw new Error('Invalid authenticatorData length');
  }

  const rpIdHash = authData.subarray(0, 32);
  const expectedRpHash = crypto.createHash('sha256').update(rpId).digest();
  if (!crypto.timingSafeEqual(rpIdHash, expectedRpHash)) {
    throw new Error('WebAuthn RP ID mismatch');
  }

  const flags = authData[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userPresent || !userVerified) {
    throw new Error('Device fingerprint/biometric verification was not completed');
  }

  const newCounter = authData.readUInt32BE(33);
  if ((storedCredential.counter > 0 || newCounter > 0) && newCounter <= storedCredential.counter) {
    throw new Error('Authenticator counter replay detected');
  }

  const clientDataHash = crypto.createHash('sha256').update(clientDataBuf).digest();
  const signedData = Buffer.concat([authData, clientDataHash]);
  const signatureBuf = Buffer.from(signatureB64, 'base64url');

  const jwk = JSON.parse(storedCredential.public_key_jwk) as crypto.JsonWebKey;
  const publicKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  const ok = crypto.verify('sha256', signedData, publicKey, signatureBuf);
  if (!ok) {
    throw new Error('Cryptographic biometric signature verification failed');
  }

  return { verified: true, newCounter };
}
