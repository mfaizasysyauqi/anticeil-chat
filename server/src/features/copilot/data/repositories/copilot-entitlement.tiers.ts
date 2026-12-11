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
import { TIER_RANK } from '../../domain/entities/copilot-entitlement.types';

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
