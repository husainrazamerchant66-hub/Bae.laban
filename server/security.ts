import crypto from 'node:crypto';
import type { AdminScope } from '../src/data/baelabanData.ts';

export interface StoredCredential {
  salt: string;
  hash: string;
  claimedAt: string;
}

export type AdminCredentialsMap = Partial<Record<AdminScope, StoredCredential>>;

export interface AdminTokenPayload {
  scope: AdminScope;
  iat: number;
  exp: number;
}

const ENV_PASSWORD_MAP: Record<AdminScope, string> = {
  global: 'ADMIN_PASSWORD',
  clareroad: 'CLAREROAD_ADMIN_PASSWORD',
  jogeshwari: 'JOGESHWARI_ADMIN_PASSWORD',
};

const EPHEMERAL_SECRET = crypto.randomBytes(32);

function getSigningKey(): Buffer {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return crypto.createHash('sha256').update(configured).digest();
  }
  return EPHEMERAL_SECRET;
}

export function isValidAdminScope(value: unknown): value is AdminScope {
  return value === 'global' || value === 'clareroad' || value === 'jogeshwari';
}

export function getEnvConfiguredPassword(scope: AdminScope): string | null {
  const envName = ENV_PASSWORD_MAP[scope];
  const raw = process.env[envName];
  if (!raw || raw.trim().length === 0) return null;
  return raw;
}

export function hashPasswordWithScrypt(
  password: string,
  saltHex?: string
): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return {
    salt,
    hash: derived.toString('hex'),
  };
}

export function verifyScryptPassword(
  password: string,
  stored: StoredCredential
): boolean {
  const expected = Buffer.from(stored.hash, 'hex');
  const derived = crypto.scryptSync(password, stored.salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export function verifyPlaintextConstantTime(
  provided: string,
  configured: string
): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

export function verifyScopePassword(
  scope: AdminScope,
  candidatePassword: string,
  storedCredentials: AdminCredentialsMap
): boolean {
  if (!candidatePassword || candidatePassword.length === 0) return false;

  const envPassword = getEnvConfiguredPassword(scope);
  if (envPassword !== null) {
    return verifyPlaintextConstantTime(candidatePassword, envPassword);
  }

  const stored = storedCredentials[scope];
  if (!stored) return false;
  return verifyScryptPassword(candidatePassword, stored);
}

export function signAdminToken(
  scope: AdminScope,
  ttlMs: number = 12 * 60 * 60 * 1000
): string {
  const now = Date.now();
  const payload: AdminTokenPayload = {
    scope,
    iat: now,
    exp: now + ttlMs,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', getSigningKey())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) return null;

  const expectedSignature = crypto
    .createHmac('sha256', getSigningKey())
    .update(encodedPayload)
    .digest('base64url');

  const sigA = Buffer.from(providedSignature, 'utf8');
  const sigB = Buffer.from(expectedSignature, 'utf8');
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<AdminTokenPayload>;
    if (!isValidAdminScope(parsed.scope)) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) return null;
    if (typeof parsed.iat !== 'number') return null;
    return {
      scope: parsed.scope,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function canAccessBranch(
  tokenScope: AdminScope,
  targetBranch: 'clareroad' | 'jogeshwari'
): boolean {
  return tokenScope === 'global' || tokenScope === targetBranch;
}
