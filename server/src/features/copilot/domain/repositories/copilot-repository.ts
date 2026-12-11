import type {
  CopilotMode,
  CopilotSessionRecord,
  CopilotTargetApp,
  UserCopilotWalletRecord,
  VoiceProfileRecord,
} from '../entities/copilot-db.types';
import type { CopilotEntitlementState } from '../entities/copilot-entitlement.types';
import type {
  ApplicantDubAiResult,
  CopilotSttResult,
  InterviewTurnAiResult,
  WarmupTurnResult,
} from '../entities/copilot-ai.types';
import type { ParsedCvSummary } from '../entities/copilot-cv.types';
import type { DeviceTrialRecord } from '../entities/copilot-device-trial.types';

export interface CopilotRepository {
  getWalletFromStore(userId: string): Promise<UserCopilotWalletRecord | null>;
  saveWalletToStore(wallet: UserCopilotWalletRecord): Promise<UserCopilotWalletRecord>;
  getOrSyncUserCopilotWallet(userId: string, deviceHashRaw?: string | null): Promise<UserCopilotWalletRecord>;
  getUserDewBalance(userId: string): Promise<number>;
  consumeDewFromWallet(
    userId: string,
    dewCost: number
  ): Promise<{ ok: boolean; dewRemaining: number; seasonalDewOnly?: boolean }>;
  creditCopilotDewSeconds(userId: string, addedDew: number): Promise<UserCopilotWalletRecord>;
  upsertCopilotSession(session: CopilotSessionRecord): Promise<CopilotSessionRecord>;
  getCopilotSession(sessionId: string): Promise<CopilotSessionRecord | null>;
  listVoiceProfilesForUser(userId: string): Promise<VoiceProfileRecord[]>;
  buildCopilotEntitlementState(userId: string, deviceHashRaw?: string | null): Promise<CopilotEntitlementState>;
  authorizeCopilotModeStart(params: {
    userId: string;
    mode: CopilotMode;
    targetApp: CopilotTargetApp;
    cvContextSummary?: string;
    deviceHash?: string | null;
  }): Promise<
    | { allowed: true; session: CopilotSessionRecord; isTrial: boolean; remainingSeconds: number | null }
    | { allowed: false; code: string; message: string; cooldownUntil?: string | null }
  >;
  meterCopilotHeartbeat(params: {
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
  }>;
  getDeviceTrialRecord(deviceHash: string): Promise<DeviceTrialRecord | null>;
  saveDeviceTrialRecord(record: DeviceTrialRecord): Promise<void>;
  getCircuitBreakerStatus(): Promise<{ tripped: boolean; spentUsdToday: number; capUsd: number }>;
  recordCopilotApiSpendUsd(deltaUsd: number): Promise<void>;
  getCachedUserCv(userId: string): Promise<ParsedCvSummary | null>;
  parseAndCacheUserCv(
    userId: string,
    params: {
      fileName?: string;
      mimeType?: string;
      fileBase64?: string;
      rawText?: string;
      roleHint?: string;
    }
  ): Promise<ParsedCvSummary>;
  transcribeCopilotAudio(params: {
    audioBase64: string;
    mimeType?: string;
    fileName?: string;
    language?: string;
  }): Promise<CopilotSttResult>;
  processInterviewerTurn(params: {
    questionText: string;
    cvContextSummary?: string;
    includeCvBullets: boolean;
    answerLanguage?: 'id' | 'en';
    targetRole?: string;
  }): Promise<InterviewTurnAiResult>;
  translateApplicantSpeech(params: {
    sourceText: string;
    sourceLang: string;
    targetLang: string;
  }): Promise<string>;
  synthesizeKokoroSpeech(params: { text: string; embeddingRef?: string }): Promise<{
    audioBase64?: string;
    audioMimeType?: string;
    ttsProvider: 'kokoro_82m' | 'openai_tts' | 'browser_fallback';
    fallbackToBrowser: boolean;
  }>;
  processApplicantTurn(params: {
    sourceText: string;
    sourceLang: string;
    targetLang: string;
    embeddingRef?: string;
    synthesizeAudio: boolean;
  }): Promise<ApplicantDubAiResult>;
  generateWarmupTurn(params: {
    candidateResponse?: string;
    targetRole?: string;
    cvContextSummary?: string;
    language?: 'id' | 'en';
    turnIndex?: number;
  }): Promise<WarmupTurnResult>;
}
