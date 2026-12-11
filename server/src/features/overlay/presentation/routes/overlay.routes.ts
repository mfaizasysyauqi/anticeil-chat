import type { FastifyPluginAsync } from 'fastify';
import { dbQuery, getReqUserId, kvGet, kvSet } from '../../../../core/infrastructure/db';

export interface OverlayReportRecord {
  id: string;
  userId: string;
  category: string;
  title: string;
  description: string;
  diagnostics: Record<string, unknown>;
  status: string;
  createdAt: string;
}

let overlaySchemaReady: Promise<void> | null = null;
let overlaySchemaRetryAfter = 0;

export async function ensureOverlaySchema(): Promise<void> {
  if (overlaySchemaReady) return overlaySchemaReady;
  if (Date.now() < overlaySchemaRetryAfter) return;
  overlaySchemaReady = (async () => {
    try {
      await dbQuery(`
        CREATE TABLE IF NOT EXISTS anticeil_overlay_reports (
          id VARCHAR(128) PRIMARY KEY,
          user_id VARCHAR(128) NOT NULL,
          category VARCHAR(64) NOT NULL DEFAULT 'general',
          title VARCHAR(256) NOT NULL,
          description TEXT NOT NULL,
          diagnostics JSONB DEFAULT '{}'::jsonb,
          status VARCHAR(32) NOT NULL DEFAULT 'open',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_anticeil_overlay_reports_user_created
          ON anticeil_overlay_reports (user_id, created_at DESC);
      `);
    } catch {
      overlaySchemaReady = null;
      overlaySchemaRetryAfter = Date.now() + 30000;
    }
  })();
  return overlaySchemaReady;
}

function mapReportRow(row: any): OverlayReportRecord {
  let diagnostics: Record<string, unknown> = {};
  if (row?.diagnostics && typeof row.diagnostics === 'object') {
    diagnostics = row.diagnostics;
  } else if (typeof row?.diagnostics === 'string') {
    try {
      diagnostics = JSON.parse(row.diagnostics);
    } catch {}
  }
  return {
    id: String(row.id),
    userId: String(row.user_id ?? row.userId ?? ''),
    category: String(row.category || 'general'),
    title: String(row.title || ''),
    description: String(row.description || ''),
    diagnostics,
    status: String(row.status || 'open'),
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : String(row.createdAt || new Date().toISOString()),
  };
}

export async function getUserOverlayReports(userId: string): Promise<OverlayReportRecord[]> {
  await ensureOverlaySchema();
  try {
    const rows = await dbQuery<any>(
      `SELECT id, user_id, category, title, description, diagnostics, status, created_at
       FROM anticeil_overlay_reports
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 30`,
      [userId]
    );
    return rows.map(mapReportRow);
  } catch {
    const kvList = await kvGet<OverlayReportRecord[]>(`overlay_reports_${userId}`, []);
    return Array.isArray(kvList) ? kvList : [];
  }
}

export async function createOverlayReport(
  userId: string,
  payload: {
    category?: string;
    title?: string;
    description?: string;
    diagnostics?: Record<string, unknown>;
  }
): Promise<OverlayReportRecord> {
  await ensureOverlaySchema();
  const cleanDesc = String(payload.description || '').trim().slice(0, 4000);
  const cleanTitle =
    String(payload.title || '').trim().slice(0, 200) ||
    `Overlay issue (${String(payload.category || 'general')})`;
  const category = String(payload.category || 'general').trim().slice(0, 64) || 'general';
  const diagnostics =
    payload.diagnostics && typeof payload.diagnostics === 'object' && !Array.isArray(payload.diagnostics)
      ? payload.diagnostics
      : {};

  const record: OverlayReportRecord = {
    id: `OVL-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    userId,
    category,
    title: cleanTitle,
    description: cleanDesc,
    diagnostics,
    status: 'open',
    createdAt: new Date().toISOString(),
  };

  let dbSaved = false;
  try {
    await dbQuery(
      `INSERT INTO anticeil_overlay_reports (id, user_id, category, title, description, diagnostics, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, NOW())`,
      [record.id, userId, category, cleanTitle, cleanDesc, JSON.stringify(diagnostics), 'open']
    );
    dbSaved = true;
  } catch {}

  if (!dbSaved) {
    const prev = await kvGet<OverlayReportRecord[]>(`overlay_reports_${userId}`, []);
    const next = [record, ...(Array.isArray(prev) ? prev : [])].slice(0, 30);
    await kvSet(`overlay_reports_${userId}`, next);
  }

  return record;
}

export const overlayRoutes: FastifyPluginAsync = async (app) => {
  const prefixes = ['/v1/users', '/api/v1/users'];

  for (const prefix of prefixes) {
    app.get(`${prefix}/me/overlay/reports`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      try {
        const reports = await getUserOverlayReports(userId);
        return reply.send({ reports });
      } catch (err) {
        req.log.error({ err }, '[Overlay] Failed to load reports');
        return reply.status(500).send({ message: 'Failed to load overlay reports' });
      }
    });

    app.post(`${prefix}/me/overlay/reports`, async (req, reply) => {
      const userId = getReqUserId(req);
      if (!userId || userId === 'default-user' || userId === 'me') {
        return reply.status(401).send({ message: 'Unauthorized' });
      }
      const body = ((req as any).body || {}) as {
        category?: string;
        title?: string;
        description?: string;
        diagnostics?: Record<string, unknown>;
      };
      if (!String(body.description || '').trim()) {
        return reply.status(400).send({ message: 'Deskripsi masalah overlay harus diisi' });
      }
      try {
        const report = await createOverlayReport(userId, body);
        return reply.status(201).send({ success: true, report });
      } catch (err) {
        req.log.error({ err }, '[Overlay] Failed to submit report');
        return reply.status(500).send({ message: 'Failed to save overlay report' });
      }
    });
  }
};
