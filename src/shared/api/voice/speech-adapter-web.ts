import type { CopilotPlatform, SpeechEngineAdapter } from './speech-adapter-types';
import { hasWebSpeechRecognition, isTauriRuntime } from './speech-adapter-utils';

/**
 * Browser Web Speech API adapter for zero-cost local Warm-up mode & audio fallback.
 */
export class WebSpeechAdapter implements SpeechEngineAdapter {
  readonly platform: CopilotPlatform = isTauriRuntime() ? 'tauri' : 'web';
  private recognition: any = null;
  private currentAudio: HTMLAudioElement | null = null;
  private isListening = false;

  startRecognition(options: {
    lang: string;
    onTranscript: (text: string, isFinal: boolean) => void;
    onError?: (err: string) => void;
  }): boolean {
    if (!hasWebSpeechRecognition()) {
      options.onError?.('Browser Web Speech API tidak tersedia.');
      return false;
    }
    this.stopRecognition();
    const w = window as any;
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    const rec = new Rec();
    rec.lang = options.lang || 'id-ID';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (ev: any) => {
      let interim = '';
      let finalStr = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const chunk = ev.results[i][0]?.transcript || '';
        if (ev.results[i].isFinal) finalStr += chunk + ' ';
        else interim += chunk;
      }
      if (interim.trim()) options.onTranscript(interim.trim(), false);
      if (finalStr.trim()) options.onTranscript(finalStr.trim(), true);
    };

    rec.onerror = (ev: any) => {
      if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
        options.onError?.(String(ev.error));
      }
    };

    rec.onend = () => {
      if (this.isListening) {
        try {
          rec.start();
        } catch {}
      }
    };

    this.isListening = true;
    this.recognition = rec;
    try {
      rec.start();
      return true;
    } catch {
      this.isListening = false;
      return false;
    }
  }

  stopRecognition(): void {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.onend = null;
        this.recognition.stop();
      } catch {}
      this.recognition = null;
    }
  }

  speakText(text: string, lang = 'en-US'): Promise<void> {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = lang;
        utter.rate = 1.02;
        const voices = window.speechSynthesis.getVoices();
        const prefix = lang.split('-')[0].toLowerCase();
        const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
        if (match) utter.voice = match;
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }

  stopSpeaking(): void {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.src = '';
      } catch {}
      this.currentAudio = null;
    }
  }

  async playAudioBase64(base64: string, mimeType = 'audio/mpeg'): Promise<void> {
    if (!base64) return;
    this.stopSpeaking();
    const audio = new Audio(`data:${mimeType};base64,${base64}`);
    this.currentAudio = audio;
    await new Promise<void>((resolve) => {
      audio.onended = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve();
      };
      audio.onerror = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve();
      };
      audio.play().catch(() => resolve());
    });
  }
}
