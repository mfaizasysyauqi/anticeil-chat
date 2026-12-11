import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { requireAuthUserId } from '../../../../core/infrastructure/db';
import {
  assertColonyModerationPermission,
  getModerationRuntimeContext,
} from '../../../community/data/repositories/moderation.service';
import {
  getTranslationStatusForUser,
  toggleColonyAutoTranslateChannel,
  translateChatMessages,
  TranslateEntitlementError,
  type TranslateInputItem,
  type TranslationMode,
  type TranslationScope,
} from '../../data/repositories/translation.service';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

function registerDual(
  app: FastifyInstance,
  method: HttpMethod,
  v1Path: string,
  handler: (req: any, reply: any) => Promise<any> | any
) {
  for (const fullUrl of [v1Path, `/api${v1Path}`]) {
    if (!app.hasRoute({ method: method.toUpperCase() as any, url: fullUrl })) {
      (app[method] as any)(fullUrl, handler);
    }
  }
}

export const translationRoutes: FastifyPluginAsync = async (app) => {
  registerDual(app, 'get', '/v1/chat/translate/status', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const query = (req.query || {}) as { colonyId?: string; channelId?: string };
    return getTranslationStatusForUser({
      userId,
      colonyId: query.colonyId,
      channelId: query.channelId,
    });
  });

  registerDual(app, 'post', '/v1/chat/translate', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;

    const body = (req.body || {}) as {
      targetLang?: string;
      scope?: TranslationScope;
      mode?: TranslationMode;
      colonyId?: string;
      channelId?: string;
      isE2ee?: boolean;
      messageId?: string;
      text?: string;
      items?: TranslateInputItem[];
    };

    const scope: TranslationScope =
      body.scope === 'dm' || body.scope === 'group_dm' ? body.scope : 'colony';
    const mode: TranslationMode = body.mode === 'auto' ? 'auto' : 'manual';

    const items: TranslateInputItem[] = Array.isArray(body.items) && body.items.length > 0
      ? body.items
      : body.text
        ? [{ id: String(body.messageId || 'single'), text: String(body.text) }]
        : [];

    if (items.length === 0) {
      return reply.status(400).send({
        error: 'MISSING_TEXT',
        message: 'Tidak ada teks pesan yang dikirim untuk diterjemahkan.',
      });
    }

    try {
      const result = await translateChatMessages({
        userId,
        targetLang: body.targetLang,
        scope,
        mode,
        colonyId: body.colonyId,
        channelId: body.channelId,
        isE2ee: Boolean(body.isE2ee),
        items,
      });
      return { success: true, ...result };
    } catch (err: any) {
      if (err instanceof TranslateEntitlementError) {
        return reply.status(err.statusCode).send({
          error: err.code,
          message: err.message,
          ...err.details,
        });
      }
      req.log.error({ err }, '[Translate] Failed to process chat translation');
      return reply.status(500).send({
        error: 'TRANSLATION_FAILED',
        message: 'Gagal memproses terjemahan pesan.',
      });
    }
  });

  registerDual(
    app,
    'post',
    '/v1/colony/colonies/:colonyId/channels/:channelId/auto-translate',
    async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { colonyId, channelId } = req.params as { colonyId: string; channelId: string };
      const body = (req.body || {}) as { enabled?: boolean };

      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({
          error: perm.error,
          message: perm.message || 'Hanya Owner/Admin/Moderator Colony yang dapat mengatur Auto-Translate channel.',
        });
      }

      const res = await toggleColonyAutoTranslateChannel({
        colonyId,
        channelId,
        enabled: body.enabled !== false,
      });

      if (!res.ok) {
        return reply.status(res.statusCode || 403).send({
          error: res.error,
          message:
            res.error === 'AUTO_TRANSLATE_REQUIRES_COLONY_BOOST'
              ? 'Auto-Translate channel Colony membutuhkan Colony Boost minimal Level 1 (2+ Boost).'
              : 'Slot channel Auto-Translate Colony Boost Level 1 penuh (maks. 2 channel). Upgrade ke Level 2 untuk membuka semua channel.',
          colonyBoostTier: res.colonyBoostTier,
          enabledChannels: res.enabledChannels,
          maxChannels: res.maxChannels,
        });
      }

      return { success: true, ...res };
    }
  );
};
