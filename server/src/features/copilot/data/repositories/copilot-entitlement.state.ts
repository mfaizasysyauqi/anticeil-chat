import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, getDbUserProfile, kvGet, kvSet } from '../../../../core/infrastructure/db';
import {
  creditPaidDew,
  getEffectiveUserPlan,
  loadUserDewBalance,
  setPaidDewFromWalletSeconds,
  spendPaidDew,
} from '../../../billing/data/repositories/order.service';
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
import { getCircuitBreakerStatus } from './copilot-entitlement.tiers';
import { getDewRatePerMinute } from '../../domain/usecases/get-dew-rate-per-minute';
import { hasTierAccess } from '../../domain/usecases/has-tier-access';
import { saveDeviceTrialRecord } from './copilot-entitlement.trials';
import { COPILOT_DEW_PACKS, CopilotEntitlementState, TRIAL_COOLDOWN_MS } from '../../domain/entities/copilot-entitlement.types';
import { getOrSyncUserCopilotWallet } from './copilot-entitlement.wallet';

export async function buildCopilotEntitlementState(
  userId: string,
  deviceHashRaw?: string | null
): Promise<CopilotEntitlementState> {
  const [wallet, dewBal, voicesRaw] = await Promise.all([
    getOrSyncUserCopilotWallet(userId, deviceHashRaw),
    loadUserDewBalance(userId),
    listVoiceProfilesForUser(userId),
  ]);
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
    seasonalDewBalance: dewBal.seasonalDew,
    seasonKey: dewBal.seasonKey,
    seasonLabel: dewBal.seasonLabel,
    seasonEndsAt: dewBal.seasonEndsAt,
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
    await setPaidDewFromWalletSeconds(params.userId, wallet.dewBalanceSeconds);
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
