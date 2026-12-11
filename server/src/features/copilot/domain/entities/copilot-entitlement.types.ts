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
} from '../../data/repositories/copilot-db';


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
    name: 'Starter · 60 Dew',
    dewAmount: 60,
    priceIdr: 19000,
    tagline: 'Dew Permanen untuk Toko Dew, 60–120 mnt Copilot, atau Atlas Agent',
  },
  pass_interview_120: {
    id: 'pass_interview_120',
    name: 'Populer · 240 Dew',
    dewAmount: 240,
    priceIdr: 59000,
    tagline: 'Paket paling populer untuk belanja kosmetik Toko Dew & layanan AI',
  },
  pass_sprint_300: {
    id: 'pass_sprint_300',
    name: 'Pro · 550 Dew',
    dewAmount: 550,
    priceIdr: 129000,
    tagline: 'Kurs Dew terbaik untuk koleksi Toko Dew & pemakaian intensif AI/Voice',
  },
};

export const TIER_RANK: Record<CopilotPlanTier, number> = {
  free: 0,
  pollen: 1,
  nectar: 2,
  royal: 3,
};

export const TRIAL_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6-hour trial cooldown for free anti-abuse lock

export interface CopilotEntitlementState {
  wallet: UserCopilotWalletRecord;
  dewMinutesRemaining: number;
  seasonalDewBalance: number;
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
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
