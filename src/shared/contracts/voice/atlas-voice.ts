export interface AtlasDubEntry {
  id: string;
  userId?: string;
  channelId?: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  speakerName?: string;
  speakerId?: string;
  ttsEngine?: string;
  audioBase64?: string;
  audioMimeType?: string;
  isRemote?: boolean;
  createdAt: string;
}

export interface AtlasDubPreferences {
  sourceLang: string;
  targetLang: string;
  autoDubEnabled: boolean;
  autoVadEnabled: boolean;
  broadcastToCall: boolean;
  listenToPeers: boolean;
  ttsEngine: 'browser' | 'openai' | 'elevenlabs';
  elevenLabsKey?: string;
}

export interface AtlasInterviewEntry {
  id: string;
  userId?: string;
  channelId?: string;
  speaker: 'Interviewer' | 'Kandidat';
  question: string;
  answer: string;
  roleTitle?: string;
  createdAt: string;
}

export interface AtlasInterviewContext {
  roleTitle: string;
  candidateBio: string;
  speechLang: 'id-ID' | 'en-US';
}

export interface AtlasVoiceCapabilities {
  groqSttConfigured: boolean;
  openaiSttConfigured: boolean;
  serverLlmConfigured: boolean;
  elevenLabsConfigured: boolean;
}

export class BackendOfflineError extends Error {
  constructor(message = 'Backend API tidak tersedia') {
    super(message);
    this.name = 'BackendOfflineError';
  }
}
