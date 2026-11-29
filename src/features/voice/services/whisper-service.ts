import { DEFAULT_GROQ_API_KEY, getStoredProviderKey } from '@/features/atlas-agent/services/ai-storage';

const GROQ_TRANSCRIPTION_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';

/**
 * Transcribes an audio Blob using Groq Whisper (`whisper-large-v3-turbo`).
 */
export async function transcribeAudioWithGroqWhisper(
  audioBlob: Blob,
  language: 'id' | 'en' = 'id',
): Promise<string> {
  const groqKey = (getStoredProviderKey('groq') || DEFAULT_GROQ_API_KEY).trim();
  if (!groqKey) {
    throw new Error('Groq API Key tidak tersedia untuk transkripsi Whisper.');
  }

  const formData = new FormData();
  const file = new File([audioBlob], `audio-${Date.now()}.webm`, {
    type: audioBlob.type || 'audio/webm',
  });
  formData.append('file', file);
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('language', language);
  formData.append('response_format', 'json');

  const res = await fetch(GROQ_TRANSCRIPTION_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqKey}`,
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
