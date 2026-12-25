import type { VercelRequest, VercelResponse } from '@vercel/node';
import { issueDeviceIdentity } from './_lib/auth.js';
import { dbEnabled } from './_lib/db.js';
import { clientIp, isMethod, methodNotAllowed, sendError, sendNoStore } from './_lib/http.js';
import { deviceLimiter, sendRateLimited } from './_lib/rateLimit.js';

/**
 * POST /api/device → create an anonymous device identity.
 * Returns { deviceId, token } once. Keep the token secret: it is the key to this
 * browser's saved reading and question history.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!isMethod(req, 'POST')) {
    methodNotAllowed(res, ['POST']);
    return;
  }

  const decision = deviceLimiter.check(`ip:${clientIp(req)}`);
  if (!decision.allowed) {
    sendRateLimited(res, decision, 'Too many device registrations. Please wait and try again.');
    return;
  }

  if (!dbEnabled) {
    sendError(res, 503, 'Saved reading is not available on this server.');
    return;
  }

  try {
    const identity = await issueDeviceIdentity();
    sendNoStore(res, 201, identity);
  } catch (error) {
    console.error('[device] registration failed', error);
    sendError(res, 500, 'Could not set up this device.');
  }
}
