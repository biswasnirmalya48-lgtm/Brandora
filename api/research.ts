import type { VercelRequest, VercelResponse } from '@vercel/node';
import { answerQuestion, type AnswerMode, type ResearchAnswer } from '../src/lib/researcher.js';
import { authenticateDevice, sendAuthFailure } from './_lib/auth.js';
import {
  clientIp,
  isMethod,
  methodNotAllowed,
  parseObjectBody,
  readBearerToken,
  rejectCrossOrigin,
  rejectTooLarge,
  sendError,
  single,
} from './_lib/http.js';
import { countRecentResearch, dbEnabled, listResearch, saveResearch } from './_lib/db.js';
import { aiEnabled, aiRewrite } from './_lib/ai.js';
import { logEvent, withObservability } from './_lib/observability.js';
import { RATE_RULES, enforceRateLimit, sendRateLimited } from './_lib/rateLimit.js';

interface ResearchBody {
  question?: unknown;
  mode?: unknown;
}

const DAILY_LIMIT = 60;
const QUESTION_MAX = 500;

/** Clamp the history limit from the query string. */
function historyLimit(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 12;
  return Math.max(1, Math.min(50, Math.trunc(parsed)));
}

/**
 * GET  /api/research?limit=12 → recent questions for the authenticated device
 * POST /api/research { question, mode }
 *      → grounded answer. The archive engine always builds the verified facts,
 *        sources and links. When the AI key is set, the language model rewrites
 *        the explanation from that same archive context. A valid bearer token
 *        saves the question for that device; without one the answer is not saved.
 *
 * Identity comes only from the Authorization header. Any deviceId in the body
 * or query is ignored, and rate limits use the server-seen IP address and the
 * authenticated device through the shared Postgres counter.
 */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!isMethod(req, 'GET') && !isMethod(req, 'POST')) {
    methodNotAllowed(res, ['GET', 'POST']);
    return;
  }
  if (isMethod(req, 'POST')) {
    if (rejectCrossOrigin(req, res)) return;
    if (rejectTooLarge(req, res)) return;
  }

  const ipDecision = await enforceRateLimit(RATE_RULES.researchIp, `ip:${clientIp(req)}`);
  if (!ipDecision.allowed) {
    sendRateLimited(res, ipDecision, 'Too many requests. Please wait a moment and try again.');
    return;
  }

  if (isMethod(req, 'GET')) {
    if (!dbEnabled) {
      res.status(200).json({ items: [], database: false });
      return;
    }
    const auth = await authenticateDevice(req);
    if (!auth.ok) {
      sendAuthFailure(res, auth);
      return;
    }
    const deviceDecision = await enforceRateLimit(RATE_RULES.researchDevice, `device:${auth.deviceId}`);
    if (!deviceDecision.allowed) {
      sendRateLimited(res, deviceDecision, 'Too many requests. Please wait a moment and try again.');
      return;
    }
    const items = await listResearch(auth.deviceId, historyLimit(single(req.query.limit)));
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ items, database: true });
    return;
  }

  const body = parseObjectBody<ResearchBody>(req);
  const rawQuestion = typeof body.question === 'string' ? body.question.replace(/\s+/g, ' ').trim() : '';
  const question = rawQuestion.slice(0, QUESTION_MAX);
  if (question.length < 2) {
    sendError(res, 400, 'Ask a question first.');
    return;
  }
  if (body.mode !== undefined && body.mode !== 'simple' && body.mode !== 'advanced') {
    sendError(res, 400, 'mode must be simple or advanced.');
    return;
  }
  const mode: AnswerMode = body.mode === 'advanced' ? 'advanced' : 'simple';

  // Optional identity. A missing token gives an answer without saving it. A token
  // that is present but invalid is rejected so a stale identity is noticed fast.
  let deviceId: string | null = null;
  // Safe degraded mode. When the database cannot prove the daily quota (token
  // lookup or quota count fails), the request still gets the grounded archive
  // answer, but no AI rewrite and no save. A database failure can then never
  // grant unlimited AI usage. Anonymous requests keep the IP rate limit.
  let quotaDegraded = false;
  if (dbEnabled && readBearerToken(req) !== null) {
    const auth = await authenticateDevice(req);
    if (auth.ok) {
      deviceId = auth.deviceId;
    } else if (auth.reason === 'unavailable') {
      quotaDegraded = true;
      logEvent('warn', 'auth_unavailable_anonymous_answer', { degraded: 'archive-only' });
    } else {
      sendAuthFailure(res, auth);
      return;
    }
  }

  if (deviceId) {
    const deviceDecision = await enforceRateLimit(RATE_RULES.researchDevice, `device:${deviceId}`);
    if (!deviceDecision.allowed) {
      sendRateLimited(res, deviceDecision, 'Too many requests. Please wait a moment and try again.');
      return;
    }
    try {
      const used = await countRecentResearch(deviceId);
      if (used >= DAILY_LIMIT) {
        sendError(res, 429, 'You have reached the daily limit of questions. Please try again tomorrow.');
        return;
      }
    } catch (error) {
      quotaDegraded = true;
      logEvent('warn', 'research_daily_limit_check_failed', {
        errorName: error instanceof Error ? error.name : 'Error',
        degraded: 'archive-only',
      });
    }
  }

  // Step 1: the archive engine always produces the grounded base answer.
  const base: ResearchAnswer = answerQuestion(question);
  let answer: ResearchAnswer = base;
  let engine: 'ai' | 'archive' = 'archive';
  let model: string | undefined;

  // Step 2: when configured and the quota is verified, let the AI rewrite the
  // explanation from the archive context. A missing key or any AI failure falls
  // back to the archive answer.
  if (aiEnabled && !quotaDegraded) {
    try {
      const result = await aiRewrite(question, mode, base);
      if (result) {
        answer = result.answer;
        engine = 'ai';
        model = result.model;
      }
    } catch (error) {
      // Degraded mode: any AI failure keeps the grounded archive answer.
      logEvent('warn', 'ai_rewrite_threw', {
        errorName: error instanceof Error ? error.name : 'Error',
      });
    }
  }

  // Step 3: save the question and answer for this device, when the database is
  // configured and the daily quota was verified.
  let saved: { id: number; createdAt: string } | null = null;
  if (deviceId && dbEnabled && !quotaDegraded) {
    try {
      saved = await saveResearch(deviceId, question, mode, engine, answer);
    } catch (error) {
      logEvent('warn', 'research_save_failed', {
        errorName: error instanceof Error ? error.name : 'Error',
      });
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ answer, engine, model, saved });
}

export default withObservability('research', handler);
