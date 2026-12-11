import { getStoredProviderKey } from '@/features/atlas-agent/services/ai-storage';
import { atlasVoiceApi, isBackendUnavailableError } from '@/features/voice/data/datasources/atlas-voice-api';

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

export async function playAudioBase64(base64: string, mimeType: string = 'audio/mpeg'): Promise<void> {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binStr = atob(clean);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  await playAudioBlob(new Blob([bytes], { type: mimeType }));
}

async function getSpeechVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return existing;

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', done);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', done);
    setTimeout(done, 350);
  });
}

function splitSpeechChunks(text: string, maxLen = 190): string[] {
  if (text.length <= maxLen) return [text];
  const sentences = text.split(/(?<=[.!?。！？])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (buf && (buf.length + 1 + s.length) > maxLen) {
      chunks.push(buf.trim());
      buf = s;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.length > 0 ? chunks : [text];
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

  if (engine === 'openai' || engine === 'elevenlabs') {
    const resolvedOpenAiKey = (openAiKey || getStoredProviderKey('openai')).trim();
    const resolvedElKey = (elevenLabsKey || getStoredElevenLabsKey()).trim();

    try {
      const serverTts = await atlasVoiceApi.synthesizeSpeech({
        text: clean,
        engine,
        apiKey: engine === 'openai' ? resolvedOpenAiKey || undefined : undefined,
        elevenLabsKey: engine === 'elevenlabs' ? resolvedElKey || undefined : undefined,
      });
      await playAudioBase64(serverTts.audioBase64, serverTts.mimeType || 'audio/mpeg');
      return;
    } catch (err) {
      if (!isBackendUnavailableError(err)) {
        throw err;
      }
    }

    // Strictly offline fallback when backend isn't running
    if (engine === 'openai') {
      if (!resolvedOpenAiKey) {
        throw new Error('API Key OpenAI belum diisi di Pengaturan AI Atlas.');
      }
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolvedOpenAiKey}`,
        },
        body: JSON.stringify({ model: 'tts-1', voice: 'nova', input: clean }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || `OpenAI TTS error (HTTP ${res.status})`);
      }
      await playAudioBlob(await res.blob());
      return;
    }

    if (!resolvedElKey) {
      throw new Error('API Key ElevenLabs belum diisi.');
    }
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${DEFAULT_ELEVENLABS_VOICE_ID}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': resolvedElKey,
        },
        body: JSON.stringify({ text: clean, model_id: 'eleven_multilingual_v2' }),
      },
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.detail?.message || `ElevenLabs TTS error (HTTP ${res.status})`);
    }
    await playAudioBlob(await res.blob());
    return;
  }

  // Default: Browser / OS Voice (waits for async voiceschanged & chunks long speech)
  if (typeof window === 'undefined' || !window.speechSynthesis) return;
  const voices = await getSpeechVoicesAsync();
  const langPrefix = bcp47Lang.split('-')[0].toLowerCase();
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === bcp47Lang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));

  for (const chunk of splitSpeechChunks(clean)) {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = bcp47Lang;
    utterance.rate = 1.02;
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    window.speechSynthesis.speak(utterance);
  }
}
