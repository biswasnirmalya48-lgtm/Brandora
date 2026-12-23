import type { VercelRequest, VercelResponse } from '@vercel/node';
import { answerQuestion, type AnswerMode, type ResearchAnswer } from '../src/lib/researcher.js';
import { cleanDeviceId, isMethod, parseBody, sendError, single } from './_lib/http.js';
import { countRecentResearch, dbEnabled, listResearch, saveResearch } from './_lib/db.js';
import { aiEnabled, aiRewrite } from './_lib/ai.js';

interface ResearchBody {
  question?: unknown;
  mode?: unknown;
  deviceId?: unknown;
}

const DAILY_LIMIT = 60;

/**
 * GET  /api/research?deviceId=...   → recent questions saved for this device
 * POST /api/research { question, mode, deviceId }
 *      → grounded answer. The archive engine always builds the verified facts,
 *        sources and links. When the AI key is set, the language model rewrites
 *        the explanation from that same archive context.
 */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (isMethod(req, 'GET')) {
    const deviceId = cleanDeviceId(single(req.query.deviceId));
    if (!deviceId) {
      sendError(res, 400, 'A valid deviceId is required.');
      return;
    }
    if (!dbEnabled) {
      res.status(200).json({ items: [], database: false });
      return;
    }
    try {
      const items = await listResearch(deviceId, Number(single(req.query.limit)) || 12);
      res.status(200).json({ items, database: true });
    } catch (error) {
      console.error('[research] history failed', error);
      sendError(res, 500, 'Could not load your recent questions.');
    }
    return;
  }

  if (!isMethod(req, 'POST')) {
    sendError(res, 405, 'Method not allowed');
    return;
  }

  const body = parseBody<ResearchBody>(req) ?? {};
  const question = typeof body.question === 'string' ? body.question.replace(/\s+/g, ' ').trim().slice(0, 500) : '';
  if (question.length < 2) {
    sendError(res, 400, 'Ask a question first.');
    return;
  }
  const mode: AnswerMode = body.mode === 'advanced' ? 'advanced' : 'simple';
  const deviceId = cleanDeviceId(body.deviceId);

  if (deviceId && dbEnabled) {
    try {
      const used = await countRecentResearch(deviceId);
      if (used >= DAILY_LIMIT) {
        sendError(res, 429, 'You have reached the daily limit of questions. Please try again tomorrow.');
        return;
      }
    } catch (error) {
      console.error('[research] rate check failed', error);
    }
  }

  // Step 1: the archive engine always produces the grounded base answer.
  const base: ResearchAnswer = answerQuestion(question);
  let answer: ResearchAnswer = base;
  let engine: 'ai' | 'archive' = 'archive';
  let model: string | undefined;

  // Step 2: when configured, let the AI rewrite the explanation from the archive context.
  if (aiEnabled) {
    const result = await aiRewrite(question, mode, base);
    if (result) {
      answer = result.answer;
      engine = 'ai';
      model = result.model;
    }
  }

  // Step 3: save the question and answer for this device, when the database is configured.
  let saved: { id: number; createdAt: string } | null = null;
  if (deviceId && dbEnabled) {
    try {
      saved = await saveResearch(deviceId, question, mode, engine, answer);
    } catch (error) {
      console.error('[research] save failed', error);
    }
  }

  res.status(200).json({ answer, engine, model, saved });
}
