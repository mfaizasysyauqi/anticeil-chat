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
import { getNextUtcMidnightIso } from './copilot-entitlement.tiers';
import { mapSubscriptionToCopilotTier } from '../../domain/usecases/map-subscription-to-copilot-tier';
import { normalizeDeviceHash } from '../../domain/usecases/normalize-device-hash';
import { getDeviceTrialRecord, saveDeviceTrialRecord } from './copilot-entitlement.trials';

export async function getOrSyncUserCopilotWallet(
  userId: string,
  deviceHashRaw?: string | null
): Promise<UserCopilotWalletRecord> {
  const [effectiveSub, dewBal] = await Promise.all([
    getEffectiveUserPlan(userId).catch(() => 'free' as const),
    loadUserDewBalance(userId),
  ]);
  const planTier = mapSubscriptionToCopilotTier(effectiveSub);
  const paidDewSeconds = Math.max(0, Math.round(dewBal.paidDew * 60));

  let wallet = await getWalletFromStore(userId);
  const deviceHash = normalizeDeviceHash(deviceHashRaw) || wallet?.deviceHash || null;
  const now = new Date();

  if (!wallet) {
    wallet = {
      userId,
      dewBalanceSeconds: paidDewSeconds,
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
    wallet.dewBalanceSeconds = paidDewSeconds;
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

export async function getUserDewBalance(userId: string): Promise<number> {
  const bal = await loadUserDewBalance(userId);
  return bal.paidDew;
}

export async function consumeDewFromWallet(
  userId: string,
  dewCost: number,
): Promise<{ ok: boolean; dewRemaining: number; seasonalDewOnly?: boolean }> {
  const res = await spendPaidDew(userId, dewCost);
  return {
    ok: res.ok,
    dewRemaining: res.balance.paidDew,
    seasonalDewOnly: res.seasonalDewOnly,
  };
}

export async function creditCopilotDewSeconds(
  userId: string,
  addedDew: number
): Promise<UserCopilotWalletRecord> {
  await creditPaidDew(userId, addedDew);
  return getOrSyncUserCopilotWallet(userId);
}
