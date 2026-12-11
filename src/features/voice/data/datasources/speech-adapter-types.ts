export type CopilotPlatform = 'tauri' | 'web';

export interface TauriAudioDeviceInfo {
  id: string;
  name: string;
  direction: 'input' | 'output' | 'loopback';
  isVirtual: boolean;
  isDefault: boolean;
}

export interface CopilotWsCallbacks {
  onConnected?: (info: { userId: string; planTier: string; dewMinutesRemaining: number }) => void;
  onSessionReady?: (payload: any) => void;
  onQuotaUpdate?: (quota: {
    dewMinutesRemaining: number;
    warmupSecondsRemaining: number | null;
    freeTrialRemainingSeconds: number;
    exhausted: boolean;
    code: string | null;
  }) => void;
  onQuotaExhausted?: (code: string) => void;
  onInterviewerTranscript?: (payload: {
    turnId: string;
    original: string;
    translatedId: string;
    latencyMs: number;
  }) => void;
  onCvSuggestionBullets?: (payload: {
    turnId: string;
    bullets: string[];
    model?: string;
    latencyMs: number;
  }) => void;
  onApplicantTranscript?: (payload: {
    turnId: string;
    sourceText: string;
    translatedText: string;
    latencyMs: number;
  }) => void;
  onDubbedAudioChunk?: (payload: {
    turnId: string;
    subtitle: string;
    audioBase64: string | null;
    audioMimeType: string | null;
    ttsProvider: string;
    fallbackToBrowser: boolean;
    voiceId: string;
  }) => void;
  onConnectionStateChange?: (connected: boolean) => void;
  onError?: (message: string) => void;
}

export interface SpeechEngineAdapter {
  readonly platform: CopilotPlatform;
  speakText(text: string, lang?: string): Promise<void>;
  stopSpeaking(): void;
  playAudioBase64(base64: string, mimeType?: string): Promise<void>;
}
