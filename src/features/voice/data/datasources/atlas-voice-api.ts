import { api } from '@/core/network/api';
import { DEFAULT_GROQ_API_KEY } from '@/features/atlas-agent/services/ai-storage';
import {
  BackendOfflineError,
  type AtlasDubEntry,
  type AtlasDubPreferences,
  type AtlasInterviewContext,
  type AtlasInterviewEntry,
  type AtlasVoiceCapabilities,
} from '@/shared/contracts/voice/atlas-voice';

export type {
  AtlasDubEntry,
  AtlasDubPreferences,
  AtlasInterviewContext,
  AtlasInterviewEntry,
  AtlasVoiceCapabilities,
} from '@/shared/contracts/voice/atlas-voice';
export { BackendOfflineError } from '@/shared/contracts/voice/atlas-voice';
export { isBackendUnavailableError } from '@/shared/contracts/voice/is-backend-unavailable-error';

function assertObjectResponse<T extends Record<string, any>>(res: unknown): T {
  // Vite dev proxy returns `[]` on ECONNREFUSED when backend is offline
  if (!res || Array.isArray(res) || typeof res !== 'object') {
    throw new BackendOfflineError();
  }
  return res as T;
}

export const atlasVoiceApi = {
  async getCapabilities(): Promise<AtlasVoiceCapabilities | null> {
    try {
      const res = await api.request<AtlasVoiceCapabilities>('GET', '/v1/atlas-voice/capabilities');
      return assertObjectResponse<AtlasVoiceCapabilities>(res);
    } catch {
      return null;
    }
  },

  async transcribeAudio(payload: {
    audioBase64: string;
    mimeType?: string;
    fileName?: string;
    language?: string;
    provider?: string;
    apiKey?: string;
    baseUrl?: string;
  }): Promise<{ text: string; model?: string }> {
    const res = await api.request<{ text: string; model?: string }>('POST', '/v1/atlas-voice/transcribe', payload);
    return assertObjectResponse<{ text: string; model?: string }>(res);
  },

  async synthesizeSpeech(payload: {
    text: string;
    engine: 'openai' | 'elevenlabs';
    apiKey?: string;
    elevenLabsKey?: string;
    voiceId?: string;
  }): Promise<{ audioBase64: string; mimeType: string }> {
    const res = await api.request<{ audioBase64: string; mimeType: string }>('POST', '/v1/atlas-voice/tts', payload);
    const valid = assertObjectResponse<{ audioBase64: string; mimeType: string }>(res);
    if (!valid.audioBase64) {
      throw new Error('Server TTS tidak mengembalikan data audio.');
    }
    return valid;
  },

  async getDubState(channelId?: string): Promise<{
    preferences: AtlasDubPreferences;
    history: AtlasDubEntry[];
  }> {
    const res = await api.request<{ preferences: AtlasDubPreferences; history: AtlasDubEntry[] }>(
      'GET',
      '/v1/atlas-voice/dub/state',
      undefined,
      channelId ? { params: { channelId } } : undefined,
    );
    const valid = assertObjectResponse<{ preferences: AtlasDubPreferences; history: AtlasDubEntry[] }>(res);
    if (!valid.preferences || !Array.isArray(valid.history)) {
      throw new BackendOfflineError();
    }
    return valid;
  },

  async saveDubPreferences(prefs: Partial<AtlasDubPreferences>): Promise<AtlasDubPreferences> {
    const res = await api.request<AtlasDubPreferences>('PUT', '/v1/atlas-voice/dub/preferences', prefs);
    return assertObjectResponse<AtlasDubPreferences>(res);
  },

  async translateAndDub(payload: {
    text: string;
    sourceLang: string;
    targetLang: string;
    channelId?: string;
    speakerName?: string;
    ttsEngine?: 'browser' | 'openai' | 'elevenlabs';
    generateAudio?: boolean;
    provider?: string;
    model?: string;
    apiKey?: string;
    baseUrl?: string;
    elevenLabsKey?: string;
  }): Promise<{
    entry: AtlasDubEntry;
    bcp47Target?: string;
    audioBase64?: string;
    audioMimeType?: string;
    ttsWarning?: string;
  }> {
    const cleanKey = String(payload.apiKey || '').trim();
    const res = await api.request<any>('POST', '/v1/atlas-voice/dub/translate', {
      ...payload,
      isCustomKey: Boolean(cleanKey && cleanKey !== DEFAULT_GROQ_API_KEY),
    });
    const valid = assertObjectResponse<any>(res);
    if (!valid.entry || !valid.entry.translatedText) {
      throw new BackendOfflineError();
    }
    return valid;
  },

  async deleteDubEntry(id: string): Promise<void> {
    await api.request('DELETE', `/v1/atlas-voice/dub/entries/${encodeURIComponent(id)}`);
  },

  async clearDubHistory(channelId?: string): Promise<void> {
    await api.request(
      'DELETE',
      '/v1/atlas-voice/dub/entries',
      undefined,
      channelId ? { params: { channelId } } : undefined,
    );
  },

  async getInterviewState(channelId?: string): Promise<{
    context: AtlasInterviewContext;
    qaList: AtlasInterviewEntry[];
  }> {
    const res = await api.request<{ context: AtlasInterviewContext; qaList: AtlasInterviewEntry[] }>(
      'GET',
      '/v1/atlas-voice/interview/state',
      undefined,
      channelId ? { params: { channelId } } : undefined,
    );
    const valid = assertObjectResponse<{ context: AtlasInterviewContext; qaList: AtlasInterviewEntry[] }>(res);
    if (!valid.context || !Array.isArray(valid.qaList)) {
      throw new BackendOfflineError();
    }
    return valid;
  },

  async saveInterviewContext(ctx: Partial<AtlasInterviewContext>): Promise<AtlasInterviewContext> {
    const res = await api.request<AtlasInterviewContext>('PUT', '/v1/atlas-voice/interview/context', ctx);
    return assertObjectResponse<AtlasInterviewContext>(res);
  },

  async generateInterviewAnswer(payload: {
    question: string;
    speaker: 'Interviewer' | 'Kandidat';
    roleTitle?: string;
    candidateBio?: string;
    speechLang?: 'id-ID' | 'en-US';
    channelId?: string;
    recentHistory?: Array<{ question: string; answer: string; speaker?: string }>;
    provider?: string;
    model?: string;
    apiKey?: string;
    baseUrl?: string;
  }): Promise<{ entry: AtlasInterviewEntry }> {
    const cleanKey = String(payload.apiKey || '').trim();
    const res = await api.request<any>('POST', '/v1/atlas-voice/interview/answer', {
      ...payload,
      isCustomKey: Boolean(cleanKey && cleanKey !== DEFAULT_GROQ_API_KEY),
    });
    const valid = assertObjectResponse<any>(res);
    if (!valid.entry || !valid.entry.answer) {
      throw new BackendOfflineError();
    }
    return valid;
  },

  async deleteInterviewEntry(id: string): Promise<void> {
    await api.request('DELETE', `/v1/atlas-voice/interview/entries/${encodeURIComponent(id)}`);
  },

  async clearInterviewHistory(channelId?: string): Promise<void> {
    await api.request(
      'DELETE',
      '/v1/atlas-voice/interview/entries',
      undefined,
      channelId ? { params: { channelId } } : undefined,
    );
  },
};
