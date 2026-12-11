import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';


let tablesReady = false;

export async function ensureAtlasVoiceTables(): Promise<void> {
  if (tablesReady) return;
  try {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS anticeil_atlas_dub_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL DEFAULT 'standalone',
        source_lang TEXT NOT NULL,
        target_lang TEXT NOT NULL,
        source_text TEXT NOT NULL,
        translated_text TEXT NOT NULL,
        speaker_name TEXT,
        tts_engine TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_atlas_dub_user_channel
        ON anticeil_atlas_dub_entries (user_id, channel_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS anticeil_atlas_interview_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL DEFAULT 'standalone',
        speaker TEXT NOT NULL DEFAULT 'Interviewer',
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        role_title TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_atlas_interview_user_channel
        ON anticeil_atlas_interview_entries (user_id, channel_id, created_at DESC);
    `);
    tablesReady = true;
  } catch {
    // PostgreSQL might be offline in isolated test/dev mode; kvSet/sharedMemoryKv handles fallback.
  }
}
