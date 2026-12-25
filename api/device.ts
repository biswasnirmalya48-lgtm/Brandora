import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateDevice, issueDeviceIdentity, revokeDeviceIdentity, rotateDeviceIdentity, sendAuthFailure } from './_lib/auth.js';
import { dbEnabled } from './_lib/db.js';
import {
  clientIp,
  isMethod,
  methodNotAllowed,
  rejectCrossOrigin,
  rejectTooLarge,
  sendError,
  sendNoStore,
} from './_lib/http.js';
import { logEvent, withObservability } from './_lib/observability.js';
import { RATE_RULES, enforceRateLimit, sendRateLimited } from './_lib/rateLimit.js';

/**
 * POST   /api/device → create an anonymous device identity { deviceId, token, expiresAt }
 * PUT    /api/device → rotate the token for the authenticated device (Authorization required)
 * DELETE /api/device → revoke the authenticated device and erase its saved data
 *
 * The device id comes only from the server-issued token. Every route is same-origin.
 */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!isMethod(req, 'POST') && !isMethod(req, 'PUT') && !isMethod(req, 'DELETE')) {
    methodNotAllowed(res, ['POST', 'PUT', 'DELETE']);
    return;
  }
  if (rejectCrossOrigin(req, res)) return;
  if (rejectTooLarge(req, res)) return;

  if (isMethod(req, 'POST')) {
    const decision = await enforceRateLimit(RATE_RULES.deviceIp, `ip:${clientIp(req)}`);
    if (!decision.allowed) {
      sendRateLimited(res, decision, 'Too many device registrations. Please wait and try again.');
      return;
    }
    if (!dbEnabled) {
      sendError(res, 503, 'Saved reading is not available on this server.');
      return;
    }
    const identity = await issueDeviceIdentity();
    logEvent('info', 'device_registered', { deviceId: identity.deviceId });
    sendNoStore(res, 201, identity);
    return;
  }

  if (!dbEnabled) {
    sendError(res, 503, 'Saved reading is not available on this server.');
    return;
  }

  const auth = await authenticateDevice(req);
  if (!auth.ok) {
    sendAuthFailure(res, auth);
    return;
  }

  if (isMethod(req, 'PUT')) {
    const decision = await enforceRateLimit(RATE_RULES.deviceRotate, `device:${auth.deviceId}`);
    if (!decision.allowed) {
      sendRateLimited(res, decision, 'Too many token rotations. Please wait and try again.');
      return;
    }
    const identity = await rotateDeviceIdentity(auth.deviceId);
    logEvent('info', 'device_rotated', { deviceId: auth.deviceId });
    sendNoStore(res, 200, identity);
    return;
  }

  const decision = await enforceRateLimit(RATE_RULES.deviceRevoke, `device:${auth.deviceId}`);
  if (!decision.allowed) {
    sendRateLimited(res, decision, 'Too many requests. Please wait and try again.');
    return;
  }
  await revokeDeviceIdentity(auth.deviceId);
  logEvent('info', 'device_revoked', { deviceId: auth.deviceId });
  sendNoStore(res, 200, { ok: true, revoked: true });
}

export default withObservability('device', handler);
