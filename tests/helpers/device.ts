import { createHash } from 'node:crypto';
import type { DeviceTokenRecord } from '../../api/_lib/db.js';

export const DAY_MS = 86_400_000;

export function hashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function futureIso(offsetMs: number = DAY_MS): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

export function pastIso(offsetMs: number = DAY_MS): string {
  return new Date(Date.now() - offsetMs).toISOString();
}

/** Build a device token row for mocked database lookups. */
export function tokenRecord(
  id: string,
  currentHash: string,
  overrides: Partial<DeviceTokenRecord> = {},
): DeviceTokenRecord {
  return {
    id,
    currentHash,
    previousHash: null,
    tokenExpiresAt: futureIso(),
    previousExpiresAt: null,
    revokedAt: null,
    ...overrides,
  };
}

/** A deviceless auth lookup that maps token hashes to devices. */
export function lookupByHash(
  entries: Array<{ hash: string; record: DeviceTokenRecord }>,
): (hash: string) => Promise<DeviceTokenRecord | null> {
  return async (hash: string) => entries.find((entry) => entry.hash === hash)?.record ?? null;
}
