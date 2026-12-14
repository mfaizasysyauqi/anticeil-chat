import { api } from '@/core/network/api';
import type {
  CopilotEntitlementStateDto,
  CopilotMode,
  CopilotSessionDto,
  CopilotTargetApp,
  ParsedCvSummary,
} from '@/shared/contracts/copilot/index';

export type {
  CopilotEntitlementStateDto,
  CopilotMode,
  CopilotPlanTier,
  CopilotSessionDto,
  CopilotTargetApp,
  DewTopupPackDto,
  ParsedCvSummary,
  VoiceProfileDto,
} from '@/shared/contracts/copilot/index';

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
    sampleText: string;
    recordedAudioBase64: string;
    shareToCommunity?: boolean;
  }): Promise<{
    ok: boolean;
    id: string;
    shared?: boolean;
    rewardDew?: number;
    state: CopilotEntitlementStateDto;
  }> {
    const res = await api.request<any>('POST', '/v1/copilot/voices/clone', payload);
    return assertObj(res);
  },

  async setVoiceSharing(payload: {
    voiceId: string;
    shareToCommunity: boolean;
    consent?: boolean;
  }): Promise<{
    ok: boolean;
    shared: boolean;
    rewardDew?: number;
    state: CopilotEntitlementStateDto;
  }> {
    const res = await api.request<any>('POST', `/v1/copilot/voices/${payload.voiceId}/share`, {
      shareToCommunity: payload.shareToCommunity,
      consent: payload.consent === true,
    });
    return assertObj(res);
  },

  async deleteClonedVoice(voiceId: string): Promise<{ ok: boolean; state: CopilotEntitlementStateDto }> {
    const res = await api.request<any>('DELETE', `/v1/copilot/voices/${voiceId}`);
    return assertObj(res);
  },

  async topupCheckout(payload: {
    packId: string;
    gateway?: 'midtrans';
    redirectUrl?: string;
  }): Promise<{
    ok: boolean;
    configured: boolean;
    gateway: 'midtrans';
    orderId: string;
    snapToken?: string;
    redirectUrl?: string;
    clientKey?: string;
    isProduction?: boolean;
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
