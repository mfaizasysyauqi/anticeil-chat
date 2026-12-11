export interface CopilotSttResult {
  text: string;
  provider: 'omniroute_whisper' | 'unavailable';
  latencyMs: number;
  error?: string;
}

export interface InterviewTurnAiResult {
  originalQuestion: string;
  translatedQuestionId: string;
  bullets: string[];
  latencyMs: number;
  model: string;
  error?: string;
}

export interface ApplicantDubAiResult {
  sourceText: string;
  translatedText: string;
  audioBase64?: string;
  audioMimeType?: string;
  ttsProvider: 'kokoro_82m' | 'openai_tts' | 'browser_fallback';
  fallbackToBrowser: boolean;
  latencyMs: number;
}

export interface WarmupTurnResult {
  feedback: string;
  nextQuestion: string;
  translatedQuestionId: string;
  latencyMs: number;
  error?: string;
}
