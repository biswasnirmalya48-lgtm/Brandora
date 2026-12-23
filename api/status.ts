import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isMethod, sendError } from './_lib/http.js';
import { aiEnabled, aiModel } from './_lib/ai.js';
import { dbEnabled, pingDatabase } from './_lib/db.js';

/** GET /api/status — tells the browser which server features are available. */
export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!isMethod(req, 'GET')) {
    sendError(res, 405, 'Method not allowed');
    return;
  }
  const databaseOk = dbEnabled ? await pingDatabase() : false;
  res.status(200).json({
    ok: true,
    ai: aiEnabled,
    model: aiEnabled ? aiModel : null,
    database: dbEnabled,
    databaseOk,
  });
}
