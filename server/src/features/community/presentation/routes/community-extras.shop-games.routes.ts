import type { FastifyInstance } from 'fastify';
import {
  dbQuery,
  getReqUserId,
  isOfficialPlatformAdmin,
  kvGet,
  kvSet,
  requireAuthUserId,
} from '../../../../core/infrastructure/db';
import { recordBadgeTelemetry } from '../../../badges/data/repositories/badges.service';
import { getUserPrivacyAndActivitySettings } from '../../../users/data/repositories/permissions.service';
import { registerDual } from '../../data/repositories/community-extras.shared';

export function registerShopActivityRoutes(app: FastifyInstance) {
  registerDual(app, 'put', '/v1/community/shop/items/:itemId', async (req, reply) => {
    const callerId = requireAuthUserId(req, reply);
    if (!callerId) return;
    if (!(await isOfficialPlatformAdmin(callerId))) {
      return reply.status(403).send({ error: 'FORBIDDEN', message: 'Hanya administrator resmi Anticeil yang dapat mengubah katalog shop.' });
    }
    const { itemId } = req.params as { itemId: string };
    const body = (req.body as any) || {};
    const list = await kvGet<any[]>('community_shop_items', []);
    const items = Array.isArray(list) ? list : [];
    const idx = items.findIndex((i) => i.id === itemId);
    const existing = idx !== -1 ? items[idx] : {};
    if (idx === -1 && !body.name) {
      return { success: false, message: 'Item tidak ditemukan di Shop.' };
    }
    const allowDew =
      body.allowDew !== undefined ? Boolean(body.allowDew) : existing.allowDew !== false;
    const priceDew = allowDew
      ? Number(body.priceDew ?? body.priceOrbs ?? existing.priceDew ?? 160)
      : 0;
    const priceIdr = allowDew
      ? 0
      : Number(body.priceIdr ?? existing.priceIdr ?? 45000);
    const staticSrc =
      body.staticFrameSrc !== undefined
        ? body.staticFrameSrc || undefined
        : body.staticImageUrl !== undefined
          ? body.staticImageUrl || undefined
          : existing.staticFrameSrc || existing.staticImageUrl;
    const primaryAsset =
      body.animatedUrl ||
      body.gifUrl ||
      body.previewIcon ||
      body.bannerUrl ||
      existing.animatedUrl ||
      existing.gifUrl ||
      existing.previewIcon ||
      existing.bannerUrl ||
      '';
    const paidOnly = allowDew
      ? Boolean(body.paidOnly !== undefined ? body.paidOnly : existing.paidOnly)
      : false;
    const updatedItem = {
      ...existing,
      ...body,
      id: itemId,
      allowDew,
      paidOnly,
      priceIdr,
      priceDew,
      priceOrbs: priceDew,
      animatedUrl: primaryAsset || existing.animatedUrl,
      gifUrl: body.gifUrl ?? primaryAsset ?? existing.gifUrl,
      webpUrl: body.webpUrl !== undefined ? body.webpUrl || undefined : existing.webpUrl,
      staticFrameSrc: staticSrc,
      staticImageUrl: staticSrc,
      videoUrl: body.videoUrl !== undefined ? body.videoUrl || undefined : existing.videoUrl,
    };
    if (idx !== -1) {
      items[idx] = updatedItem;
    } else {
      items.unshift(updatedItem);
    }
    await kvSet('community_shop_items', items);
    return { success: true, message: 'Item berhasil diperbarui!', item: updatedItem };
  });

  registerDual(app, 'get', '/v1/community/games', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const key = `community_games_${userId}`;
    const list = await kvGet<any[]>(key, []);
    return Array.isArray(list) ? list : [];
  });

  registerDual(app, 'post', '/v1/community/games', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const key = `community_games_${userId}`;
    const list = await kvGet<any[]>(key, []);
    const body = (req.body as any) || {};
    const newGame = { ...body, id: body.id || `game_${Date.now()}` };
    await kvSet(key, [newGame, ...(Array.isArray(list) ? list : [])]);
    if (newGame.name) {
      void recordBadgeTelemetry(userId, { kind: 'game', deltaSeconds: 0, gameName: String(newGame.name) }).catch(() => {});
    }
    return newGame;
  });

  registerDual(app, 'put', '/v1/community/games/:id', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const key = `community_games_${userId}`;
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).map((g) => (g.id === id ? { ...g, ...((req.body as any) || {}) } : g))
    );
    return { success: true };
  });

  registerDual(app, 'delete', '/v1/community/games/:id', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const key = `community_games_${userId}`;
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((g) => g.id !== id)
    );
    return { success: true };
  });

  registerDual(app, 'get', '/v1/community/activity', async (req) => {
    const authUserId = getReqUserId(req);
    const requestedId = String((req.query as any)?.userId || authUserId || '').trim();
    if (!requestedId || requestedId === 'default-user' || requestedId === 'me') return null;
    if (requestedId !== authUserId) {
      const { privacy, activityPrivacy } = await getUserPrivacyAndActivitySettings(requestedId);
      if (!activityPrivacy.shareMyActivity || !privacy.showProfileActivity) {
        return null;
      }
      const colId = String((req.query as any)?.colonyId || '').trim();
      if (colId && activityPrivacy.colonyPrivacyMap?.[colId] === false) {
        return null;
      }
    }
    return kvGet(`community_user_activity_${requestedId}`, null);
  });

  registerDual(app, 'put', '/v1/community/activity', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body as any) || null;
    const { privacy, activityPrivacy } = await getUserPrivacyAndActivitySettings(userId);
    if (activityPrivacy.shareMyActivity === false) {
      await kvSet(`community_user_activity_${userId}`, null);
      return {
        success: true,
        hiddenByPrivacy: true,
        activity: null,
      };
    }
    const activity =
      body && body.title
        ? {
            appId: body.appId || null,
            title: String(body.title),
            subtitle: String(body.subtitle || ''),
            icon: String(body.icon || '🚀'),
            type: String(body.type || 'app'),
            startedAt: new Date().toISOString(),
          }
        : null;
    await kvSet(`community_user_activity_${userId}`, activity);
    if (activity?.title && privacy.useDataForImprovement !== false) {
      void recordBadgeTelemetry(userId, {
        kind: 'game',
        deltaSeconds: 0,
        gameName: activity.title,
        appId: activity.appId || undefined,
      }).catch(() => {});
    }
    return { success: true, activity };
  });

  registerDual(app, 'delete', '/v1/community/message-requests/:id', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    const list = await kvGet<any[]>(`community_message_requests_${userId}`, []);
    await kvSet(
      `community_message_requests_${userId}`,
      (Array.isArray(list) ? list : []).filter((r) => r.id !== id)
    );
    return { success: true, id };
  });

  const deleteNotificationHandler = async (req: any, reply: any) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = req.params as { id: string };
    try {
      await dbQuery('DELETE FROM anticeil_notifications WHERE id = $1 AND user_id = $2', [id, userId]);
    } catch {}
    const key = `community_notifications_${userId}`;
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((n) => n.id !== id)
    );
    try {
      (app as any).io?.to(userId)?.emit('COMMUNITY_NOTIFICATION_DELETED', { id, userId });
    } catch {}
    return { success: true, id };
  };
  registerDual(app, 'delete', '/v1/community/notifications/:id', deleteNotificationHandler);
  registerDual(app, 'delete', '/v1/notifications/:id', deleteNotificationHandler);

  const clearAllNotificationsHandler = async (req: any, reply: any) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    try {
      await dbQuery('DELETE FROM anticeil_notifications WHERE user_id = $1', [userId]);
    } catch {}
    await kvSet(`community_notifications_${userId}`, []);
    try {
      (app as any).io?.to(userId)?.emit('COMMUNITY_NOTIFICATION_DELETED', { all: true, userId });
    } catch {}
    return { success: true };
  };
  registerDual(app, 'delete', '/v1/community/notifications', clearAllNotificationsHandler);
  registerDual(app, 'delete', '/v1/notifications', clearAllNotificationsHandler);
}
