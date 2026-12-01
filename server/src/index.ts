import Fastify from 'fastify';
import { env } from './config/env';
import { billingRoutes } from './features/billing/billing.routes';
import { voiceRoutes } from './features/voice/voice.routes';
import { connectorsRoutes } from './features/connectors/connectors.routes';

async function bootstrap() {
  const app = Fastify({ logger: true });

  app.get('/api/v1/chat-api/health', async () => ({
    ok: true,
    service: 'anticeil-chat-api',
    mayarConfigured: env.mayar.apiKey().length > 0,
    livekitConfigured: Boolean(env.livekit.url() && env.livekit.apiKey() && env.livekit.apiSecret()),
    githubConfigured: Boolean(env.github.clientId() && env.github.clientSecret()),
  }));

  await app.register(billingRoutes);
  await app.register(voiceRoutes);
  await app.register(connectorsRoutes);

  await app.listen({ port: env.port, host: '0.0.0.0' });
}

bootstrap().catch((err) => {
  console.error('[anticeil-chat-api] Failed to start:', err);
  process.exit(1);
});
