export type CopilotPlanTier = 'free' | 'pollen' | 'nectar' | 'royal';
export type CopilotMode = 'warm_up' | 'interview' | 'live_dub' | 'full_assist';
export type CopilotTargetApp =
  | 'colony_voice'
  | 'google_meet'
  | 'zoom'
  | 'microsoft_teams'
  | 'discord';

export interface ParsedCvSummary {
  headline: string;
  skills: string[];
  roles: string[];
  projects: string[];
  metrics: string[];
  summaryText: string;
  rawExcerpt: string;
  fileName?: string;
  updatedAt: string;
}

export interface VoiceProfileDto {
  id: string;
  name: string;
  provider: 'kokoro_preset' | 'custom_clone' | 'byok_tts';
  requiredTier: CopilotPlanTier;
  embeddingRef: string;
  ownerUserId: string | null;
  language?: string;
  description?: string;
  unlocked: boolean;
  shareToCommunity?: boolean;
  expiresAt?: string | null;
  createdAt?: string | null;
}

export interface DewTopupPackDto {
  id: string;
  name: string;
  dewAmount: number;
  priceIdr: number;
  finalPriceIdr: number;
  tagline: string;
}

export interface CopilotEntitlementStateDto {
  ok?: boolean;
  wallet: {
    userId: string;
    dewBalanceSeconds: number;
    warmupSecondsUsedToday: number;
    warmupResetAt: string;
    waterSecondsUsedToday: number;
    waterResetAt: string;
    planTier: CopilotPlanTier;
    deviceHash: string | null;
    trialSecondsUsed: number;
    trialCooldownUntil: string | null;
    updatedAt: string;
  };
  dewMinutesRemaining: number;
  seasonalDewBalance?: number;
  seasonKey?: string;
  seasonLabel?: string;
  seasonEndsAt?: string;
  warmupDailyLimitSeconds: number | null;
  warmupSecondsRemaining: number | null;
  waterDailyLimitSeconds?: number;
  waterSecondsRemaining?: number;
  freeTrialLimitSeconds: number;
  freeTrialRemainingSeconds: number;
  ssoEnabled: boolean;
  customCloneMaxSlots: number;
  customCloneUsedSlots: number;
  customCloneDonatedCount?: number;
  paygDiscountPct: number;
  voices: VoiceProfileDto[];
  circuitBreaker: { tripped: boolean; spentUsdToday: number; capUsd: number };
  userCircuitBreaker?: { tripped: boolean; spentUsdToday: number; capUsd: number | null };
  topupPacks: DewTopupPackDto[];
  accountVerified: boolean;
  cvProfile?: ParsedCvSummary | null;
}

export interface CopilotSessionDto {
  id: string;
  userId: string;
  mode: CopilotMode;
  targetApp: CopilotTargetApp;
  cvContextSummary: string;
  durationSeconds: number;
  dewDeducted: number;
  status: string;
  createdAt: string;
}
