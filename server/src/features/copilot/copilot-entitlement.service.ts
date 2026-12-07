import crypto from 'crypto';
import { env } from '../../config/env';
import { dbQuery, getDbUserProfile, kvGet, kvSet } from '../../infrastructure/db';
import { getEffectiveUserPlan } from '../billing/order.service';
import {
  DEFAULT_KOKORO_PRESETS,
  ensureCopilotTables,
  getCopilotSession,
  getWalletFromStore,
  listVoiceProfilesForUser,
  saveWalletToStore,
  upsertCopilotSession,
  type CopilotMode,
  type CopilotPlanTier,
  type CopilotSessionRecord,
  type CopilotTargetApp,
  type UserCopilotWalletRecord,
  type VoiceProfileRecord,
} from './copilot-db';

export interface DewTopupPackMeta {
  id: string;
  name: string;
  dewAmount: number;
  priceIdr: number;
  tagline: string;
}

export const COPILOT_DEW_PACKS: Record<string, DewTopupPackMeta> = {
  pass_starter_30: {
    id: 'pass_starter_30',
    name: 'Starter · 30 Dew',
    dewAmount: 30,
    priceIdr: 19000,
    tagline: 'Saldo Dew untuk Toko Dew & pemakaian fitur AI/Voice Anticeil',
  },
  pass_interview_120: {
    id: 'pass_interview_120',
    name: 'Populer · 120 Dew',
    dewAmount: 120,
    priceIdr: 59000,
    tagline: 'Paket paling populer untuk belanja kosmetik Toko Dew & layanan AI',
  },
  pass_sprint_300: {
    id: 'pass_sprint_300',
    name: 'Pro · 300 Dew',
    dewAmount: 300,
    priceIdr: 129000,
    tagline: 'Nilai terbaik untuk koleksi Toko Dew & pemakaian intensif AI/Voice',
  },
};

const TIER_RANK: Record<CopilotPlanTier, number> = {
  free: 0,
  pollen: 1,
  nectar: 2,
  royal: 3,
};

const TRIAL_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6-hour trial cooldown for free anti-abuse lock

export function mapSubscriptionToCopilotTier(planId?: string | null): CopilotPlanTier {
  const clean = String(planId || '').toLowerCase();
  if (clean === 'royal_enterprise' || clean === 'royal') return 'royal';
  if (clean === 'nectar_boost' || clean === 'nectar') return 'nectar';
  if (clean === 'nectar_basic' || clean === 'pollen') return 'pollen';
  return 'free';
}

export function normalizeDeviceHash(raw?: string | null): string | null {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  if (/^[a-f0-9]{64}$/i.test(clean)) return clean.toLowerCase();
  return crypto.createHash('sha256').update(clean).digest('hex');
}

export function getDewRatePerMinute(mode: CopilotMode): number {
  if (mode === 'warm_up') return 0;
  if (mode === 'interview') return 0.5;
  return 1.0; // live_dub & full_assist
}

export function hasTierAccess(userTier: CopilotPlanTier, requiredTier: CopilotPlanTier): boolean {
  return TIER_RANK[userTier] >= TIER_RANK[requiredTier];
}

export function getNextUtcMidnightIso(): string {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

export function getDailySpendKey(): string {
  const day = new Date().toISOString().slice(0, 10);
  return `copilot_daily_spend_${day}`;
}

export async function getCircuitBreakerStatus(): Promise<{
  tripped: boolean;
  spentUsdToday: number;
  capUsd: number;
}> {
  const capUsd = env.copilot.dailySpendCapUsd();
  const rec = await kvGet<{ spentUsd?: number }>(getDailySpendKey(), { spentUsd: 0 });
  const spentUsdToday = Number(rec?.spentUsd || 0);
  return {
    tripped: spentUsdToday >= capUsd,
    spentUsdToday: Number(spentUsdToday.toFixed(4)),
    capUsd,
  };
}

export async function recordCopilotApiSpendUsd(deltaUsd: number): Promise<void> {
  if (!Number.isFinite(deltaUsd) || deltaUsd <= 0) return;
  const key = getDailySpendKey();
  const rec = await kvGet<{ spentUsd?: number }>(key, { spentUsd: 0 });
  const next = Number(rec?.spentUsd || 0) + deltaUsd;
  await kvSet(key, { spentUsd: Number(next.toFixed(6)), updatedAt: new Date().toISOString() });
}

interface DeviceTrialRecord {
  deviceHash: string;
  firstUserId: string;
  trialSecondsUsed: number;
  cooldownUntil: string | null;
}

async function getDeviceTrialRecord(deviceHash: string): Promise<DeviceTrialRecord | null> {
  await ensureCopilotTables();
  try {
    const rows = await dbQuery<any>(
      `SELECT device_hash, first_user_id, trial_seconds_used, cooldown_until
       FROM copilot_device_trials WHERE device_hash = $1 LIMIT 1`,
      [deviceHash]
    );
    if (rows[0]) {
      return {
        deviceHash: rows[0].device_hash,
        firstUserId: rows[0].first_user_id,
        trialSecondsUsed: Number(rows[0].trial_seconds_used || 0),
        cooldownUntil: rows[0].cooldown_until ? new Date(rows[0].cooldown_until).toISOString() : null,
      };
    }
  } catch {}
  return kvGet<DeviceTrialRecord | null>(`copilot_device_trial_${deviceHash}`, null);
}

async function saveDeviceTrialRecord(record: DeviceTrialRecord): Promise<void> {
  await ensureCopilotTables();
  try {
    await dbQuery(
      `INSERT INTO copilot_device_trials (device_hash, first_user_id, trial_seconds_used, cooldown_until, updated_at)
       VALUES ($1, $2, $3, $4::timestamptz, NOW())
       ON CONFLICT (device_hash) DO UPDATE SET
         trial_seconds_used = EXCLUDED.trial_seconds_used,
         cooldown_until = EXCLUDED.cooldown_until,
         updated_at = NOW()`,
      [record.deviceHash, record.firstUserId, record.trialSecondsUsed, record.cooldownUntil || null]
    );
  } catch {}
  await kvSet(`copilot_device_trial_${record.deviceHash}`, record);
}

export async function getOrSyncUserCopilotWallet(
  userId: string,
  deviceHashRaw?: string | null
): Promise<UserCopilotWalletRecord> {
  const effectiveSub = await getEffectiveUserPlan(userId).catch(() => 'free' as const);
  const planTier = mapSubscriptionToCopilotTier(effectiveSub);

  const shopBal = await kvGet<{ dew?: number; orbs?: number; currencyCode?: string } | null>(
    `community_shop_balance_${userId}`,
    null
  );
  const shopDew =
    typeof shopBal?.dew === 'number'
      ? shopBal.dew
      : typeof shopBal?.orbs === 'number'
      ? shopBal.orbs
      : 0;

  let wallet = await getWalletFromStore(userId);
  const deviceHash = normalizeDeviceHash(deviceHashRaw) || wallet?.deviceHash || null;
  const now = new Date();

  if (!wallet) {
    wallet = {
      userId,
      dewBalanceSeconds: Math.max(0, Math.round(shopDew * 60)),
      warmupSecondsUsedToday: 0,
      warmupResetAt: getNextUtcMidnightIso(),
      planTier,
      deviceHash,
      trialSecondsUsed: 0,
      trialCooldownUntil: null,
      updatedAt: now.toISOString(),
    };
  } else {
    wallet.planTier = planTier;
    if (deviceHash && !wallet.deviceHash) {
      wallet.deviceHash = deviceHash;
    }
    // Reset daily warm-up quota when reset window has passed
    if (new Date(wallet.warmupResetAt).getTime() <= now.getTime()) {
      wallet.warmupSecondsUsedToday = 0;
      wallet.warmupResetAt = getNextUtcMidnightIso();
    }
    // Reset trial cooldown if cooldown expired
    if (wallet.trialCooldownUntil && new Date(wallet.trialCooldownUntil).getTime() <= now.getTime()) {
      wallet.trialSecondsUsed = 0;
      wallet.trialCooldownUntil = null;
    }
    // Sync higher shop dew credit into seconds (e.g. mission claim or billing bonus)
    if (shopBal && Math.round(shopDew * 60) > wallet.dewBalanceSeconds + 59) {
      wallet.dewBalanceSeconds = Math.round(shopDew * 60);
    }
  }

  // Anti-abuse cross-account device trial enforcement for free tier
  if (deviceHash && planTier === 'free') {
    const devTrial = await getDeviceTrialRecord(deviceHash);
    if (devTrial) {
      if (devTrial.cooldownUntil && new Date(devTrial.cooldownUntil).getTime() <= now.getTime()) {
        devTrial.trialSecondsUsed = 0;
        devTrial.cooldownUntil = null;
        await saveDeviceTrialRecord(devTrial);
      }
      if (devTrial.trialSecondsUsed > wallet.trialSecondsUsed) {
        wallet.trialSecondsUsed = devTrial.trialSecondsUsed;
      }
      if (devTrial.cooldownUntil && (!wallet.trialCooldownUntil || devTrial.cooldownUntil > wallet.trialCooldownUntil)) {
        wallet.trialCooldownUntil = devTrial.cooldownUntil;
      }
    }
  }

  return saveWalletToStore(wallet);
}

async function syncWalletDewToShopBalance(userId: string, dewBalanceSeconds: number): Promise<void> {
  const prev = await kvGet<Record<string, any>>(`community_shop_balance_${userId}`, {
    dew: 0,
    orbs: 0,
    currencyCode: 'IDR',
  });
  const nextDew = Math.max(0, Number((dewBalanceSeconds / 60).toFixed(2)));
  await kvSet(`community_shop_balance_${userId}`, {
    ...prev,
    dew: nextDew,
    orbs: Math.floor(nextDew),
    currencyCode: prev?.currencyCode || 'IDR',
  });
}

export async function getUserDewBalance(userId: string): Promise<number> {
  const wallet = await getOrSyncUserCopilotWallet(userId);
  return Math.max(0, Number((wallet.dewBalanceSeconds / 60).toFixed(2)));
}

export async function consumeDewFromWallet(
  userId: string,
  dewCost: number,
): Promise<{ ok: boolean; dewRemaining: number }> {
  const wallet = await getOrSyncUserCopilotWallet(userId);
  const costSeconds = Math.max(1, Math.round(dewCost * 60));
  if (wallet.dewBalanceSeconds < costSeconds) {
    return {
      ok: false,
      dewRemaining: Math.max(0, Number((wallet.dewBalanceSeconds / 60).toFixed(2))),
    };
  }
  wallet.dewBalanceSeconds = Math.max(0, wallet.dewBalanceSeconds - costSeconds);
  await saveWalletToStore(wallet);
  await syncWalletDewToShopBalance(userId, wallet.dewBalanceSeconds);
  return {
    ok: true,
    dewRemaining: Math.max(0, Number((wallet.dewBalanceSeconds / 60).toFixed(2))),
  };
}

export async function creditCopilotDewSeconds(
  userId: string,
  addedDew: number
): Promise<UserCopilotWalletRecord> {
  const wallet = await getOrSyncUserCopilotWallet(userId);
  const deltaSeconds = Math.max(0, Math.round(addedDew * 60));
  wallet.dewBalanceSeconds += deltaSeconds;
  await saveWalletToStore(wallet);
  await syncWalletDewToShopBalance(userId, wallet.dewBalanceSeconds);
  return wallet;
}

export interface CopilotEntitlementState {
  wallet: UserCopilotWalletRecord;
  dewMinutesRemaining: number;
  warmupDailyLimitSeconds: number | null;
  warmupSecondsRemaining: number | null;
  freeTrialLimitSeconds: number;
  freeTrialRemainingSeconds: number;
  ssoEnabled: boolean;
  customCloneMaxSlots: number;
  customCloneUsedSlots: number;
  paygDiscountPct: number;
  voices: Array<VoiceProfileRecord & { unlocked: boolean }>;
  circuitBreaker: { tripped: boolean; spentUsdToday: number; capUsd: number };
  topupPacks: Array<DewTopupPackMeta & { finalPriceIdr: number }>;
  accountVerified: boolean;
}

export async function buildCopilotEntitlementState(
  userId: string,
  deviceHashRaw?: string | null
): Promise<CopilotEntitlementState> {
  const wallet = await getOrSyncUserCopilotWallet(userId, deviceHashRaw);
  const voicesRaw = await listVoiceProfilesForUser(userId);
  const customVoices = voicesRaw.filter((v) => v.provider === 'custom_clone' && v.ownerUserId === userId);

  const freeWarmupLimit = env.copilot.freeWarmupDailySeconds();
  const warmupDailyLimitSeconds = wallet.planTier === 'free' ? freeWarmupLimit : null;
  const warmupSecondsRemaining =
    warmupDailyLimitSeconds !== null
      ? Math.max(0, warmupDailyLimitSeconds - wallet.warmupSecondsUsedToday)
      : null;

  const freeTrialLimitSeconds = env.copilot.freeTrialSeconds();
  const inCooldown =
    Boolean(wallet.trialCooldownUntil) && new Date(wallet.trialCooldownUntil!).getTime() > Date.now();
  const freeTrialRemainingSeconds = inCooldown
    ? 0
    : Math.max(0, freeTrialLimitSeconds - wallet.trialSecondsUsed);

  const paygDiscountPct = wallet.planTier === 'nectar' || wallet.planTier === 'royal' ? 15 : 0;
  const circuitBreaker = await getCircuitBreakerStatus();
  const profile = await getDbUserProfile(userId);

  return {
    wallet,
    dewMinutesRemaining: Number((wallet.dewBalanceSeconds / 60).toFixed(2)),
    warmupDailyLimitSeconds,
    warmupSecondsRemaining,
    freeTrialLimitSeconds,
    freeTrialRemainingSeconds,
    ssoEnabled: wallet.planTier === 'royal',
    customCloneMaxSlots: wallet.planTier === 'royal' ? 2 : 0,
    customCloneUsedSlots: customVoices.length,
    paygDiscountPct,
    voices: (voicesRaw.length > 0 ? voicesRaw : DEFAULT_KOKORO_PRESETS).map((v) => ({
      ...v,
      unlocked:
        v.ownerUserId === userId
          ? wallet.planTier === 'royal'
          : hasTierAccess(wallet.planTier, v.requiredTier),
    })),
    circuitBreaker,
    topupPacks: Object.values(COPILOT_DEW_PACKS).map((pack) => ({
      ...pack,
      finalPriceIdr:
        paygDiscountPct > 0
          ? Math.round((pack.priceIdr * (100 - paygDiscountPct)) / 100)
          : pack.priceIdr,
    })),
    accountVerified: Boolean(profile?.email),
  };
}

export async function authorizeCopilotModeStart(params: {
  userId: string;
  mode: CopilotMode;
  targetApp: CopilotTargetApp;
  cvContextSummary?: string;
  deviceHash?: string | null;
}): Promise<
  | { allowed: true; session: CopilotSessionRecord; isTrial: boolean; remainingSeconds: number | null }
  | { allowed: false; code: string; message: string; cooldownUntil?: string | null }
> {
  const state = await buildCopilotEntitlementState(params.userId, params.deviceHash);
  const { wallet, circuitBreaker } = state;

  // Circuit breaker protects viral traffic spikes on free trials
  if (circuitBreaker.tripped && wallet.planTier === 'free' && wallet.dewBalanceSeconds < 60) {
    return {
      allowed: false,
      code: 'GLOBAL_CIRCUIT_BREAKER',
      message: 'Kapasitas gratis sedang antre karena lonjakan trafik. Silakan coba beberapa saat lagi atau isi saldo Dew.',
    };
  }

  if (params.mode === 'warm_up') {
    if (wallet.planTier === 'free' && (state.warmupSecondsRemaining ?? 0) <= 0) {
      return {
        allowed: false,
        code: 'WARMUP_QUOTA_EXHAUSTED',
        message: 'Kuota gratis Warm-up 15 menit hari ini sudah habis. Upgrade ke Pollen/Nectar/Royal untuk akses tak terbatas.',
      };
    }
    const session = await upsertCopilotSession({
      id: `cop_${crypto.randomBytes(8).toString('hex')}`,
      userId: params.userId,
      mode: params.mode,
      targetApp: params.targetApp,
      cvContextSummary: String(params.cvContextSummary || '').slice(0, 1200),
      durationSeconds: 0,
      dewDeducted: 0,
      status: 'active',
      deviceHash: wallet.deviceHash,
      createdAt: new Date().toISOString(),
    });
    return {
      allowed: true,
      session,
      isTrial: false,
      remainingSeconds: state.warmupSecondsRemaining,
    };
  }

  // Paid dew or paid plan balance check
  const ratePerMin = getDewRatePerMinute(params.mode);
  const requiredSecondsForOneUnit = Math.max(1, Math.ceil(ratePerMin * 5));

  if (wallet.dewBalanceSeconds >= requiredSecondsForOneUnit) {
    const session = await upsertCopilotSession({
      id: `cop_${crypto.randomBytes(8).toString('hex')}`,
      userId: params.userId,
      mode: params.mode,
      targetApp: params.targetApp,
      cvContextSummary: String(params.cvContextSummary || '').slice(0, 1200),
      durationSeconds: 0,
      dewDeducted: 0,
      status: 'active',
      deviceHash: wallet.deviceHash,
      createdAt: new Date().toISOString(),
    });
    return {
      allowed: true,
      session,
      isTrial: false,
      remainingSeconds: Math.floor(wallet.dewBalanceSeconds / ratePerMin),
    };
  }

  // Free live/interview trial capped at 3-5 minutes with device_hash anti-abuse lock + account verification check
  if (wallet.planTier === 'free') {
    if (!state.accountVerified) {
      return {
        allowed: false,
        code: 'VERIFICATION_REQUIRED',
        message: 'Verifikasi email / akun Google diperlukan sebelum memulai sesi uji coba Live atau Interview.',
      };
    }
    if (state.freeTrialRemainingSeconds <= 0) {
      return {
        allowed: false,
        code: 'FREE_TRIAL_COOLDOWN',
        message: 'Batas uji coba gratis (4 menit per perangkat) telah habis dan sedang cooldown. Isi saldo Dew untuk lanjut.',
        cooldownUntil: wallet.trialCooldownUntil,
      };
    }
    const session = await upsertCopilotSession({
      id: `cop_${crypto.randomBytes(8).toString('hex')}`,
      userId: params.userId,
      mode: params.mode,
      targetApp: params.targetApp,
      cvContextSummary: String(params.cvContextSummary || '').slice(0, 1200),
      durationSeconds: 0,
      dewDeducted: 0,
      status: 'active',
      deviceHash: wallet.deviceHash,
      createdAt: new Date().toISOString(),
    });
    return {
      allowed: true,
      session,
      isTrial: true,
      remainingSeconds: state.freeTrialRemainingSeconds,
    };
  }

  return {
    allowed: false,
    code: 'INSUFFICIENT_DEW',
    message: 'Saldo Dew habis. Silakan isi saldo Dew untuk melanjutkan sesi live.',
  };
}

export async function meterCopilotHeartbeat(params: {
  userId: string;
  sessionId: string;
  deltaSeconds: number;
  mode?: CopilotMode;
  deviceHash?: string | null;
}): Promise<{
  ok: boolean;
  exhausted: boolean;
  code?: string;
  session: CopilotSessionRecord | null;
  wallet: UserCopilotWalletRecord;
  dewMinutesRemaining: number;
  warmupSecondsRemaining: number | null;
  freeTrialRemainingSeconds: number;
}> {
  const stepSec = Math.min(30, Math.max(1, Math.round(params.deltaSeconds || 5)));
  const wallet = await getOrSyncUserCopilotWallet(params.userId, params.deviceHash);
  const session = await getCopilotSession(params.sessionId);
  const mode: CopilotMode = params.mode || session?.mode || 'interview';

  if (session && session.userId !== params.userId) {
    return {
      ok: false,
      exhausted: true,
      code: 'FORBIDDEN',
      session,
      wallet,
      dewMinutesRemaining: Number((wallet.dewBalanceSeconds / 60).toFixed(2)),
      warmupSecondsRemaining:
        wallet.planTier === 'free'
          ? Math.max(0, env.copilot.freeWarmupDailySeconds() - wallet.warmupSecondsUsedToday)
          : null,
      freeTrialRemainingSeconds: Math.max(0, env.copilot.freeTrialSeconds() - wallet.trialSecondsUsed),
    };
  }

  if (mode === 'warm_up') {
    if (wallet.planTier === 'free') {
      wallet.warmupSecondsUsedToday += stepSec;
      await saveWalletToStore(wallet);
    }
    if (session) {
      session.mode = mode;
      session.durationSeconds += stepSec;
      await upsertCopilotSession(session);
    }
    const warmupLimit = wallet.planTier === 'free' ? env.copilot.freeWarmupDailySeconds() : null;
    const warmupRemaining =
      warmupLimit !== null ? Math.max(0, warmupLimit - wallet.warmupSecondsUsedToday) : null;
    const exhausted = warmupRemaining !== null && warmupRemaining <= 0;
    if (exhausted && session) {
      session.status = 'exhausted';
      session.endedAt = new Date().toISOString();
      await upsertCopilotSession(session);
    }
    return {
      ok: !exhausted,
      exhausted,
      code: exhausted ? 'WARMUP_QUOTA_EXHAUSTED' : undefined,
      session,
      wallet,
      dewMinutesRemaining: Number((wallet.dewBalanceSeconds / 60).toFixed(2)),
      warmupSecondsRemaining: warmupRemaining,
      freeTrialRemainingSeconds: Math.max(0, env.copilot.freeTrialSeconds() - wallet.trialSecondsUsed),
    };
  }

  // Paid balance vs free device-locked trial deduction
  const rate = getDewRatePerMinute(mode);
  const dewSecCost = Math.max(1, Math.round(stepSec * rate));
  const dewDelta = Number((dewSecCost / 60).toFixed(4));
  let exhausted = false;
  let code: string | undefined;

  if (wallet.dewBalanceSeconds > 0) {
    wallet.dewBalanceSeconds = Math.max(0, wallet.dewBalanceSeconds - dewSecCost);
    await saveWalletToStore(wallet);
    await syncWalletDewToShopBalance(params.userId, wallet.dewBalanceSeconds);
    if (session) {
      session.dewDeducted = Number((Number(session.dewDeducted || 0) + dewDelta).toFixed(4));
    }
    if (wallet.dewBalanceSeconds <= 0) {
      exhausted = true;
      code = 'INSUFFICIENT_DEW';
    }
  } else if (wallet.planTier === 'free') {
    wallet.trialSecondsUsed += stepSec;
    const trialLimit = env.copilot.freeTrialSeconds();
    if (wallet.trialSecondsUsed >= trialLimit) {
      wallet.trialSecondsUsed = trialLimit;
      wallet.trialCooldownUntil = new Date(Date.now() + TRIAL_COOLDOWN_MS).toISOString();
      exhausted = true;
      code = 'FREE_TRIAL_COOLDOWN';
    }
    await saveWalletToStore(wallet);
    if (wallet.deviceHash) {
      await saveDeviceTrialRecord({
        deviceHash: wallet.deviceHash,
        firstUserId: params.userId,
        trialSecondsUsed: wallet.trialSecondsUsed,
        cooldownUntil: wallet.trialCooldownUntil,
      });
    }
  } else {
    exhausted = true;
    code = 'INSUFFICIENT_DEW';
  }

  if (session) {
    session.mode = mode;
    session.durationSeconds += stepSec;
    if (exhausted) {
      session.status = 'exhausted';
      session.endedAt = new Date().toISOString();
    }
    await upsertCopilotSession(session);
  }

  return {
    ok: !exhausted,
    exhausted,
    code,
    session,
    wallet,
    dewMinutesRemaining: Number((wallet.dewBalanceSeconds / 60).toFixed(2)),
    warmupSecondsRemaining:
      wallet.planTier === 'free'
        ? Math.max(0, env.copilot.freeWarmupDailySeconds() - wallet.warmupSecondsUsedToday)
        : null,
    freeTrialRemainingSeconds: Math.max(0, env.copilot.freeTrialSeconds() - wallet.trialSecondsUsed),
  };
}
