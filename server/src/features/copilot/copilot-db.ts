import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';

export type CopilotPlanTier = 'free' | 'pollen' | 'nectar' | 'royal';
export type CopilotMode = 'warm_up' | 'interview' | 'live_dub' | 'full_assist';
export type CopilotTargetApp = 'colony_voice' | 'google_meet' | 'zoom' | 'discord';
export type CopilotSessionStatus = 'active' | 'paused' | 'ended' | 'exhausted' | 'queued';
export type VoiceProfileProvider = 'kokoro_preset' | 'custom_clone';

export interface UserCopilotWalletRecord {
  userId: string;
  dewBalanceSeconds: number;
  warmupSecondsUsedToday: number;
  warmupResetAt: string;
  planTier: CopilotPlanTier;
  deviceHash: string | null;
  trialSecondsUsed: number;
  trialCooldownUntil: string | null;
  updatedAt: string;
}

export interface CopilotSessionRecord {
  id: string;
  userId: string;
  mode: CopilotMode;
  targetApp: CopilotTargetApp;
  cvContextSummary: string;
  durationSeconds: number;
  dewDeducted: number;
  status: CopilotSessionStatus;
  deviceHash?: string | null;
  createdAt: string;
  endedAt?: string | null;
}

export interface VoiceProfileRecord {
  id: string;
  name: string;
  provider: VoiceProfileProvider;
  requiredTier: CopilotPlanTier;
  embeddingRef: string;
  ownerUserId: string | null;
  language?: string;
  description?: string;
  createdAt?: string;
}

export const DEFAULT_KOKORO_PRESETS: VoiceProfileRecord[] = [
  {
    id: 'kokoro_af_heart',
    name: 'Heart (US Clear Female)',
    provider: 'kokoro_preset',
    requiredTier: 'free',
    embeddingRef: 'af_heart',
    ownerUserId: null,
    language: 'en',
    description: 'Default crisp conversational English voice',
  },
  {
    id: 'kokoro_af_bella',
    name: 'Bella (US Warm Female)',
    provider: 'kokoro_preset',
    requiredTier: 'pollen',
    embeddingRef: 'af_bella',
    ownerUserId: null,
    language: 'en',
    description: 'Polished empathetic tone for interviews & standups',
  },
  {
    id: 'kokoro_am_adam',
    name: 'Adam (US Confident Male)',
    provider: 'kokoro_preset',
    requiredTier: 'pollen',
    embeddingRef: 'am_adam',
    ownerUserId: null,
    language: 'en',
    description: 'Clear technical briefing & product pitch voice',
  },
  {
    id: 'kokoro_am_michael',
    name: 'Michael (US Executive Male)',
    provider: 'kokoro_preset',
    requiredTier: 'nectar',
    embeddingRef: 'am_michael',
    ownerUserId: null,
    language: 'en',
    description: 'Deep balanced timbre for leadership & client calls',
  },
  {
    id: 'kokoro_bf_emma',
    name: 'Emma (UK Studio Female)',
    provider: 'kokoro_preset',
    requiredTier: 'nectar',
    embeddingRef: 'bf_emma',
    ownerUserId: null,
    language: 'en',
    description: 'British English articulate voice pack',
  },
  {
    id: 'kokoro_bm_george',
    name: 'George (UK Studio Male)',
    provider: 'kokoro_preset',
    requiredTier: 'nectar',
    embeddingRef: 'bm_george',
    ownerUserId: null,
    language: 'en',
    description: 'British formal tone for global panels',
  },
  {
    id: 'kokoro_ff_siwis',
    name: 'Siwis (FR Studio Female)',
    provider: 'kokoro_preset',
    requiredTier: 'nectar',
    embeddingRef: 'ff_siwis',
    ownerUserId: null,
    language: 'fr',
    description: 'Multilingual European voice pack',
  },
  {
    id: 'kokoro_jf_alpha',
    name: 'Alpha (JP Natural Female)',
    provider: 'kokoro_preset',
    requiredTier: 'nectar',
    embeddingRef: 'jf_alpha',
    ownerUserId: null,
    language: 'ja',
    description: 'Japanese technical call preset',
  },
];

let copilotTablesEnsured = false;

export async function ensureCopilotTables(): Promise<void> {
  if (copilotTablesEnsured) return;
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
    copilotTablesEnsured = true;
  } catch {
    // Graceful KV / in-memory fallback when PostgreSQL is unavailable in isolated test runs
  }
}

export async function getWalletFromStore(userId: string): Promise<UserCopilotWalletRecord | null> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT user_id, dew_balance_seconds, warmup_seconds_used_today, warmup_reset_at, plan_tier, device_hash, trial_seconds_used, trial_cooldown_until, updated_at
       FROM user_copilot_wallets WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    if (rows[0]) {
      return {
        userId: rows[0].user_id,
        dewBalanceSeconds: Number(rows[0].dew_balance_seconds || 0),
        warmupSecondsUsedToday: Number(rows[0].warmup_seconds_used_today || 0),
        warmupResetAt: new Date(rows[0].warmup_reset_at || Date.now()).toISOString(),
        planTier: (rows[0].plan_tier || 'free') as CopilotPlanTier,
        deviceHash: rows[0].device_hash || null,
        trialSecondsUsed: Number(rows[0].trial_seconds_used || 0),
        trialCooldownUntil: rows[0].trial_cooldown_until ? new Date(rows[0].trial_cooldown_until).toISOString() : null,
        updatedAt: new Date(rows[0].updated_at || Date.now()).toISOString(),
      };
    }
  } catch {}
  return kvGet<UserCopilotWalletRecord | null>(`copilot_wallet_${userId}`, null);
}

export async function saveWalletToStore(wallet: UserCopilotWalletRecord): Promise<UserCopilotWalletRecord> {
  await ensureCopilotTables();
  try {
    await dbQuery(
      `INSERT INTO user_copilot_wallets (
         user_id, dew_balance_seconds, warmup_seconds_used_today, warmup_reset_at,
         plan_tier, device_hash, trial_seconds_used, trial_cooldown_until, updated_at
       )
       VALUES ($1, $2, $3, $4::timestamptz, $5, $6, $7, $8::timestamptz, NOW())
       ON CONFLICT (user_id) DO UPDATE SET
         dew_balance_seconds = EXCLUDED.dew_balance_seconds,
         warmup_seconds_used_today = EXCLUDED.warmup_seconds_used_today,
         warmup_reset_at = EXCLUDED.warmup_reset_at,
         plan_tier = EXCLUDED.plan_tier,
         device_hash = COALESCE(EXCLUDED.device_hash, user_copilot_wallets.device_hash),
         trial_seconds_used = EXCLUDED.trial_seconds_used,
         trial_cooldown_until = EXCLUDED.trial_cooldown_until,
         updated_at = NOW()`,
      [
        wallet.userId,
        Math.max(0, Math.round(wallet.dewBalanceSeconds)),
        Math.max(0, Math.round(wallet.warmupSecondsUsedToday)),
        wallet.warmupResetAt,
        wallet.planTier,
        wallet.deviceHash || null,
        Math.max(0, Math.round(wallet.trialSecondsUsed)),
        wallet.trialCooldownUntil || null,
      ]
    );
  } catch {}
  await kvSet(`copilot_wallet_${wallet.userId}`, wallet);
  return wallet;
}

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

export async function listVoiceProfilesForUser(userId: string): Promise<VoiceProfileRecord[]> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT id, name, provider, required_tier, embedding_ref, owner_user_id, language, description, created_at
       FROM voice_profiles
       WHERE owner_user_id IS NULL OR owner_user_id = $1
       ORDER BY provider ASC, created_at ASC`,
      [userId]
    );
    if (rows.length > 0) {
      return rows.map((r) => ({
        id: r.id,
        name: r.name,
        provider: r.provider as VoiceProfileProvider,
        requiredTier: r.required_tier as CopilotPlanTier,
        embeddingRef: r.embedding_ref,
        ownerUserId: r.owner_user_id || null,
        language: r.language || 'en',
        description: r.description || '',
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
      }));
    }
  } catch {}
  const custom = await kvGet<VoiceProfileRecord[]>(`copilot_custom_voices_${userId}`, []);
  return [...DEFAULT_KOKORO_PRESETS, ...(Array.isArray(custom) ? custom : [])];
}
