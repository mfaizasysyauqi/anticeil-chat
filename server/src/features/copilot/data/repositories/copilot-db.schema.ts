import { dbQuery } from '../../../../core/infrastructure/db';
import { DEFAULT_KOKORO_PRESETS } from './copilot-db.presets';
import { isCopilotTablesEnsured, markCopilotTablesEnsured } from './copilot-db.state';

export async function ensureCopilotTables(): Promise<void> {
  if (isCopilotTablesEnsured()) return;
  try {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS user_copilot_wallets (
        user_id TEXT PRIMARY KEY,
        dew_balance_seconds INTEGER NOT NULL DEFAULT 0,
        warmup_seconds_used_today INTEGER NOT NULL DEFAULT 0,
        warmup_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pollen', 'nectar', 'royal')),
        device_hash TEXT,
        trial_seconds_used INTEGER NOT NULL DEFAULT 0,
        trial_cooldown_until TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS copilot_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        mode TEXT NOT NULL CHECK (mode IN ('warm_up', 'interview', 'live_dub', 'full_assist')),
        target_app TEXT NOT NULL DEFAULT 'colony_voice',
        cv_context_summary TEXT NOT NULL DEFAULT '',
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        dew_deducted DOUBLE PRECISION NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended', 'exhausted', 'queued')),
        device_hash TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        ended_at TIMESTAMPTZ
      );
      CREATE INDEX IF NOT EXISTS idx_copilot_sessions_user_created ON copilot_sessions (user_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS voice_profiles (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        provider TEXT NOT NULL CHECK (provider IN ('kokoro_preset', 'custom_clone')),
        required_tier TEXT NOT NULL DEFAULT 'free' CHECK (required_tier IN ('free', 'pollen', 'nectar', 'royal')),
        embedding_ref TEXT NOT NULL,
        owner_user_id TEXT,
        language TEXT NOT NULL DEFAULT 'en',
        description TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS copilot_device_trials (
        device_hash TEXT PRIMARY KEY,
        first_user_id TEXT NOT NULL,
        trial_seconds_used INTEGER NOT NULL DEFAULT 0,
        cooldown_until TIMESTAMPTZ,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    for (const preset of DEFAULT_KOKORO_PRESETS) {
      await dbQuery(
        `INSERT INTO voice_profiles (id, name, provider, required_tier, embedding_ref, owner_user_id, language, description)
         VALUES ($1, $2, $3, $4, $5, NULL, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           required_tier = EXCLUDED.required_tier,
           embedding_ref = EXCLUDED.embedding_ref,
           language = EXCLUDED.language,
           description = EXCLUDED.description`,
        [
          preset.id,
          preset.name,
          preset.provider,
          preset.requiredTier,
          preset.embeddingRef,
          preset.language || 'en',
          preset.description || '',
        ]
      );
    }
    markCopilotTablesEnsured();
  } catch {
    // Graceful KV / in-memory fallback when PostgreSQL is unavailable in isolated test runs
  }
}
