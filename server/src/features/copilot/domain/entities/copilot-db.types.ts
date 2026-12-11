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
