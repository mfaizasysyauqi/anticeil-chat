import { getStoredProviderKey } from '@/features/atlas-agent/services/ai-storage';

export type TtsEngine = 'browser' | 'openai' | 'elevenlabs';

const ELEVENLABS_KEY_STORAGE = 'anticeil_elevenlabs_api_key_v1';
const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM'; // Rachel (multilingual v2)

let activeAudioElement: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;

export function getStoredElevenLabsKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(ELEVENLABS_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveStoredElevenLabsKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ELEVENLABS_KEY_STORAGE, key.trim());
  } catch {}
}

export function stopTtsPlayback(): void {
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel();
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.src = '';
    } catch {}
    activeAudioElement = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
}

async function playAudioBlob(blob: Blob): Promise<void> {
  stopTtsPlayback();
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  activeAudioElement = audio;
  activeAudioUrl = url;
  audio.onended = () => {
    if (activeAudioUrl === url) {
      URL.revokeObjectURL(url);
      activeAudioUrl = null;
      activeAudioElement = null;
    }
  };
  await audio.play();
}

export async function speakWithTtsEngine({
  text,
  bcp47Lang,
  engine,
  elevenLabsKey,
  openAiKey,
}: {
  text: string;
  bcp47Lang: string;
  engine: TtsEngine;
  elevenLabsKey?: string;
  openAiKey?: string;
}): Promise<void> {
  const clean = text.trim();
  if (!clean) return;

  stopTtsPlayback();

  if (engine === 'openai') {
    const key = (openAiKey || getStoredProviderKey('openai')).trim();
    if (!key) {
      throw new Error('API Key OpenAI belum diisi di Pengaturan AI Atlas.');
    }
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'tts-1',
        voice: 'nova',
        input: clean,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || `OpenAI TTS error (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    await playAudioBlob(blob);
    return;
  }

  if (engine === 'elevenlabs') {
    const key = (elevenLabsKey || getStoredElevenLabsKey()).trim();
    if (!key) {
      throw new Error('API Key ElevenLabs belum diisi.');
    }
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${DEFAULT_ELEVENLABS_VOICE_ID}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': key,
        },
        body: JSON.stringify({
          text: clean,
          model_id: 'eleven_multilingual_v2',
        }),
      },
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail?.message || `ElevenLabs TTS error (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    await playAudioBlob(blob);
    return;
  }

  // Default: Browser / OS Voice (Microsoft / Google)
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.lang = bcp47Lang;
  utterance.rate = 1.02;
  const voices = window.speechSynthesis.getVoices();
  const langPrefix = bcp47Lang.split('-')[0].toLowerCase();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === bcp47Lang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }
  window.speechSynthesis.speak(utterance);
}
