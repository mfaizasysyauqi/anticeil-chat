import { env } from '../../../../core/config/env';
import { DEFAULT_ELEVENLABS_VOICE_ID, HttpUpstreamError } from './atlas-voice.types';
import { OPENAI_CHAT_BASE } from './atlas-voice.ai.providers';

export async function synthesizeTtsAudio({
  text,
  engine,
  apiKey,
  elevenLabsKey,
  voiceId,
}: {
  text: string;
  engine: string;
  apiKey?: string;
  elevenLabsKey?: string;
  voiceId?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const clean = text.trim();
  if (!clean) {
    throw new HttpUpstreamError(400, 'TTS_EMPTY_TEXT', 'Teks dubbing kosong.');
  }

  if (engine === 'openai') {
    const key = String(apiKey || env.ai.openaiApiKey()).trim();
    if (!key) {
      throw new HttpUpstreamError(400, 'OPENAI_KEY_MISSING', 'API Key OpenAI belum dikonfigurasi untuk OpenAI TTS.');
    }
    const res = await fetch(`${OPENAI_CHAT_BASE}/audio/speech`, {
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
      const err: any = await res.json().catch(() => ({}));
      throw new HttpUpstreamError(
        res.status >= 400 && res.status < 500 ? res.status : 502,
        'OPENAI_TTS_ERROR',
        err?.error?.message || `OpenAI TTS error (HTTP ${res.status})`
      );
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { audioBase64: buf.toString('base64'), mimeType: 'audio/mpeg' };
  }

  if (engine === 'elevenlabs') {
    const key = String(elevenLabsKey || env.ai.elevenLabsApiKey()).trim();
    if (!key) {
      throw new HttpUpstreamError(400, 'ELEVENLABS_KEY_MISSING', 'API Key ElevenLabs belum diisi.');
    }
    const targetVoice = (voiceId || DEFAULT_ELEVENLABS_VOICE_ID).trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(targetVoice)) {
      throw new HttpUpstreamError(400, 'INVALID_VOICE_ID', 'ID suara ElevenLabs tidak valid.');
    }
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(targetVoice)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': key,
      },
      body: JSON.stringify({
        text: clean,
        model_id: 'eleven_multilingual_v2',
      }),
    });
    if (!res.ok) {
      const err: any = await res.json().catch(() => ({}));
      throw new HttpUpstreamError(
        res.status >= 400 && res.status < 500 ? res.status : 502,
        'ELEVENLABS_TTS_ERROR',
        err?.detail?.message || `ElevenLabs TTS error (HTTP ${res.status})`
      );
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { audioBase64: buf.toString('base64'), mimeType: 'audio/mpeg' };
  }

  throw new HttpUpstreamError(400, 'UNSUPPORTED_TTS_ENGINE', 'Engine TTS server hanya mendukung openai atau elevenlabs.');
}
