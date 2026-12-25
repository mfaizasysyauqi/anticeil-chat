import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { hasWebSpeechRecognition } from './speech-adapter-utils';

export interface LiveSpeechOptions {
  lang?: string;
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}

export interface LiveSpeechSession {
  stop: () => Promise<void>;
}

export function isNativeSpeechAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

export function isWebSpeechAvailable(): boolean {
  return hasWebSpeechRecognition();
}

export function hasLiveSpeech(): boolean {
  return isNativeSpeechAvailable() || isWebSpeechAvailable();
}

export async function startLiveSpeech(
  options: LiveSpeechOptions
): Promise<LiveSpeechSession | null> {
  if (isNativeSpeechAvailable()) return startNative(options);
  if (isWebSpeechAvailable()) return startWeb(options);
  return null;
}

async function startNative(options: LiveSpeechOptions): Promise<LiveSpeechSession | null> {
  try {
    const availability = await SpeechRecognition.available();
    if (!availability.available) return null;

    const permissions = await SpeechRecognition.requestPermissions();
    if (permissions.speechRecognition !== 'granted') {
      options.onError?.('Izin mikrofon ditolak.');
      return null;
    }

    const listener = await SpeechRecognition.addListener('partialResults', (event: any) => {
      const text = (event.matches || []).join(' ').trim();
      if (text) options.onTranscript(text, false);
    });

    await SpeechRecognition.start({
      language: options.lang || 'id-ID',
      partialResults: true,
      popup: false,
    });

    return {
      stop: async () => {
        try {
          await SpeechRecognition.stop();
        } catch {}
        await listener.remove();
      },
    };
  } catch (error) {
    options.onError?.(String(error));
    return null;
  }
}

function startWeb(options: LiveSpeechOptions): LiveSpeechSession | null {
  const scope = window as any;
  const Recognition = scope.SpeechRecognition || scope.webkitSpeechRecognition;
  if (!Recognition) return null;

  const recognition = new Recognition();
  recognition.lang = options.lang || 'id-ID';
  recognition.continuous = true;
  recognition.interimResults = true;

  recognition.onresult = (event: any) => {
    let interim = '';
    let finalText = '';

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const chunk = event.results[i][0]?.transcript || '';
      if (event.results[i].isFinal) finalText += chunk;
      else interim += chunk;
    }

    if (interim.trim()) options.onTranscript(interim.trim(), false);
    if (finalText.trim()) options.onTranscript(finalText.trim(), true);
  };

  recognition.onerror = (event: any) => {
    if (event?.error && !['no-speech', 'aborted'].includes(event.error)) {
      options.onError?.(String(event.error));
    }
  };

  recognition.onend = () => options.onEnd?.();

  try {
    recognition.start();
  } catch (error) {
    options.onError?.(String(error));
    return null;
  }

  return {
    stop: async () => {
      try {
        recognition.stop();
      } catch {}
    },
  };
}
