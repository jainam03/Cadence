import crypto from 'crypto';
import type { Request, Response } from 'express';
import { OAuth2Client } from 'google-auth-library';

export const SESSION_COOKIE_NAME = 'cadence_session';
const SESSION_TTL_SEC = 14 * 24 * 60 * 60; // 14 days

let ephemeralDevSecret: string | null = null;
let cachedGoogleClient: { clientId: string; client: OAuth2Client } | null = null;

export interface SessionClaims {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

function getSigningSecret(): string {
  const configured = process.env.AUTH_JWT_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AUTH_JWT_SECRET must be set (at least 16 characters) in production to sign user sessions.'
    );
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
    console.warn(
      'AUTH_JWT_SECRET is not set; using an ephemeral dev signing secret (sessions reset on server restart).'
    );
  }
  return ephemeralDevSecret;
}

export function getGoogleClientId(): string | null {
  const id = process.env.GOOGLE_CLIENT_ID?.trim();
  return id || null;
}

export async function verifyGoogleIdToken(idToken: string): Promise<
  | {
      ok: true;
      sub: string;
      email: string;
      displayName: string;
      pictureUrl: string | null;
    }
  | { ok: false; error: string }
> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    return {
      ok: false,
      error: 'Google Sign-In is not configured on this server yet (missing GOOGLE_CLIENT_ID).',
    };
  }

  try {
    if (!cachedGoogleClient || cachedGoogleClient.clientId !== clientId) {
      cachedGoogleClient = { clientId, client: new OAuth2Client(clientId) };
    }
    const ticket = await cachedGoogleClient.client.verifyIdToken({
      idToken,
      audience: clientId,
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload?.email) {
      return { ok: false, error: 'Google account did not provide a verified email address.' };
    }
    if (!payload.email_verified) {
      return { ok: false, error: 'Please verify your Google email address before signing in.' };
    }
    return {
      ok: true,
      sub: payload.sub,
      email: payload.email.toLowerCase(),
      displayName: payload.name || payload.email.split('@')[0] || 'Candidate',
      pictureUrl: payload.picture ?? null,
    };
  } catch {
    return { ok: false, error: 'Google sign-in token could not be verified. Please try again.' };
  }
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(
  password: string,
  expectedHash: string,
  salt: string
): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function b64urlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signSegment(data: string): string {
  return crypto
    .createHmac('sha256', getSigningSecret())
    .update(data)
    .digest('base64url');
}

export function signSessionToken(userId: string, email: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: SessionClaims = {
    sub: userId,
    email,
    iat: now,
    exp: now + SESSION_TTL_SEC,
  };
  const header = b64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64urlEncode(JSON.stringify(claims));
  const signature = signSegment(`${header}.${payload}`);
  return `${header}.${payload}.${signature}`;
}

export function verifySessionToken(token: string | null | undefined): SessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  if (!header || !payload || !sig) return null;

  try {
    const expectedSig = signSegment(`${header}.${payload}`);
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionClaims;
    if (
      !claims ||
      typeof claims.sub !== 'string' ||
      typeof claims.email !== 'string' ||
      typeof claims.exp !== 'number'
    ) {
      return null;
    }
    if (claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        map[key] = decodeURIComponent(val);
      } catch {
        map[key] = val;
      }
    }
  }
  return map;
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 20 && bearer.length < 1024) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  const raw = cookies[SESSION_COOKIE_NAME];
  return raw && raw.length > 20 && raw.length < 1024 ? raw : null;
}

export function isSecureRequest(req: Request): boolean {
  if (process.env.FORCE_SECURE_COOKIE === 'true') return true;
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return false;
}

export function setSessionCookie(res: Response, req: Request, token: string): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SEC}`,
    ...(secure ? ['SameSite=None', 'Partitioned', 'Secure'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(res: Response, req: Request): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    ...(secure ? ['SameSite=None', 'Partitioned', 'Secure'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim() || '';
  const list = raw
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const appUrl = process.env.APP_URL?.trim().replace(/\/$/, '');
  if (appUrl && !list.includes(appUrl)) list.push(appUrl);
  return list;
}

export function isCrossOriginRequest(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost =
      typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host'].split(',')[0].trim().toLowerCase()
        : '';
    const directHost = (req.headers.host || '').toLowerCase();
    return originHost !== forwardedHost && originHost !== directHost;
  } catch {
    return true;
  }
}
