import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { VercelRequest } from '@vercel/node';
import { cleanToken, readBearerToken } from './http.js';
import { dbEnabled, findDeviceByTokenHash, registerDevice } from './db.js';

export interface DeviceIdentity {
  deviceId: string;
  token: string;
}

export type DeviceAuth =
  | { ok: true; deviceId: string }
  | { ok: false; reason: 'missing' | 'invalid' | 'unavailable' };

/** Only the hash of a device token is stored in the database. */
export function hashDeviceToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Create a new anonymous device identity. The server picks both the device id
 * and a random 256-bit token. The token is returned once and stored by the browser.
 */
export async function issueDeviceIdentity(): Promise<DeviceIdentity> {
  const deviceId = randomUUID();
  const token = randomBytes(32).toString('base64url');
  await registerDevice(deviceId, hashDeviceToken(token));
  return { deviceId, token };
}

/**
 * Resolve the device from the Authorization: Bearer <token> header.
 * A device id sent in a query string or body is never used as proof of identity.
 */
export async function authenticateDevice(req: VercelRequest): Promise<DeviceAuth> {
  if (!dbEnabled) return { ok: false, reason: 'unavailable' };
  const raw = readBearerToken(req);
  if (raw === null) return { ok: false, reason: 'missing' };
  const token = cleanToken(raw);
  if (!token) return { ok: false, reason: 'invalid' };
  try {
    const device = await findDeviceByTokenHash(hashDeviceToken(token));
    return device ? { ok: true, deviceId: device.id } : { ok: false, reason: 'invalid' };
  } catch (error) {
    console.error('[auth] device lookup failed', error);
    return { ok: false, reason: 'unavailable' };
  }
}
