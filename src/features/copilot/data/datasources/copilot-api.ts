import { api } from '@/core/network/api';

export type CopilotPlanTier = 'free' | 'pollen' | 'nectar' | 'royal';
export type CopilotMode = 'warm_up' | 'interview' | 'live_dub' | 'full_assist';
export type CopilotTargetApp = 'colony_voice' | 'google_meet' | 'zoom' | 'discord';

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
  provider: 'kokoro_preset' | 'custom_clone';
  requiredTier: CopilotPlanTier;
  embeddingRef: string;
  ownerUserId: string | null;
  language?: string;
  description?: string;
  unlocked: boolean;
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
  freeTrialLimitSeconds: number;
  freeTrialRemainingSeconds: number;
  ssoEnabled: boolean;
  customCloneMaxSlots: number;
  customCloneUsedSlots: number;
  paygDiscountPct: number;
  voices: VoiceProfileDto[];
  circuitBreaker: { tripped: boolean; spentUsdToday: number; capUsd: number };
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

function assertObj<T extends Record<string, any>>(res: unknown): T {
  if (!res || Array.isArray(res) || typeof res !== 'object') {
    throw new Error('Backend API tidak tersedia');
  }
  return res as T;
}

export const copilotApi = {
  async getState(deviceHash?: string): Promise<CopilotEntitlementStateDto | null> {
    try {
      const res = await api.request<CopilotEntitlementStateDto>('GET', '/v1/copilot/state', undefined, {
        params: deviceHash ? { deviceHash } : undefined,
      });
      return assertObj<CopilotEntitlementStateDto>(res);
    } catch {
      return null;
    }
  },

  async parseCv(payload: {
    fileName?: string;
    mimeType?: string;
    fileBase64?: string;
    rawText?: string;
    roleHint?: string;
  }): Promise<ParsedCvSummary> {
    const res = await api.request<{ ok: boolean; cvProfile: ParsedCvSummary }>(
      'POST',
      '/copilot/parse-cv',
      payload
    );
    return assertObj<{ ok: boolean; cvProfile: ParsedCvSummary }>(res).cvProfile;
  },

  async updateCv(payload: Partial<ParsedCvSummary> & { clear?: boolean; rawText?: string }): Promise<ParsedCvSummary | null> {
    const res = await api.request<{ ok: boolean; cvProfile: ParsedCvSummary | null }>(
      'PUT',
      '/v1/copilot/cv',
      payload
    );
    return assertObj<{ ok: boolean; cvProfile: ParsedCvSummary | null }>(res).cvProfile;
  },

  async startSession(payload: {
    mode: CopilotMode;
    targetApp: CopilotTargetApp;
    deviceHash?: string;
    cvContextSummary?: string;
  }): Promise<{
    ok: boolean;
    session: CopilotSessionDto;
    isTrial: boolean;
    remainingSeconds: number | null;
    state: CopilotEntitlementStateDto;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/sessions/start', payload);
    return assertObj(res);
  },

  async heartbeat(
    sessionId: string,
    payload: { deltaSeconds: number; mode?: CopilotMode; deviceHash?: string }
  ): Promise<{
    ok: boolean;
    exhausted: boolean;
    code?: string;
    dewMinutesRemaining: number;
    warmupSecondsRemaining: number | null;
    freeTrialRemainingSeconds: number;
  }> {
    const res = await api.request<any>('POST', `/v1/copilot/sessions/${sessionId}/heartbeat`, payload);
    return assertObj(res);
  },

  async endSession(sessionId: string): Promise<void> {
    await api.request('POST', `/v1/copilot/sessions/${sessionId}/end`, {}).catch(() => {});
  },

  async warmupTurn(payload: {
    candidateResponse?: string;
    targetRole?: string;
    language?: 'id' | 'en';
    turnIndex?: number;
    deviceHash?: string;
  }): Promise<{
    feedback: string;
    nextQuestion: string;
    translatedQuestionId: string;
    latencyMs: number;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/warmup/turn', payload);
    return assertObj(res);
  },

  async turnInterviewer(payload: {
    audioBase64?: string;
    mimeType?: string;
    language?: string;
    text?: string;
    mode: CopilotMode;
    answerLanguage?: 'id' | 'en';
    targetRole?: string;
  }): Promise<{
    empty?: boolean;
    originalQuestion: string;
    translatedQuestionId: string;
    bullets: string[];
    latencyMs: number;
    model?: string;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/turn/interviewer', payload);
    return assertObj(res);
  },

  async turnApplicant(payload: {
    audioBase64?: string;
    mimeType?: string;
    text?: string;
    sourceLang: string;
    targetLang: string;
    voiceId?: string;
    dubEnabled?: boolean;
  }): Promise<{
    empty?: boolean;
    sourceText: string;
    translatedText: string;
    audioBase64?: string;
    audioMimeType?: string;
    ttsProvider?: string;
    fallbackToBrowser?: boolean;
    latencyMs: number;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/turn/applicant', payload);
    return assertObj(res);
  },

  async cloneVoice(payload: {
    name: string;
    language?: string;
    sampleRef?: string;
    baseVoiceId?: string;
    timbreStyle?: 'balanced' | 'warm' | 'crisp';
  }): Promise<{
    ok: boolean;
    id: string;
    state: CopilotEntitlementStateDto;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/voices/clone', payload);
    return assertObj(res);
  },

  async deleteClonedVoice(voiceId: string): Promise<{ ok: boolean; state: CopilotEntitlementStateDto }> {
    const res = await api.request<any>('DELETE', `/v1/copilot/voices/${voiceId}`);
    return assertObj(res);
  },

  async topupCheckout(payload: {
    packId: string;
    gateway?: 'mayar';
    redirectUrl?: string;
  }): Promise<{
    ok: boolean;
    configured: boolean;
    gateway: 'mayar';
    orderId: string;
    paymentUrl?: string;
    paymentId?: string;
    amountIdr?: number;
    dewAmount?: number;
    message?: string;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/topup/checkout', payload);
    return assertObj(res);
  },

  async topupVerify(payload: { orderId: string; paymentId?: string }): Promise<{
    ok: boolean;
    status: string;
    dewGranted?: number;
    state?: CopilotEntitlementStateDto;
    message?: string;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/topup/verify', payload);
    return assertObj(res);
  },
};
