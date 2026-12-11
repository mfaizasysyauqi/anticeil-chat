import type {
  AtlasDubEntry,
  AtlasDubPreferences,
  AtlasInterviewContext,
  AtlasInterviewEntry,
  AtlasVoiceCapabilities,
  SpeechEngineAdapter,
} from '../entities';

export interface VoiceRepository {
  getCapabilities: () => Promise<AtlasVoiceCapabilities | null>;
  transcribeAudio: (payload: {
    audioBase64: string;
    mimeType?: string;
    fileName?: string;
    language?: string;
    provider?: string;
    apiKey?: string;
    baseUrl?: string;
  }) => Promise<{ text: string; model?: string }>;
  synthesizeSpeech: (payload: {
    text: string;
    engine: 'openai' | 'elevenlabs';
    apiKey?: string;
    elevenLabsKey?: string;
    voiceId?: string;
  }) => Promise<{ audioBase64: string; mimeType: string }>;
  getDubState: (channelId?: string) => Promise<{
    preferences: AtlasDubPreferences;
    history: AtlasDubEntry[];
  }>;
  saveDubPreferences: (prefs: Partial<AtlasDubPreferences>) => Promise<AtlasDubPreferences>;
  translateAndDub: (payload: {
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
  }) => Promise<{
    entry: AtlasDubEntry;
    bcp47Target?: string;
    audioBase64?: string;
    audioMimeType?: string;
    ttsWarning?: string;
  }>;
  deleteDubEntry: (id: string) => Promise<void>;
  clearDubHistory: (channelId?: string) => Promise<void>;
  getInterviewState: (channelId?: string) => Promise<{
    context: AtlasInterviewContext;
    qaList: AtlasInterviewEntry[];
  }>;
  saveInterviewContext: (ctx: Partial<AtlasInterviewContext>) => Promise<AtlasInterviewContext>;
  generateInterviewAnswer: (payload: {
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
  }) => Promise<{ entry: AtlasInterviewEntry }>;
  deleteInterviewEntry: (id: string) => Promise<void>;
  clearInterviewHistory: (channelId?: string) => Promise<void>;
  createSpeechEngineAdapter: () => SpeechEngineAdapter;
}
