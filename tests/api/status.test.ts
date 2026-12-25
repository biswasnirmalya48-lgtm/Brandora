import { beforeEach, describe, expect, it, vi } from 'vitest';
import statusHandler from '../../api/status.js';
import { invoke } from '../helpers/http.js';

const mocks = vi.hoisted(() => ({
  dbEnabled: true,
  pingDatabase: vi.fn(),
  listBookmarks: vi.fn(),
  replaceBookmarks: vi.fn(),
  deleteBookmarks: vi.fn(),
  findDeviceByTokenHash: vi.fn(),
  registerDevice: vi.fn(),
  countRecentResearch: vi.fn(),
  saveResearch: vi.fn(),
  listResearch: vi.fn(),
}));

const aiMocks = vi.hoisted(() => ({
  aiEnabled: false,
  aiModel: 'test-model',
  aiRewrite: vi.fn(),
}));

vi.mock('../../api/_lib/db.js', () => mocks);
vi.mock('../../api/_lib/ai.js', () => aiMocks);

beforeEach(() => {
  mocks.dbEnabled = true;
  mocks.pingDatabase.mockReset().mockResolvedValue(true);
  aiMocks.aiEnabled = false;
});

describe('GET /api/status', () => {
  it('reports server feature flags without secrets', async () => {
    const res = await invoke(statusHandler, { method: 'GET' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      ai: false,
      model: null,
      database: true,
      databaseOk: true,
    });
  });

  it('never exposes env values or keys', async () => {
    aiMocks.aiEnabled = true;
    const res = await invoke(statusHandler, { method: 'GET' });
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/key|secret|token|supabase_url|groq/i);
    expect(text).toContain('test-model');
  });

  it('reports databaseOk false when Supabase is unreachable', async () => {
    mocks.pingDatabase.mockResolvedValue(false);
    const res = await invoke(statusHandler, { method: 'GET' });
    expect(res.body).toMatchObject({ database: true, databaseOk: false });
  });

  it('reports database false when the database is off', async () => {
    mocks.dbEnabled = false;
    const res = await invoke(statusHandler, { method: 'GET' });
    expect(res.body).toMatchObject({ database: false, databaseOk: false });
    expect(mocks.pingDatabase).not.toHaveBeenCalled();
  });

  it('rejects non-GET methods', async () => {
    const res = await invoke(statusHandler, { method: 'POST' });
    expect(res.status).toBe(405);
  });
});
