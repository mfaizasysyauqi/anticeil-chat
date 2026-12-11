import { DEFAULT_GROQ_API_KEY, getStoredProviderKey } from '@/features/atlas-agent/services/ai-storage';
import type { AiEngineConfig } from '@/features/atlas-agent/domain/entities/index';
import { atlasVoiceApi, isBackendUnavailableError } from '@/features/voice/data/datasources/atlas-voice-api';

const GROQ_TRANSCRIPTION_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.onerror = () => reject(new Error('Gagal membaca buffer audio rekaman.'));
    reader.readAsDataURL(blob);
  });
}

async function postWhisperDirect(
  endpointUrl: string,
  apiKey: string,
  model: string,
  audioBlob: Blob,
  language?: string,
): Promise<string> {
  const mime = (audioBlob.type || 'audio/webm').split(';')[0] || 'audio/webm';
  const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const formData = new FormData();
  const file = new File([audioBlob], `audio-${Date.now()}.${ext}`, { type: mime });
  formData.append('file', file);
  formData.append('model', model);
  if (language) {
    formData.append('language', language);
  }
  formData.append('response_format', 'json');

  const res = await fetch(endpointUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Whisper API error (HTTP ${res.status})`);
  }

  const data = await res.json();
  return String(data?.text || '').trim();
}

function resolveClientSttCredentials(config?: AiEngineConfig): {
  provider: 'openai' | 'groq';
  apiKey: string;
  baseUrl?: string;
} {
  if (config?.provider === 'openai' && config.apiKey?.trim()) {
    return {
      provider: 'openai',
      apiKey: config.apiKey.trim(),
      baseUrl: config.baseUrl,
    };
  }
  if (config?.provider === 'groq' && config.apiKey?.trim()) {
    return {
      provider: 'groq',
      apiKey: config.apiKey.trim(),
    };
  }
  const storedGroq = getStoredProviderKey('groq').trim();
  const groqKey = storedGroq === DEFAULT_GROQ_API_KEY ? '' : storedGroq;
  return {
    provider: 'groq',
    apiKey: groqKey,
  };
}

/**
 * Transcribes an audio Blob using Groq Whisper (`whisper-large-v3-turbo`) or OpenAI Whisper via backend proxy.
 */
export async function transcribeAudioWithGroqWhisper(
  audioBlob: Blob,
  language: string = 'id',
): Promise<string> {
  return transcribeAudioWithActiveProvider(audioBlob, language);
}

/**
 * Transcribes audio via fullstack backend `/v1/atlas-voice/transcribe` first (with server-managed keys or BYOK),
 * falling back to direct Whisper API only when running strictly offline without backend.
 */
export async function transcribeAudioWithActiveProvider(
  audioBlob: Blob,
  language: string = 'id',
  config?: AiEngineConfig,
): Promise<string> {
  const creds = resolveClientSttCredentials(config);

  try {
    const audioBase64 = await blobToBase64(audioBlob);
    const res = await atlasVoiceApi.transcribeAudio({
      audioBase64,
      mimeType: audioBlob.type || 'audio/webm',
      language,
      provider: creds.provider,
      apiKey: creds.apiKey || undefined,
      baseUrl: creds.baseUrl,
    });
    return String(res?.text || '').trim();
  } catch (err) {
    if (!isBackendUnavailableError(err)) {
      throw err;
    }
  }

  // Strictly offline direct fallback
  if (creds.provider === 'openai' && creds.apiKey) {
    const base = (creds.baseUrl || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
    const endpoint = base.endsWith('/audio/transcriptions') ? base : `${base}/audio/transcriptions`;
    return postWhisperDirect(endpoint, creds.apiKey, 'whisper-1', audioBlob, language);
  }

  const groqFallbackKey = creds.apiKey || (getStoredProviderKey('groq') || DEFAULT_GROQ_API_KEY).trim();
  if (!groqFallbackKey) {
    throw new Error('Groq / OpenAI API Key belum tersedia untuk transkripsi Whisper.');
  }
  return postWhisperDirect(GROQ_TRANSCRIPTION_URL, groqFallbackKey, 'whisper-large-v3-turbo', audioBlob, language);
}
