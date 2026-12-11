import type { FastifyInstance } from 'fastify';
import { env } from '../../../../core/config/env';
import { requireAuthUserId } from '../../../../core/infrastructure/db';
import { GROQ_CHAT_BASE, OPENAI_CHAT_BASE, resolveSafeAiEndpointBase } from '../../data/repositories/atlas-voice.ai';
import { sendErrorReply } from './atlas-voice.router.errors';

export function registerAtlasVoiceSttRoutes(app: FastifyInstance, dp: string): void {
  app.post(`${dp}/v1/atlas-voice/transcribe`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = ((req as any).body || {}) as {
      audioBase64?: string;
      mimeType?: string;
      fileName?: string;
      language?: string;
      provider?: string;
      apiKey?: string;
      baseUrl?: string;
    };

    const rawBase64 = String(body.audioBase64 || '').trim();
    if (!rawBase64) {
      return reply.status(400).send({ error: 'AUDIO_EMPTY', message: 'Data audio tidak ditemukan.' });
    }

    const pureBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
    const audioBuffer = Buffer.from(pureBase64, 'base64');
    if (audioBuffer.length < 100) {
      return reply.status(400).send({ error: 'AUDIO_TOO_SHORT', message: 'Rekaman suara terlalu singkat.' });
    }
    if (audioBuffer.length > 25 * 1024 * 1024) {
      return reply.status(413).send({ error: 'AUDIO_TOO_LARGE', message: 'Ukuran audio melebihi batas 25MB.' });
    }

    const provider = String(body.provider || '').trim().toLowerCase();
    const clientKey = String(body.apiKey || '').trim();

    let endpoint = `${GROQ_CHAT_BASE}/audio/transcriptions`;
    let sttKey = '';
    let sttModel = 'whisper-large-v3-turbo';

    if (provider === 'openai' && (clientKey || env.ai.openaiApiKey())) {
      const safeBase = await resolveSafeAiEndpointBase(body.baseUrl, OPENAI_CHAT_BASE, !clientKey);
      endpoint = safeBase.endsWith('/audio/transcriptions') ? safeBase : `${safeBase}/audio/transcriptions`;
      sttKey = clientKey || env.ai.openaiApiKey();
      sttModel = 'whisper-1';
    } else if (provider === 'groq' && (clientKey || env.ai.groqApiKey())) {
      const safeBase = await resolveSafeAiEndpointBase(body.baseUrl, GROQ_CHAT_BASE, !clientKey);
      endpoint = safeBase.endsWith('/audio/transcriptions') ? safeBase : `${safeBase}/audio/transcriptions`;
      sttKey = clientKey || env.ai.groqApiKey();
      sttModel = 'whisper-large-v3-turbo';
    } else if (env.ai.groqApiKey()) {
      sttKey = env.ai.groqApiKey();
      sttModel = 'whisper-large-v3-turbo';
    } else if (env.ai.openaiApiKey()) {
      endpoint = `${OPENAI_CHAT_BASE}/audio/transcriptions`;
      sttKey = env.ai.openaiApiKey();
      sttModel = 'whisper-1';
    }

    if (!sttKey) {
      return reply.status(400).send({
        error: 'STT_KEY_MISSING',
        message: 'API Key Groq atau OpenAI belum tersedia untuk transkripsi suara Whisper.',
      });
    }

    try {
      const mime = String(body.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
      const ext = mime.includes('mp4') || mime.includes('m4a')
        ? 'm4a'
        : mime.includes('ogg')
          ? 'ogg'
          : mime.includes('wav')
            ? 'wav'
            : mime.includes('mpeg')
              ? 'mp3'
              : 'webm';
      const formData = new FormData();
      formData.append('file', new Blob([audioBuffer], { type: mime }), body.fileName || `audio-${Date.now()}.${ext}`);
      formData.append('model', sttModel);
      if (body.language && /^[a-z]{2}$/i.test(body.language.trim())) {
        formData.append('language', body.language.trim().toLowerCase());
      }
      formData.append('response_format', 'json');

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${sttKey}` },
        body: formData,
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        return reply.status(res.status >= 400 && res.status < 500 ? res.status : 502).send({
          error: 'WHISPER_UPSTREAM_ERROR',
          message: data?.error?.message || `Whisper API error (HTTP ${res.status})`,
        });
      }
      return reply.send({ text: String(data?.text || '').trim(), model: sttModel });
    } catch (err: any) {
      return sendErrorReply(reply, err, 'Gagal memproses transkripsi audio.');
    }
  });
}
