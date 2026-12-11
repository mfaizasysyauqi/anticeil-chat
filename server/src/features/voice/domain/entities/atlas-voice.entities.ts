export interface AtlasDubEntry {
  id: string;
  userId: string;
  channelId: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  speakerName?: string;
  ttsEngine?: string;
  createdAt: string;
}

export interface AtlasInterviewEntry {
  id: string;
  userId: string;
  channelId: string;
  speaker: 'Interviewer' | 'Kandidat';
  question: string;
  answer: string;
  roleTitle?: string;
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

export interface AtlasInterviewContext {
  roleTitle: string;
  candidateBio: string;
  speechLang: 'id-ID' | 'en-US';
}

export const DEFAULT_DUB_PREFS: AtlasDubPreferences = {
  sourceLang: 'id',
  targetLang: 'en',
  autoDubEnabled: true,
  autoVadEnabled: false,
  broadcastToCall: true,
  listenToPeers: true,
  ttsEngine: 'browser',
  elevenLabsKey: '',
};

export const DEFAULT_INTERVIEW_CONTEXT: AtlasInterviewContext = {
  roleTitle: '',
  candidateBio: '',
  speechLang: 'id-ID',
};
