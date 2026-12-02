import dns from 'dns/promises';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { dbQuery, getDbUserProfile, getReqUserId, kvGet, kvSet } from '../../infrastructure/db';
import { getEffectiveUserPlan, getMaxMessageCharsForPlan } from '../billing/order.service';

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
  // ── 1. Colony Invites Pause, Domain Verification & Per-Colony Member Profile ──
  registerDual(app, 'get', '/v1/colony/colonies/:colonyId/pause-invites', async (req) => {
    const { colonyId } = req.params as { colonyId: string };
    const key = `colony_security_pause_${colonyId}`;
    const state = await kvGet<any>(key, {
      isPaused: false,
      pauseDuration: '2 hours',
      pauseDMs: false,
      pausedUntil: null,
    });
    if (state?.isPaused && state?.pausedUntil) {
      const expiresMs = new Date(state.pausedUntil).getTime();
      if (!Number.isNaN(expiresMs) && Date.now() >= expiresMs) {
        const cleared = { ...state, isPaused: false, pausedUntil: null, updatedAt: new Date().toISOString() };
        await kvSet(key, cleared);
        return cleared;
      }
    }
    return state;
  });

  registerDual(app, 'post', '/v1/colony/colonies/:colonyId/pause-invites', async (req, reply) => {
    const { colonyId } = req.params as { colonyId: string };
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') {
      return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan.' });
    }
    const body = (req.body as any) || {};
    const isPaused = Boolean(body.isPaused);
    const pauseDuration = String(body.pauseDuration || 'indefinite');
    const hourMatch = isPaused ? pauseDuration.match(/^(\d+)\s*hour/i) : null;
    const pausedUntil =
      isPaused && hourMatch
        ? new Date(Date.now() + Number(hourMatch[1]) * 3600_000).toISOString()
        : null;
    const data = {
      isPaused,
      pauseDuration,
      pauseDMs: Boolean(body.pauseDMs),
      pausedUntil,
      updatedBy: userId,
      updatedAt: new Date().toISOString(),
    };
    await kvSet(`colony_security_pause_${colonyId}`, data);
    return data;
  });

  registerDual(app, 'post', '/v1/colony/colonies/:id/verify-domain', async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = ((req as any).body || {}) as { domain?: string };
    const userId = getReqUserId(req);
    const cleanDomain = String(body.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^(https?:\/\/)?(www\.)?/, '')
      .split('/')[0]
      .replace(/^@/, '');

    if (!cleanDomain || !cleanDomain.includes('.')) {
      return reply.status(400).send({
        success: false,
        domainVerified: false,
        message: 'Format domain tidak valid (contoh: perusahaan.com).',
      });
    }

    let existingToken = '';
    try {
      const rows = await dbQuery<{ domain_verification_token: string }>(
        'SELECT domain_verification_token FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [id]
      );
      existingToken = String(rows[0]?.domain_verification_token || '').trim();
    } catch {}
    const token = existingToken || `anticeil-verify=${id.slice(0, 8)}`;

    // 1. Check real DNS TXT records on domain & _anticeil.domain
    let dnsMatched = false;
    for (const host of [cleanDomain, `_anticeil.${cleanDomain}`]) {
      try {
        const records = await dns.resolveTxt(host);
        if (records.some((parts) => parts.join('').includes(token))) {
          dnsMatched = true;
          break;
        }
      } catch {}
    }

    // 2. Also permit verified organizational admin email on the exact same domain
    let adminEmailDomainMatched = false;
    if (!dnsMatched) {
      const profile = await getDbUserProfile(userId);
      const resolvedEmail = String(
        profile?.email || (userId !== 'default-user' ? (req as any).principal?.email : '') || ''
      );
      const userDomain = resolvedEmail.split('@')[1]?.toLowerCase().trim();
      if (userDomain && userDomain === cleanDomain) {
        adminEmailDomainMatched = true;
      }
    }

    if (!dnsMatched && !adminEmailDomainMatched) {
      return reply.status(400).send({
        success: false,
        domainVerified: false,
        token,
        message: `TXT record "${token}" belum ditemukan pada DNS ${cleanDomain} (dan email akun Anda bukan @${cleanDomain}).`,
      });
    }

    try {
      await dbQuery(
        `UPDATE anticeil_community_hubs
         SET domain_verified = true,
             domain_verification_token = $2,
             updated_at = NOW()
         WHERE id = $1`,
        [id, token]
      );
    } catch {}
    const colonies = await kvGet<any[]>('community_colonies', []);
    if (Array.isArray(colonies) && colonies.length > 0) {
      const updated = colonies.map((c) =>
        c.id === id ? { ...c, domainVerified: true, domainVerificationToken: token } : c
      );
      await kvSet('community_colonies', updated);
    }
    await kvSet(`colony_domain_verified_${id}`, { domainVerified: true, domain: cleanDomain, token });
    return {
      success: true,
      domainVerified: true,
      token,
      verifiedVia: dnsMatched ? 'dns_txt' : 'org_admin_email',
    };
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

  // ── 3. Messages Edit (PATCH), Report, Poll Voting & Webhooks Update ──
  const editMessageHandler = async (req: any, reply: any) => {
    const { messageId } = req.params as { messageId: string };
    const { content, channelId, senderRole = 'member' } = (req.body as any) || {};
    const editedAt = new Date().toISOString();
    if (typeof content === 'string') {
      const planId = await getEffectiveUserPlan(getReqUserId(req));
      const maxChars = getMaxMessageCharsForPlan(planId);
      if (content.length > maxChars) {
        return reply.status(400).send({
          message: `Pesan terlalu panjang. Maksimal ${maxChars.toLocaleString('id-ID')} karakter untuk paket Anda.`,
        });
      }
      // Enforce Colony AutoMod rules on edited plaintext messages (matching Discord moderation parity)
      try {
        let resolvedChannelId = channelId;
        if (!resolvedChannelId) {
          const msgRows = await dbQuery<{ channel_id: string }>(
            'SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
            [messageId]
          );
          resolvedChannelId = msgRows?.[0]?.channel_id;
        }
        if (resolvedChannelId) {
          const chRows = await dbQuery<{ hub_id: string }>(
            'SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
            [resolvedChannelId]
          );
          const hubId = chRows?.[0]?.hub_id;
          if (hubId) {
            const hubRows = await dbQuery<{ safety_settings: any }>(
              'SELECT safety_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
              [hubId]
            );
            const rawSafety = hubRows?.[0]?.safety_settings;
            const safety = rawSafety
              ? (typeof rawSafety === 'string' ? JSON.parse(rawSafety) : rawSafety)
              : null;
            if (safety) {
              const rawContent = content.toLowerCase();
              if (safety.autoMod?.blockEveryoneMentions && (rawContent.includes('@everyone') || rawContent.includes('@here'))) {
                if (senderRole !== 'owner' && senderRole !== 'admin') {
                  return reply.status(400).send({
                    message: 'Edit diblokir oleh AutoMod: penyebutan @everyone dibatasi untuk moderator.',
                  });
                }
              }
              const blocklist: string[] = safety.autoMod?.customBlocklist || [];
              const matchedKeyword = blocklist.find((kw) => kw && rawContent.includes(kw.toLowerCase()));
              if (matchedKeyword) {
                return reply.status(400).send({
                  message: `Edit diblokir oleh AutoMod: mengandung frasa terlarang ("${matchedKeyword}").`,
                });
              }
              if (safety.autoMod?.blockSevereProfanity) {
                const severeWords = ['anjing', 'bangsat', 'babi', 'kontol', 'memek', 'ngentot', 'fuck', 'bitch', 'asshole'];
                if (severeWords.some((w) => rawContent.includes(w))) {
                  return reply.status(400).send({
                    message: 'Edit diblokir oleh AutoMod: mengandung kata-kata tidak pantas.',
                  });
                }
              }
              if (safety.dmSpamProtection?.filterInvites && senderRole !== 'owner' && senderRole !== 'admin') {
                if (/(discord\.(gg|com\/invite)|t\.me\/joinchat|t\.me\/[a-zA-Z0-9_]+)/i.test(content)) {
                  return reply.status(400).send({
                    message: 'Edit diblokir: tautan undangan komunitas luar tidak diizinkan.',
                  });
                }
              }
            }
          }
        }
      } catch {}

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

  // Trust & Safety Abuse Report for unencrypted plaintext text messages (Server Text Channels, DMs, Group DMs)
  const reportMessageHandler = async (req: any) => {
    const { messageId } = req.params as { messageId: string };
    const body = (req.body as any) || {};
    const reporterId = getReqUserId(req);
    const reason = String(body.reason || 'Pelanggaran pedoman komunitas / Trust & Safety').slice(0, 500);
    let channelId = body.channelId || '';
    let contentSnapshot = body.content || '';
    let senderId = body.senderId || '';
    let hubId = body.colonyId || body.hubId || '';

    try {
      const mRows = await dbQuery<any>(
        'SELECT channel_id, sender_id, content FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
        [messageId]
      );
      if (mRows?.[0]) {
        channelId = channelId || mRows[0].channel_id;
        senderId = senderId || mRows[0].sender_id;
        contentSnapshot = contentSnapshot || mRows[0].content;
      }
      if (channelId && !hubId) {
        const cRows = await dbQuery<{ hub_id: string }>(
          'SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
          [channelId]
        );
        hubId = cRows?.[0]?.hub_id || '';
      }
      if (hubId) {
        await dbQuery(
          'INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details, created_at) VALUES ($1, $2, $3, $4, $5, $6, NOW())',
          [
            `aud_rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            hubId,
            'MESSAGE_REPORTED',
            reporterId,
            messageId,
            JSON.stringify({ channelId, senderId, reason, contentPreview: String(contentSnapshot).slice(0, 200) }),
          ]
        );
      }
    } catch {}

    const reportItem = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      messageId,
      channelId,
      hubId: hubId || 'dm',
      reporterId,
      senderId,
      reason,
      contentSnapshot: String(contentSnapshot).slice(0, 1000),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const existing = await kvGet<any[]>('trust_safety_reports', []);
    await kvSet('trust_safety_reports', [reportItem, ...(Array.isArray(existing) ? existing : [])].slice(0, 500));
    return { success: true, report: reportItem };
  };

  registerDual(app, 'post', '/v1/colony/messages/:messageId/report', reportMessageHandler);
  registerDual(app, 'post', '/v1/messages/:messageId/report', reportMessageHandler);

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
    const list = await kvGet<any[]>(key, []);
    return Array.isArray(list) ? list : [];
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

  // ── 9. Followed Channels CRUD (Announcement Channel Cross-Posting) ──
  const listAnnouncementSourcesHandler = async () => {
    try {
      const rows = await dbQuery(
        `SELECT c.id, c.name, c.description, c.hub_id, c.type, c.is_announcement,
                h.name AS colony_name, h.icon_url AS colony_icon
         FROM anticeil_community_channels c
         JOIN anticeil_community_hubs h ON h.id = c.hub_id
         WHERE (c.is_announcement = true OR c.type = 'announcement' OR COALESCE(h.is_public, true) = true)
           AND (c.is_direct_message = false OR c.is_direct_message IS NULL)
           AND (c.is_private = false OR c.is_private IS NULL)
         ORDER BY c.created_at DESC
         LIMIT 100`
      );
      return (rows || []).map((r: any) => ({
        id: r.id,
        name: r.name,
        description: r.description || '',
        colonyId: r.hub_id,
        colonyName: r.colony_name || 'Colony',
        colonyIcon: r.colony_icon || null,
        type: r.type || 'text',
        isAnnouncement: Boolean(r.is_announcement) || r.type === 'announcement',
      }));
    } catch {
      return [];
    }
  };
  registerDual(app, 'get', '/v1/colony/announcement-channels', listAnnouncementSourcesHandler);
  registerDual(app, 'get', '/v1/colonies/announcement-channels', listAnnouncementSourcesHandler);

  for (const base of ['/v1/colonies', '/v1/colony/colonies']) {
    registerDual(app, 'get', `${base}/:colonyId/followed-channels`, async (req) => {
      const { colonyId } = req.params as { colonyId: string };
      const channelIdFilter = (req.query as any)?.channelId ? String((req.query as any).channelId) : '';
      const list = await kvGet<any[]>(`colony_followed_channels_${colonyId}`, []);
      const safe = Array.isArray(list) ? list : [];
      return channelIdFilter
        ? safe.filter((f) => f.targetChannelId === channelIdFilter || f.sourceChannelId === channelIdFilter)
        : safe;
    });

    registerDual(app, 'put', `${base}/:colonyId/followed-channels/:followId`, async (req) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const body = (req.body as any) || {};
      const key = `colony_followed_channels_${colonyId}`;
      const list = await kvGet<any[]>(key, []);
      let updatedItem: any = null;
      const next = (Array.isArray(list) ? list : []).map((f) => {
        if (f.id === followId) {
          updatedItem = {
            ...f,
            ...(body.targetChannelId ? { targetChannelId: String(body.targetChannelId) } : {}),
            ...(body.targetChannelName !== undefined ? { targetChannelName: String(body.targetChannelName) } : {}),
            updatedAt: new Date().toISOString(),
          };
          return updatedItem;
        }
        return f;
      });
      await kvSet(key, next);
      return updatedItem || { success: true, id: followId };
    });

    registerDual(app, 'delete', `${base}/:colonyId/followed-channels/:followId`, async (req) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const key = `colony_followed_channels_${colonyId}`;
      const list = await kvGet<any[]>(key, []);
      await kvSet(
        key,
        (Array.isArray(list) ? list : []).filter((f) => f.id !== followId)
      );
      return { success: true, id: followId };
    });
  }

  const followChannelHandler = async (req: any, reply: any) => {
    const { channelId: paramSourceChannelId } = req.params as { channelId: string };
    const body = (req.body as any) || {};
    const targetColonyId = String(body.targetColonyId || body.colonyId || '');
    const targetChannelId = String(body.targetChannelId || '');
    const sourceChannelId = String(body.sourceChannelId || paramSourceChannelId || '');
    if (!targetColonyId || !targetChannelId || !sourceChannelId) {
      return reply.status(400).send({ error: 'targetColonyId, targetChannelId, and sourceChannelId are required' });
    }
    let sourceChannelName = body.sourceChannelName || 'announcement';
    let sourceColonyId = body.sourceColonyId || '';
    let sourceColonyName = body.sourceColonyName || 'Colony';
    let targetChannelName = body.targetChannelName || '';
    try {
      const srcRows = await dbQuery(
        `SELECT c.id, c.name, c.hub_id, h.name AS hub_name
         FROM anticeil_community_channels c
         LEFT JOIN anticeil_community_hubs h ON h.id = c.hub_id
         WHERE c.id = $1 LIMIT 1`,
        [sourceChannelId]
      );
      if (srcRows && srcRows[0]) {
        sourceChannelName = srcRows[0].name || sourceChannelName;
        sourceColonyId = srcRows[0].hub_id || sourceColonyId;
        sourceColonyName = srcRows[0].hub_name || sourceColonyName;
      }
      if (!targetChannelName) {
        const tgtRows = await dbQuery('SELECT name FROM anticeil_community_channels WHERE id = $1 LIMIT 1', [targetChannelId]);
        if (tgtRows && tgtRows[0]) targetChannelName = tgtRows[0].name || '';
      }
    } catch {}
    const key = `colony_followed_channels_${targetColonyId}`;
    const existing = await kvGet<any[]>(key, []);
    const safe = Array.isArray(existing) ? existing : [];
    const dup = safe.find((f) => f.sourceChannelId === sourceChannelId && f.targetChannelId === targetChannelId);
    if (dup) return dup;
    const followRecord = {
      id: `follow_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      colonyId: targetColonyId,
      targetChannelId,
      targetChannelName: targetChannelName || targetChannelId,
      sourceChannelId,
      sourceChannelName,
      sourceColonyId,
      sourceColonyName,
      createdBy: getReqUserId(req),
      createdAt: new Date().toISOString(),
    };
    await kvSet(key, [followRecord, ...safe]);
    return followRecord;
  };
  registerDual(app, 'post', '/v1/channels/:channelId/follow', followChannelHandler);
  registerDual(app, 'post', '/v1/colony/channels/:channelId/follow', followChannelHandler);

  // ── 10. Public Colony Widget JSON API & Embed View ──
  const buildWidgetPayload = async (id: string) => {
    const hubRows = await dbQuery(
      `SELECT id, name, invite_code, custom_invite_vanity, engagement_settings
       FROM anticeil_community_hubs WHERE id = $1 LIMIT 1`,
      [id]
    ).catch(() => []);
    if (!hubRows || !hubRows[0]) return null;
    const h = hubRows[0];
    let eng: any = {};
    try {
      eng = typeof h.engagement_settings === 'string' ? JSON.parse(h.engagement_settings) : (h.engagement_settings || {});
    } catch {}
    if (!eng.widgetEnabled) {
      return { disabled: true, name: h.name };
    }
    const chRows = await dbQuery(
      `SELECT id, name, type, user_limit
       FROM anticeil_community_channels
       WHERE hub_id = $1 AND (is_private = false OR is_private IS NULL) AND (is_direct_message = false OR is_direct_message IS NULL)
       ORDER BY created_at ASC LIMIT 25`,
      [id]
    ).catch(() => []);
    const memRows = await dbQuery(
      'SELECT COUNT(DISTINCT user_id)::int AS cnt FROM anticeil_community_members WHERE hub_id = $1',
      [id]
    ).catch(() => []);
    const presenceCount = Number(memRows?.[0]?.cnt || 0);
    const code = h.custom_invite_vanity || h.invite_code || null;
    return {
      id: h.id,
      name: h.name,
      instant_invite: code ? `/invite/${code}` : null,
      presence_count: presenceCount,
      channels: (chRows || []).map((c: any, i: number) => ({
        id: c.id,
        name: c.name,
        type: c.type || 'text',
        position: i,
      })),
    };
  };

  registerDual(app, 'get', '/v1/colonies/:id/widget.json', async (req, reply) => {
    const { id } = req.params as { id: string };
    const data = await buildWidgetPayload(id);
    if (!data) return reply.status(404).send({ error: 'Colony not found' });
    if ((data as any).disabled) return reply.status(403).send({ error: 'Widget Disabled' });
    return data;
  });

  app.get('/api/guilds/:id/widget.json', async (req, reply) => {
    const { id } = req.params as { id: string };
    const data = await buildWidgetPayload(id);
    if (!data) return reply.status(404).send({ error: 'Colony not found' });
    if ((data as any).disabled) return reply.status(403).send({ error: 'Widget Disabled' });
    return data;
  });

  app.get('/widget', async (req, reply) => {
    const id = String((req.query as any)?.id || '');
    const theme = String((req.query as any)?.theme || 'dark') === 'light' ? 'light' : 'dark';
    const data: any = id ? await buildWidgetPayload(id) : null;
    if (!data || data.disabled) {
      return reply.type('text/html').status(data ? 403 : 404).send(
        `<!doctype html><html><body style="font-family:system-ui;background:#09090b;color:#a1a1aa;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">${data ? 'Colony Widget Disabled' : 'Colony Not Found'}</body></html>`
      );
    }
    const bg = theme === 'light' ? '#ffffff' : '#09090b';
    const fg = theme === 'light' ? '#09090b' : '#f4f4f5';
    const channelsHtml = (data.channels || [])
      .slice(0, 8)
      .map((c: any) => `<li style="padding:6px 10px;border:1px solid rgba(128,128,128,0.2);border-radius:8px;margin-bottom:6px;font-size:12px;"># ${String(c.name).replace(/[<>&"]/g, '')}</li>`)
      .join('');
    return reply.type('text/html').send(
      `<!doctype html><html><body style="font-family:system-ui;background:${bg};color:${fg};margin:0;padding:16px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><strong style="font-size:15px;">${String(data.name).replace(/[<>&"]/g, '')}</strong><span style="font-size:11px;opacity:.75;">${data.presence_count} members</span></div><ul style="list-style:none;padding:0;margin:0 0 12px 0;">${channelsHtml}</ul>${data.instant_invite ? `<a href="${data.instant_invite}" target="_blank" style="display:inline-block;padding:8px 14px;border:1px solid rgba(128,128,128,0.4);border-radius:8px;color:${fg};text-decoration:none;font-size:12px;font-weight:600;">Join Colony</a>` : ''}</body></html>`
    );
  });

  // ── 11. User Account Standing & Security Posture ──
  registerDual(app, 'get', '/v1/users/me/standing', async (req) => {
    const userId = getReqUserId(req);
    let userRow: any = null;
    let activeBans: any[] = [];
    try {
      const uRows = await dbQuery(
        'SELECT id, account_status, created_at FROM "user" WHERE id = $1 LIMIT 1',
        [userId]
      );
      if (uRows && uRows[0]) userRow = uRows[0];
    } catch {}
    try {
      const banRows = await dbQuery(
        `SELECT b.id, b.hub_id, b.reason, b.created_at, h.name AS colony_name
         FROM anticeil_community_bans b
         LEFT JOIN anticeil_community_hubs h ON h.id = b.hub_id
         WHERE b.user_id = $1
         ORDER BY b.created_at DESC
         LIMIT 20`,
        [userId]
      );
      activeBans = Array.isArray(banRows) ? banRows : [];
    } catch {}
    const tfaStatus = await kvGet<any>(`user_2fa_status_${userId}`, { isEnabled: false });
    const statusStr = String(userRow?.account_status || 'active').toLowerCase();

    let level: 'all_good' | 'limited' | 'very_limited' | 'at_risk' | 'suspended' = 'all_good';
    if (statusStr === 'suspended' || statusStr === 'disabled') {
      level = 'suspended';
    } else if (activeBans.length >= 3) {
      level = 'at_risk';
    } else if (activeBans.length === 2) {
      level = 'very_limited';
    } else if (activeBans.length === 1) {
      level = 'limited';
    }

    return {
      level,
      accountStatus: statusStr,
      twoFactorEnabled: Boolean(tfaStatus?.isEnabled),
      activeBanCount: activeBans.length,
      incidents: activeBans.map((b: any) => ({
        id: b.id,
        colonyId: b.hub_id,
        colonyName: b.colony_name || b.hub_id,
        reason: b.reason || 'Moderasi komunitas',
        createdAt: b.created_at,
      })),
      checkedAt: new Date().toISOString(),
    };
  });

  // ── 12. Family Center Full CRUD ──
  const ensureFamilyState = async (userId: string) => {
    const state = await kvGet<any>(`family_center_${userId}`, null);
    if (state && typeof state === 'object') {
      return {
        connections: Array.isArray(state.connections) ? state.connections : [],
        familyTabEnabled: state.familyTabEnabled !== false,
        familyEmailsEnabled: state.familyEmailsEnabled !== false,
        myInviteCode: state.myInviteCode || `ATC-${String(userId).replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6).padEnd(6, '8')}`,
      };
    }
    const freshCode = `ATC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const initial = {
      connections: [],
      familyTabEnabled: true,
      familyEmailsEnabled: true,
      myInviteCode: freshCode,
    };
    await kvSet(`family_center_${userId}`, initial);
    await kvSet(`family_invite_code_${freshCode}`, { userId, createdAt: new Date().toISOString() });
    return initial;
  };

  registerDual(app, 'get', '/v1/users/me/family', async (req) => {
    const userId = getReqUserId(req);
    const state = await ensureFamilyState(userId);
    await kvSet(`family_invite_code_${state.myInviteCode}`, { userId, updatedAt: new Date().toISOString() });
    return state;
  });

  registerDual(app, 'post', '/v1/users/me/family/connect', async (req, reply) => {
    const userId = getReqUserId(req);
    const body = (req.body as any) || {};
    const rawTarget = String(body.username || body.name || '').trim();
    const rawCode = String(body.inviteCode || '').trim().toUpperCase();
    const role: 'teen' | 'guardian' = body.role === 'guardian' ? 'guardian' : 'teen';

    if (!rawTarget && !rawCode) {
      return reply.status(400).send({ error: 'Username atau kode undangan keluarga wajib diisi' });
    }

    const state = await ensureFamilyState(userId);
    if (state.connections.length >= 8) {
      return reply.status(400).send({ error: 'Batas maksimal 8 koneksi keluarga tercapai' });
    }

    let resolvedName = rawTarget ? (rawTarget.startsWith('@') ? rawTarget : `@${rawTarget}`) : rawCode;
    let resolvedTargetUserId: string | null = null;

    if (rawCode) {
      const codeLookup = await kvGet<any>(`family_invite_code_${rawCode}`, null);
      if (codeLookup?.userId) {
        resolvedTargetUserId = codeLookup.userId;
        try {
          const uRows = await dbQuery(
            `SELECT u.id, u.username, ui."firstName", ui."lastName"
             FROM "user" u LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
             WHERE u.id = $1 LIMIT 1`,
            [codeLookup.userId]
          );
          if (uRows && uRows[0]) {
            const u = uRows[0];
            resolvedName = u.username ? `@${u.username}` : [u.firstName, u.lastName].filter(Boolean).join(' ') || resolvedName;
          }
        } catch {}
      }
    } else if (rawTarget) {
      const cleanHandle = rawTarget.replace(/^@/, '').toLowerCase();
      try {
        const uRows = await dbQuery(
          `SELECT u.id, u.username, ui."firstName", ui."lastName"
           FROM "user" u LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE LOWER(u.username) = $1 OR LOWER(ui.email) = $1 LIMIT 1`,
          [cleanHandle]
        );
        if (uRows && uRows[0]) {
          resolvedTargetUserId = uRows[0].id;
          resolvedName = uRows[0].username
            ? `@${uRows[0].username}`
            : [uRows[0].firstName, uRows[0].lastName].filter(Boolean).join(' ') || resolvedName;
        }
      } catch {}
    }

    const connItem = {
      id: `fam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      targetUserId: resolvedTargetUserId,
      name: resolvedName,
      role,
      pairedAt: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
      createdAt: new Date().toISOString(),
    };

    const next = {
      ...state,
      connections: [...state.connections.filter((c: any) => c.name.toLowerCase() !== resolvedName.toLowerCase()), connItem],
    };
    await kvSet(`family_center_${userId}`, next);
    return { success: true, connection: connItem, ...next };
  });

  registerDual(app, 'put', '/v1/users/me/family/settings', async (req) => {
    const userId = getReqUserId(req);
    const body = (req.body as any) || {};
    const state = await ensureFamilyState(userId);
    const next = {
      ...state,
      ...(typeof body.familyTabEnabled === 'boolean' ? { familyTabEnabled: body.familyTabEnabled } : {}),
      ...(typeof body.familyEmailsEnabled === 'boolean' ? { familyEmailsEnabled: body.familyEmailsEnabled } : {}),
    };
    await kvSet(`family_center_${userId}`, next);
    return { success: true, ...next };
  });

  registerDual(app, 'delete', '/v1/users/me/family/connections/:connectionId', async (req) => {
    const { connectionId } = req.params as { connectionId: string };
    const userId = getReqUserId(req);
    const state = await ensureFamilyState(userId);
    const next = {
      ...state,
      connections: state.connections.filter((c: any) => c.id !== connectionId),
    };
    await kvSet(`family_center_${userId}`, next);
    return { success: true, id: connectionId, ...next };
  });

  // ── 13. Per-User Authorized OAuth Apps (separate from shared App Directory) ──
  registerDual(app, 'get', '/v1/users/me/authorized-apps', async (req) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') return [];
    const saved = await kvGet<any[]>(`user_authorized_apps_${userId}`, []);
    const list = Array.isArray(saved) ? [...saved] : [];
    const ghConn = await kvGet<any>(`github_connector_${userId}`, null);
    if (ghConn?.accessToken && ghConn?.login && !list.some((a) => a?.id === 'oauth_github')) {
      list.unshift({
        id: 'oauth_github',
        name: 'GitHub OAuth Integration',
        authorizedDate: ghConn.connectedAt
          ? new Date(ghConn.connectedAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })
          : 'Aktif',
        icon: '🐙',
        permissionsCount: 3,
        permissionsList: [
          `Baca identitas akun GitHub (@${ghConn.login})`,
          'Baca repositori & commit terkait workspace',
          'Tampilkan tautan GitHub terverifikasi pada profil Anticeil',
        ],
        aboutInfo: `Terhubung sebagai @${ghConn.login} via OAuth 2.0 GitHub resmi.`,
        policiesUrl: 'https://anticeil.com/privacy',
      });
    }
    return list;
  });

  registerDual(app, 'delete', '/v1/users/me/authorized-apps/:appId', async (req, reply) => {
    const { appId } = req.params as { appId: string };
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') {
      return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan.' });
    }
    const saved = await kvGet<any[]>(`user_authorized_apps_${userId}`, []);
    const next = (Array.isArray(saved) ? saved : []).filter((a) => a?.id !== appId);
    await kvSet(`user_authorized_apps_${userId}`, next);

    if (appId === 'oauth_github' || appId === 'github') {
      await kvSet(`github_connector_${userId}`, null);
      const conns = await kvGet<any[]>(`community_connectors_${userId}`, []);
      if (Array.isArray(conns)) {
        await kvSet(
          `community_connectors_${userId}`,
          conns.filter((c) => c?.platformId !== 'github')
        );
      }
    }
    return { success: true, id: appId };
  });
};
