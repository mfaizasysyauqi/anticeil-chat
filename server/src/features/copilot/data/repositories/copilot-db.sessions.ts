import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureCopilotTables } from './copilot-db.schema';
import {
  CopilotMode,
  CopilotSessionRecord,
  CopilotSessionStatus,
  CopilotTargetApp,
} from '../../domain/entities/copilot-db.types';

export async function upsertCopilotSession(session: CopilotSessionRecord): Promise<CopilotSessionRecord> {
  await ensureCopilotTables();
  try {
    await dbQuery(
      `INSERT INTO copilot_sessions (
         id, user_id, mode, target_app, cv_context_summary, duration_seconds, dew_deducted, status, device_hash, created_at, ended_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz)
       ON CONFLICT (id) DO UPDATE SET
         mode = EXCLUDED.mode,
         target_app = EXCLUDED.target_app,
         cv_context_summary = EXCLUDED.cv_context_summary,
         duration_seconds = EXCLUDED.duration_seconds,
         dew_deducted = EXCLUDED.dew_deducted,
         status = EXCLUDED.status,
         ended_at = EXCLUDED.ended_at`,
      [
        session.id,
        session.userId,
        session.mode,
        session.targetApp,
        session.cvContextSummary,
        Math.max(0, Math.round(session.durationSeconds)),
        Number(session.dewDeducted || 0),
        session.status,
        session.deviceHash || null,
        session.createdAt,
        session.endedAt || null,
      ]
    );
  } catch {}
  await kvSet(`copilot_session_${session.id}`, session);
  return session;
}

export async function getCopilotSession(sessionId: string): Promise<CopilotSessionRecord | null> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT id, user_id, mode, target_app, cv_context_summary, duration_seconds, dew_deducted, status, device_hash, created_at, ended_at
       FROM copilot_sessions WHERE id = $1 LIMIT 1`,
      [sessionId]
    );
    if (rows[0]) {
      return {
        id: rows[0].id,
        userId: rows[0].user_id,
        mode: rows[0].mode as CopilotMode,
        targetApp: rows[0].target_app as CopilotTargetApp,
        cvContextSummary: rows[0].cv_context_summary || '',
        durationSeconds: Number(rows[0].duration_seconds || 0),
        dewDeducted: Number(rows[0].dew_deducted || 0),
        status: rows[0].status as CopilotSessionStatus,
        deviceHash: rows[0].device_hash || null,
        createdAt: new Date(rows[0].created_at || Date.now()).toISOString(),
        endedAt: rows[0].ended_at ? new Date(rows[0].ended_at).toISOString() : null,
      };
    }
  } catch {}
  return kvGet<CopilotSessionRecord | null>(`copilot_session_${sessionId}`, null);
}
