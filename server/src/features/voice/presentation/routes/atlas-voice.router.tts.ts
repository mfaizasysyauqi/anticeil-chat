import type { FastifyInstance } from 'fastify';
import { requireAuthUserId } from '../../../../core/infrastructure/db';
import { synthesizeTtsAudio } from '../../data/repositories/atlas-voice.ai';
import { sendErrorReply } from './atlas-voice.router.errors';

export function registerAtlasVoiceTtsRoutes(app: FastifyInstance, dp: string): void {
  app.post(`${dp}/v1/atlas-voice/tts`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = ((req as any).body || {}) as {
      text?: string;
      engine?: string;
      apiKey?: string;
      elevenLabsKey?: string;
      voiceId?: string;
    };
    try {
      const result = await synthesizeTtsAudio({
        text: String(body.text || ''),
        engine: String(body.engine || 'openai'),
        apiKey: body.apiKey,
        elevenLabsKey: body.elevenLabsKey,
        voiceId: body.voiceId,
      });
      return reply.send(result);
    } catch (err) {
      return sendErrorReply(reply, err, 'Gagal menghasilkan audio TTS.');
    }
  });
}
