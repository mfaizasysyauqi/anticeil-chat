import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import { getServerFallbackAiTarget } from '../../data/repositories/atlas-voice.ai';
import { registerAtlasVoiceDubRoutes } from './atlas-voice.router.dub';
import { registerAtlasVoiceInterviewRoutes } from './atlas-voice.router.interview';
import { registerAtlasVoiceSttRoutes } from './atlas-voice.router.stt';
import { registerAtlasVoiceTtsRoutes } from './atlas-voice.router.tts';

export const atlasVoiceRoutes: FastifyPluginAsync = async (app) => {
  for (const dp of ['', '/api']) {
    app.get(`${dp}/v1/atlas-voice/capabilities`, async () => ({
      groqSttConfigured: Boolean(env.ai.groqApiKey()),
      openaiSttConfigured: Boolean(env.ai.openaiApiKey()),
      serverLlmConfigured: Boolean(getServerFallbackAiTarget()),
      elevenLabsConfigured: Boolean(env.ai.elevenLabsApiKey()),
    }));

    registerAtlasVoiceSttRoutes(app, dp);
    registerAtlasVoiceTtsRoutes(app, dp);
    registerAtlasVoiceDubRoutes(app, dp);
    registerAtlasVoiceInterviewRoutes(app, dp);
  }
};
