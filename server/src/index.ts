import Fastify from 'fastify';
import { env } from './core/config/env';
import { attachSocketServer } from './core/infrastructure/socket';
import { verifyAndHydrateRequestPrincipal } from './core/infrastructure/db';
import { ensureCoreAuthTables } from './features/auth/auth.service';
import { authRoutes } from './features/auth/auth.routes';
import { billingRoutes } from './features/billing/billing.routes';
import { communityRoutes } from './features/community/community.routes';
import { communityExtrasRoutes } from './features/community/community-extras.routes';
import { familyRoutes } from './features/family/family.routes';
import { connectorsRoutes } from './features/connectors/connectors.routes';
import { uploadRoutes } from './features/media/upload.routes';
import { startMediaRetentionScheduler } from './features/media/retention.service';
import { usersRoutes } from './features/users/users.routes';
import { badgesRoutes } from './features/badges/badges.routes';
import { overlayRoutes } from './features/overlay/overlay.routes';
import { voiceRoutes } from './features/voice/voice.routes';
import { attachCopilotWebSocketServer, copilotRoutes } from './features/copilot/copilot.routes';
import { translationRoutes } from './features/chat/translation.routes';

export async function buildApp() {
  const app = Fastify({
    logger: true,
    bodyLimit: 150 * 1024 * 1024,
  });

  // Tolerate empty bodies with Content-Type: application/json (common on POST/DELETE actions)
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_req, body, done) => {
    const raw = typeof body === 'string' ? body.trim() : '';
    if (!raw) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(raw));
    } catch (err) {
      done(err as Error, undefined);
    }
  });

  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    reply.header('Vary', 'Origin');
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (origin && env.isAllowedOrigin(origin)) {
      reply.header('Access-Control-Allow-Origin', origin);
      reply.header('Access-Control-Allow-Credentials', 'true');
      reply.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      reply.header(
        'Access-Control-Allow-Headers',
        'Authorization,Content-Type,X-Platform-Id,X-Mayar-Token,X-Callback-Token,X-Signature'
      );
    }
    if (req.method === 'OPTIONS') {
      return reply.status(204).send();
    }
    await verifyAndHydrateRequestPrincipal(req);
  });

  try {
    await ensureCoreAuthTables();
  } catch {}

  attachSocketServer(app);
  attachCopilotWebSocketServer(app);

  const healthHandler = async () => ({
    ok: true,
    mode: 'standalone',
    service: 'anticeil-chat-api',
    mayarConfigured: env.mayar.apiKey().length > 0,
    livekitConfigured: Boolean(env.livekit.url() && env.livekit.apiKey() && env.livekit.apiSecret()),
    githubConfigured: Boolean(env.github.clientId() && env.github.clientSecret()),
  });

  app.get('/api/v1/chat-api/health', healthHandler);
  app.get('/v1/chat-api/health', healthHandler);

  // Authoritative standalone feature modules first
  await app.register(billingRoutes);
  await app.register(voiceRoutes);
  await app.register(copilotRoutes);
  await app.register(connectorsRoutes);
  await app.register(authRoutes);
  await app.register(usersRoutes);
  await app.register(badgesRoutes);
  await app.register(overlayRoutes);
  await app.register(uploadRoutes);
  await app.register(translationRoutes);

  // Complete Colony, Community, Call Engine, Shop, Quests, Atlas Agent & User Profile/Settings routes
  await app.register(familyRoutes);
  await app.register(communityExtrasRoutes);
  await app.register(communityRoutes);

  startMediaRetentionScheduler(app);

  return app;
}

if (require.main === module) {
  buildApp()
    .then((app) => app.listen({ port: env.port, host: '0.0.0.0' }))
    .catch((err) => {
      console.error('[anticeil-chat-api] Failed to start:', err);
      process.exit(1);
    });
}
