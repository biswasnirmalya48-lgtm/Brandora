import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cleanToken, readBearerToken, sendError } from './http.js';
import {
  dbEnabled,
  findDeviceByTokenHash,
  registerDevice,
  revokeDevice,
  rotateDeviceToken,
  type DeviceTokenRecord,
} from './db.js';

export interface DeviceIdentity {
  deviceId: string;
  token: string;
  expiresAt: string;
}

export type DeviceAuth =
  | { ok: true; deviceId: string; via: 'current' | 'previous'; expiresAt: string }
  | { ok: false; reason: 'missing' | 'invalid' | 'expired' | 'revoked' | 'unavailable' };

function readBoundedInt(name: string, fallback: number, min: number, max: number): number {
  const raw = Number(process.env[name]);
  if (!Number.isFinite(raw) || raw < min) return fallback;
  return Math.min(Math.trunc(raw), max);
}

export function tokenTtlDays(): number {
  return readBoundedInt('DEVICE_TOKEN_TTL_DAYS', 30, 1, 365);
}

export function tokenGraceMinutes(): number {
  return readBoundedInt('DEVICE_TOKEN_GRACE_MINUTES', 15, 1, 1440);
}

/** Only the hash of a device token is stored in the database. */
export function hashDeviceToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashDeviceToken(token) };
}

/**
 * Create a new anonymous device identity. The server picks both the device id
 * and a random 256-bit token. The token is returned once and stored by the browser.
 */
export async function issueDeviceIdentity(): Promise<DeviceIdentity> {
  const deviceId = randomUUID();
  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + tokenTtlDays() * 86_400_000).toISOString();
  await registerDevice(deviceId, hash, expiresAt);
  return { deviceId, token, expiresAt };
}

/**
 * Rotate the token for one device. The old token stays valid for a short grace
 * window (DEVICE_TOKEN_GRACE_MINUTES) so requests already in flight do not fail.
 */
export async function rotateDeviceIdentity(deviceId: string): Promise<DeviceIdentity> {
  const { token, hash } = newToken();
  const now = Date.now();
  const expiresAt = new Date(now + tokenTtlDays() * 86_400_000).toISOString();
  const graceExpiresAt = new Date(now + tokenGraceMinutes() * 60_000).toISOString();
  const rotated = await rotateDeviceToken(deviceId, hash, expiresAt, graceExpiresAt);
  if (!rotated) throw new Error('[auth] device is missing or revoked');
  return { deviceId, token, expiresAt };
}

/** Revoke the device. Both tokens stop working and saved data is erased. */
export async function revokeDeviceIdentity(deviceId: string): Promise<void> {
  await revokeDevice(deviceId);
}

function decide(record: DeviceTokenRecord | null, hash: string, now: number): DeviceAuth {
  if (!record) return { ok: false, reason: 'invalid' };
  if (record.revokedAt) return { ok: false, reason: 'revoked' };
  if (record.currentHash === hash) {
    const expires = Date.parse(record.tokenExpiresAt);
    if (!Number.isFinite(expires) || expires <= now) return { ok: false, reason: 'expired' };
    return { ok: true, deviceId: record.id, via: 'current', expiresAt: record.tokenExpiresAt };
  }
  if (record.previousHash === hash) {
    const previousExpires = record.previousExpiresAt ? Date.parse(record.previousExpiresAt) : NaN;
    if (!Number.isFinite(previousExpires) || previousExpires <= now) return { ok: false, reason: 'expired' };
    return { ok: true, deviceId: record.id, via: 'previous', expiresAt: record.tokenExpiresAt };
  }
  return { ok: false, reason: 'invalid' };
}

/** Send the correct error response for a failed device authentication. */
export function sendAuthFailure(res: VercelResponse, auth: Extract<DeviceAuth, { ok: false }>): void {
  res.setHeader('Cache-Control', 'no-store');
  if (auth.reason === 'unavailable') {
    sendError(res, 503, 'Could not check this device. Please try again.');
    return;
  }
  if (auth.reason === 'expired') {
    sendError(res, 401, 'This device token has expired. Rotate it or register again.');
    return;
  }
  if (auth.reason === 'revoked') {
    sendError(res, 401, 'This device token was revoked.');
    return;
  }
  sendError(res, 401, 'A valid device token is required.');
}

/**
 * Resolve the device from the Authorization: Bearer <token> header.
 * A device id sent in a query string or body is never used as proof of identity.
 * Revoked, expired and unknown tokens are rejected.
 */
export async function authenticateDevice(req: VercelRequest): Promise<DeviceAuth> {
  if (!dbEnabled) return { ok: false, reason: 'unavailable' };
  const raw = readBearerToken(req);
  if (raw === null) return { ok: false, reason: 'missing' };
  const token = cleanToken(raw);
  if (!token) return { ok: false, reason: 'invalid' };
  try {
    const hash = hashDeviceToken(token);
    const record = await findDeviceByTokenHash(hash);
    return decide(record, hash, Date.now());
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
