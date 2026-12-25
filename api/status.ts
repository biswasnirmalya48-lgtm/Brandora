import type { VercelRequest, VercelResponse } from '@vercel/node';
import { isMethod, methodNotAllowed } from './_lib/http.js';
import { aiEnabled, aiModel } from './_lib/ai.js';
import { dbEnabled, pingDatabase } from './_lib/db.js';
import { withObservability } from './_lib/observability.js';

/** GET /api/status — tells the browser which server features are available. */
async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!isMethod(req, 'GET')) {
    methodNotAllowed(res, ['GET']);
    return;
  }
  const databaseOk = dbEnabled ? await pingDatabase() : false;
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    ai: aiEnabled,
    model: aiEnabled ? aiModel : null,
    database: dbEnabled,
    databaseOk,
  });
}

export default withObservability('status', handler);
