import { DEFAULT_GROQ_API_KEY, getStoredProviderKey } from '@/features/atlas-agent/services/ai-storage';
import type { AiEngineConfig } from '@/features/atlas-agent/types';

const GROQ_TRANSCRIPTION_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const OPENAI_TRANSCRIPTION_URL = 'https://api.openai.com/v1/audio/transcriptions';

async function postWhisperTranscription(
  endpointUrl: string,
  apiKey: string,
  model: string,
  audioBlob: Blob,
  language?: string,
): Promise<string> {
  const formData = new FormData();
  const file = new File([audioBlob], `audio-${Date.now()}.webm`, {
    type: audioBlob.type || 'audio/webm',
  });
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

/**
 * Transcribes an audio Blob using Groq Whisper (`whisper-large-v3-turbo`).
 */
export async function transcribeAudioWithGroqWhisper(
  audioBlob: Blob,
  language: string = 'id',
): Promise<string> {
  const groqKey = (getStoredProviderKey('groq') || DEFAULT_GROQ_API_KEY).trim();
  if (!groqKey) {
    throw new Error('Groq API Key tidak tersedia untuk transkripsi Whisper.');
  }
  return postWhisperTranscription(GROQ_TRANSCRIPTION_URL, groqKey, 'whisper-large-v3-turbo', audioBlob, language);
}

/**
 * Transcribes audio using the active AI provider when it supports Whisper STT (OpenAI / Groq),
 * falling back to Groq Whisper for text-only providers (e.g., Claude, Gemini, DeepSeek).
 */
export async function transcribeAudioWithActiveProvider(
  audioBlob: Blob,
  language: string = 'id',
  config?: AiEngineConfig,
): Promise<string> {
  if (config?.provider === 'openai' && config.apiKey?.trim()) {
    const base = (config.baseUrl || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
    const endpoint = base.endsWith('/audio/transcriptions') ? base : `${base}/audio/transcriptions`;
    return postWhisperTranscription(endpoint, config.apiKey.trim(), 'whisper-1', audioBlob, language);
  }

  if (config?.provider === 'groq' && config.apiKey?.trim()) {
    return postWhisperTranscription(
      GROQ_TRANSCRIPTION_URL,
      config.apiKey.trim(),
      'whisper-large-v3-turbo',
      audioBlob,
      language,
    );
  }

  return transcribeAudioWithGroqWhisper(audioBlob, language);
}
