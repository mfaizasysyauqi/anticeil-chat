export type CopilotPlatform = 'tauri' | 'web';

export interface SpeechEngineAdapter {
  readonly platform: CopilotPlatform;
  speakText(text: string, lang?: string): Promise<void>;
  stopSpeaking(): void;
  playAudioBase64(base64: string, mimeType?: string): Promise<void>;
}
