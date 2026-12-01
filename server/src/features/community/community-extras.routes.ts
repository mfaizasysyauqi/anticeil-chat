import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { dbQuery, getReqUserId, kvGet, kvSet } from '../../infrastructure/db';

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

export const communityExtrasRoutes: FastifyPluginAsync = async (app) => {
  // ── 1. Billing Extras (Payment Methods, Transactions, Gifts, Boosts) ──
  registerDual(app, 'post', '/v1/billing/payment-methods', async (req) => {
    const userId = getReqUserId(req);
    const key = userId !== 'default-user' ? `billing_payment_methods_${userId}` : 'billing_payment_methods';
    const list = await kvGet<any[]>(key, []);
    const clean = Array.isArray(list) ? list.filter((p) => p && p.id !== 'pm-qris') : [];
    const newPm = { ...((req.body as any) || {}), id: `pm_${Date.now()}` };
    await kvSet(key, [newPm, ...clean]);
    return newPm;
  });

  registerDual(app, 'delete', '/v1/billing/payment-methods/:id', async (req) => {
    const { id } = req.params as { id: string };
    const userId = getReqUserId(req);
    const key = userId !== 'default-user' ? `billing_payment_methods_${userId}` : 'billing_payment_methods';
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((p) => p?.id !== id)
    );
    return { success: true, id };
  });

  registerDual(app, 'post', '/v1/billing/transactions', async (req) => {
    const userId = getReqUserId(req);
    const body = (req.body as any) || {};
    const txId = body.id || `trx_${Date.now()}`;
    const amount = Number(body.amount || 0);
    const description = String(body.description || 'Transaksi Anticeil');
    try {
      await dbQuery(
        `INSERT INTO anticeil_billing_transactions (id, user_id, plan_id, description, amount, currency, status, payment_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO NOTHING`,
        [
          txId,
          userId,
          body.planId || 'custom',
          description,
          amount,
          body.currency || 'IDR',
          body.status || 'settlement',
          body.paymentMethod || 'manual',
        ]
      );
    } catch {}
    const key = 'billing_transactions';
    const list = await kvGet<any[]>(key, []);
    const record = { ...body, id: txId, date: body.date || new Date().toISOString() };
    await kvSet(key, [record, ...(Array.isArray(list) ? list.filter((t) => t.id !== txId) : [])]);
    return record;
  });

  registerDual(app, 'post', '/v1/billing/gifts', async (req) => {
    const body = (req.body as any) || {};
    const gift = {
      ...body,
      id: body.id || `gift_${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    const list = await kvGet<any[]>('billing_gifts', []);
    await kvSet('billing_gifts', [gift, ...(Array.isArray(list) ? list.filter((g) => g.id !== gift.id) : [])]);
    return { success: true, gift };
  });

  registerDual(app, 'post', '/v1/billing/boosts', async (req) => {
    const userId = getReqUserId(req);
    const { count = 1, colonyId } = (req.body as any) || {};
    const qty = Math.max(1, Number(count || 1));
    const subKey = userId !== 'default-user' ? `user_subscription_${userId}` : 'user_subscription';
    const sub = await kvGet<any>(subKey, {
      planId: 'free',
      planName: 'Anticeil Free Tier',
      status: 'none',
      boostSlots: 0,
    });
    const boostSlots = Number(sub?.boostSlots || 0) + qty;
    await kvSet(subKey, { ...sub, boostSlots });

    if (colonyId) {
      try {
        await dbQuery(
          'UPDATE anticeil_community_hubs SET boosts_count = COALESCE(boosts_count, 0) + $1 WHERE id = $2',
          [qty, colonyId]
        );
      } catch {}
    }
    return { success: true, boostSlots };
  });

  // ── 2. Colony Invites Pause, Domain Verification & Per-Colony Member Profile ──
  registerDual(app, 'get', '/v1/colony/colonies/:colonyId/pause-invites', async (req) => {
    const { colonyId } = req.params as { colonyId: string };
    return kvGet(`colony_security_pause_${colonyId}`, {
      isPaused: false,
      pauseDuration: '2 hours',
      pauseDMs: false,
    });
  });

  registerDual(app, 'post', '/v1/colony/colonies/:colonyId/pause-invites', async (req) => {
    const { colonyId } = req.params as { colonyId: string };
    const body = (req.body as any) || {};
    const data = {
      isPaused: Boolean(body.isPaused),
      pauseDuration: body.pauseDuration || '2 hours',
      pauseDMs: Boolean(body.pauseDMs),
      updatedAt: new Date().toISOString(),
    };
    await kvSet(`colony_security_pause_${colonyId}`, data);
    return data;
  });

  registerDual(app, 'post', '/v1/colony/colonies/:id/verify-domain', async (req) => {
    const { id } = req.params as { id: string };
    const token = `anticeil-verify=${Math.random().toString(36).slice(2, 12)}`;
    try {
      await dbQuery('UPDATE anticeil_community_hubs SET updated_at = NOW() WHERE id = $1', [id]);
    } catch {}
    const colonies = await kvGet<any[]>('community_colonies', []);
    if (Array.isArray(colonies) && colonies.length > 0) {
      const updated = colonies.map((c) =>
        c.id === id ? { ...c, domainVerified: true, domainVerificationToken: c.domainVerificationToken || token } : c
      );
      await kvSet('community_colonies', updated);
    }
    await kvSet(`colony_domain_verified_${id}`, { domainVerified: true, token });
    return { success: true, domainVerified: true, token };
  });

  for (const base of ['/v1/colony/colonies', '/v1/colonies']) {
    registerDual(app, 'get', `${base}/:colonyId/members/me/profile`, async (req) => {
      const { colonyId } = req.params as { colonyId: string };
      const userId = getReqUserId(req);
      return kvGet(`colony_member_profile_${colonyId}_${userId}`, {
        colonyId,
        nickname: '',
        avatarUrl: null,
        bannerUrl: null,
        bannerColor: '#5c4d44',
        bio: '',
      });
    });

    registerDual(app, 'put', `${base}/:colonyId/members/me/profile`, async (req) => {
      const { colonyId } = req.params as { colonyId: string };
      const userId = getReqUserId(req);
      const body = (req.body as any) || {};
      const key = `colony_member_profile_${colonyId}_${userId}`;
      const existing = await kvGet<any>(key, { colonyId });
      const updated = { ...existing, ...body, colonyId };
      await kvSet(key, updated);
      return updated;
    });
  }

  // ── 3. Messages Edit (PATCH), Poll Voting & Webhooks Update ──
  const editMessageHandler = async (req: any) => {
    const { messageId } = req.params as { messageId: string };
    const { content, channelId } = (req.body as any) || {};
    const editedAt = new Date().toISOString();
    if (typeof content === 'string') {
      try {
        await dbQuery(
          'UPDATE anticeil_community_messages SET content = $1, updated_at = NOW() WHERE id = $2',
          [content, messageId]
        );
      } catch {}
      if (channelId) {
        const key = `colony_messages_${channelId}`;
        const msgs = await kvGet<any[]>(key, []);
        if (Array.isArray(msgs) && msgs.length > 0) {
          await kvSet(
            key,
            msgs.map((m) => (m.id === messageId ? { ...m, content, editedAt } : m))
          );
        }
      }
      if ((app as any).io) {
        (app as any).io.emit('COMMUNITY_MESSAGE_UPDATED', { id: messageId, channelId, content, editedAt });
      }
    }
    return { success: true, id: messageId, content, editedAt };
  };

  registerDual(app, 'patch', '/v1/colony/messages/:messageId', editMessageHandler);
  registerDual(app, 'patch', '/v1/community/messages/:messageId', editMessageHandler);

  const pollVoteHandler = async (req: any) => {
    const { messageId } = req.params as { messageId: string };
    const { answerIds = [], userId: bodyUserId, channelId } = (req.body as any) || {};
    const userId = bodyUserId || getReqUserId(req);
    const strAnswerIds = (Array.isArray(answerIds) ? answerIds : []).map(String);

    const updatePoll = (poll: any) => {
      if (!poll) return poll;
      const answers = (poll.answers || []).map((ans: any) => {
        const selected = strAnswerIds.includes(String(ans.id));
        const existingVotes = (Array.isArray(ans.votes) ? ans.votes : []).filter((u: string) => u !== userId);
        return { ...ans, votes: selected ? [...existingVotes, userId] : existingVotes };
      });
      return { ...poll, answers };
    };

    try {
      const rows = await dbQuery<{ attachments: any }>(
        'SELECT attachments FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
        [messageId]
      );
      if (rows[0]?.attachments) {
        const atts = typeof rows[0].attachments === 'string' ? JSON.parse(rows[0].attachments) : rows[0].attachments;
        if (Array.isArray(atts)) {
          const updatedAtts = atts.map((a: any) =>
            a?.type === 'poll' ? { ...a, pollData: updatePoll(a.pollData) } : a
          );
          await dbQuery('UPDATE anticeil_community_messages SET attachments = $1 WHERE id = $2', [
            JSON.stringify(updatedAtts),
            messageId,
          ]);
        }
      }
    } catch {}

    if (channelId) {
      const key = `colony_messages_${channelId}`;
      const msgs = await kvGet<any[]>(key, []);
      if (Array.isArray(msgs) && msgs.length > 0) {
        await kvSet(
          key,
          msgs.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  poll: updatePoll(m.poll),
                  attachments: m.attachments?.map((a: any) =>
                    a?.type === 'poll' ? { ...a, pollData: updatePoll(a.pollData) } : a
                  ),
                }
              : m
          )
        );
      }
    }
    return { success: true, messageId, answerIds };
  };

  registerDual(app, 'post', '/v1/colony/messages/:messageId/poll-vote', pollVoteHandler);
  registerDual(app, 'post', '/v1/community/messages/:messageId/poll-vote', pollVoteHandler);

  registerDual(app, 'put', '/v1/colonies/:colonyId/webhooks/:webhookId', async (req) => {
    const { colonyId, webhookId } = req.params as { colonyId: string; webhookId: string };
    const body = (req.body as any) || {};
    try {
      await dbQuery(
        'UPDATE anticeil_colony_webhooks SET name = COALESCE($1, name), channel_id = COALESCE($2, channel_id), avatar_url = COALESCE($3, avatar_url) WHERE id = $4 AND colony_id = $5',
        [body.name ?? null, body.channelId ?? null, body.avatarUrl ?? null, webhookId, colonyId]
      );
    } catch {}
    const key = `colony_webhooks_${colonyId}`;
    const list = await kvGet<any[]>(key, []);
    const updated = (Array.isArray(list) ? list : []).map((w) => (w.id === webhookId ? { ...w, ...body } : w));
    await kvSet(key, updated);
    return updated.find((w) => w.id === webhookId) || { success: true, id: webhookId, ...body };
  });

  // ── 4. Threads PUT / DELETE ──
  registerDual(app, 'put', '/v1/colony/channels/:channelId/threads/:threadId', async (req) => {
    const { channelId, threadId } = req.params as { channelId: string; threadId: string };
    const body = (req.body as any) || {};
    try {
      await dbQuery(
        'UPDATE anticeil_community_channels SET name = COALESCE($1, name), description = COALESCE($2, description), updated_at = NOW() WHERE id = $3',
        [body.name ?? null, body.description ?? null, threadId]
      );
    } catch {}
    const key = `colony_threads_${channelId}`;
    const list = await kvGet<any[]>(key, []);
    const updated = (Array.isArray(list) ? list : []).map((t) => (t.id === threadId ? { ...t, ...body } : t));
    await kvSet(key, updated);
    return updated.find((t) => t.id === threadId) || { success: true, id: threadId, ...body };
  });

  registerDual(app, 'delete', '/v1/colony/channels/:channelId/threads/:threadId', async (req) => {
    const { channelId, threadId } = req.params as { channelId: string; threadId: string };
    try {
      await dbQuery('DELETE FROM anticeil_community_channels WHERE id = $1', [threadId]);
    } catch {}
    const key = `colony_threads_${channelId}`;
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((t) => t.id !== threadId)
    );
    return { success: true, id: threadId };
  });

  // ── 5. Stage Controls ──
  const defaultStage = (channelId: string) => ({
    channelId,
    status: 'waiting',
    topic: '',
    speakers: [],
    audience: [],
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/start', async (req) => {
    const { channelId } = req.params as { channelId: string };
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = {
      ...current,
      status: 'live',
      topic: body.topic || current.topic || 'Stage Discussion',
      speakers: body.speakers || current.speakers || [],
      audience: body.audience || current.audience || [],
      startedAt: new Date().toISOString(),
    };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/end', async (req) => {
    const { channelId } = req.params as { channelId: string };
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = { ...current, status: 'waiting', endedAt: new Date().toISOString() };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'put', '/v1/colony/channels/:channelId/stage/topic', async (req) => {
    const { channelId } = req.params as { channelId: string };
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = { ...current, topic: body.topic || '' };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/hand-raise', async (req) => {
    const { channelId } = req.params as { channelId: string };
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const userId = body.userId || getReqUserId(req);
    const isRaised = Boolean(body.isHandRaised);
    const updatedAudience = (current.audience || []).map((a: any) =>
      a.id === userId ? { ...a, isHandRaised: isRaised } : a
    );
    const updated = { ...current, audience: updatedAudience };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  // ── 6. Shop Item Update, Games, Activity Presence, Message Requests & Notifications Delete ──
  registerDual(app, 'put', '/v1/community/shop/items/:itemId', async (req) => {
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
      ? Number(body.priceDew ?? body.priceOrbs ?? existing.priceDew ?? 500)
      : 0;
    const priceIdr = allowDew
      ? 0
      : Number(body.priceIdr ?? existing.priceIdr ?? 45000);
    const updatedItem = {
      ...existing,
      ...body,
      id: itemId,
      allowDew,
      priceIdr,
      priceDew,
      priceOrbs: priceDew,
    };
    if (idx !== -1) {
      items[idx] = updatedItem;
    } else {
      items.unshift(updatedItem);
    }
    await kvSet('community_shop_items', items);
    return { success: true, message: 'Item berhasil diperbarui!', item: updatedItem };
  });

  registerDual(app, 'get', '/v1/community/games', async (req) => {
    const userId = getReqUserId(req);
    const key = userId !== 'default-user' ? `community_games_${userId}` : 'community_games';
    return kvGet(key, [
      { id: 'terraria', name: 'Terraria', verified: true, lastPlayed: '2 days ago', enabled: true, icon: '🌳' },
    ]);
  });

  registerDual(app, 'post', '/v1/community/games', async (req) => {
    const userId = getReqUserId(req);
    const key = userId !== 'default-user' ? `community_games_${userId}` : 'community_games';
    const list = await kvGet<any[]>(key, []);
    const body = (req.body as any) || {};
    const newGame = { ...body, id: body.id || `game_${Date.now()}` };
    await kvSet(key, [newGame, ...(Array.isArray(list) ? list : [])]);
    return newGame;
  });

  registerDual(app, 'put', '/v1/community/games/:id', async (req) => {
    const { id } = req.params as { id: string };
    const userId = getReqUserId(req);
    const key = userId !== 'default-user' ? `community_games_${userId}` : 'community_games';
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).map((g) => (g.id === id ? { ...g, ...((req.body as any) || {}) } : g))
    );
    return { success: true };
  });

  registerDual(app, 'delete', '/v1/community/games/:id', async (req) => {
    const { id } = req.params as { id: string };
    const userId = getReqUserId(req);
    const key = userId !== 'default-user' ? `community_games_${userId}` : 'community_games';
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((g) => g.id !== id)
    );
    return { success: true };
  });

  registerDual(app, 'get', '/v1/community/activity', async (req) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user' || userId === 'me') return null;
    return kvGet(`community_user_activity_${userId}`, null);
  });

  registerDual(app, 'put', '/v1/community/activity', async (req) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user' || userId === 'me') {
      return { success: true, activity: null };
    }
    const body = (req.body as any) || null;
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
    return { success: true, activity };
  });

  registerDual(app, 'delete', '/v1/community/message-requests/:id', async (req) => {
    const { id } = req.params as { id: string };
    const userId = getReqUserId(req);
    const list = await kvGet<any[]>(`community_message_requests_${userId}`, []);
    await kvSet(
      `community_message_requests_${userId}`,
      (Array.isArray(list) ? list : []).filter((r) => r.id !== id)
    );
    return { success: true, id };
  });

  registerDual(app, 'delete', '/v1/community/notifications/:id', async (req) => {
    const { id } = req.params as { id: string };
    const userId = String((req.query as any)?.userId || getReqUserId(req));
    try {
      await dbQuery('DELETE FROM anticeil_notifications WHERE id = $1', [id]);
    } catch {}
    const key = `community_notifications_${userId}`;
    const list = await kvGet<any[]>(key, []);
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((n) => n.id !== id)
    );
    return { success: true, id };
  });

  registerDual(app, 'delete', '/v1/community/notifications', async (req) => {
    const userId = String((req.query as any)?.userId || getReqUserId(req));
    try {
      await dbQuery('DELETE FROM anticeil_notifications WHERE user_id = $1', [userId]);
    } catch {}
    await kvSet(`community_notifications_${userId}`, []);
    return { success: true };
  });
};
