import dns from 'dns/promises';
import crypto from 'crypto';
import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import {
  dbQuery,
  getDbUserProfile,
  getReqUserId,
  isOfficialPlatformAdmin,
  kvGet,
  kvSet,
  requireAuthUserId,
  sharedMemoryKv,
} from '../../infrastructure/db';
import {
  creditPaidDew,
  creditShopItemPurchase,
  getDailyAiCreditsLimitForPlan,
  getEffectiveUserPlan,
  getMaxMessageCharsForPlan,
  hasProAiModelAccess,
  isProAiModel,
  loadUserDewBalance,
  resolveShopItemById,
  spendPaidDew,
} from '../billing/order.service';
import { recordBadgeTelemetry } from '../badges/badges.service';
import { getUserPrivacyAndActivitySettings } from '../users/permissions.service';
import { dispatchUserNotifications, recordColonyAuditLog } from './notifications-audit.service';
import {
  assertColonyModerationPermission,
  evaluateColonySafetyContent,
  getModerationRuntimeContext,
  loadColonySafetyContext,
  verifyChannelAccess,
} from './moderation.service';

const giftBalanceLocks = new Map<string, Promise<unknown>>();
async function withGiftBalanceLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = giftBalanceLocks.get(userId) || Promise.resolve();
  const next = prev.then(fn, fn);
  giftBalanceLocks.set(userId, next.catch(() => undefined));
  try {
    return await next;
  } finally {
    if (giftBalanceLocks.get(userId) === next) {
      giftBalanceLocks.delete(userId);
    }
  }
}
import {
  followAnnouncementChannel,
  listAnnouncementChannels,
  listFollowedChannels,
  regenerateWebhookToken,
  testFollowedChannel,
  unfollowChannel,
  updateColonyWebhook,
  updateFollowedChannel,
} from './integrations.service';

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

type AiCreditConsumeResult =
  | { ok: true; payload: Record<string, any> }
  | { ok: false; status: number; payload: Record<string, any> };

async function consumeAiCredits(params: {
  userId: string;
  amount: number;
  modelId: string;
  usingOwnApiKey: boolean;
}): Promise<AiCreditConsumeResult> {
  const { userId, amount, modelId, usingOwnApiKey } = params;
  const todayKey = new Date().toISOString().slice(0, 10);
  const plan = await getEffectiveUserPlan(userId).catch(() => 'free' as const);
  const isUnlimited = plan === 'royal_enterprise';
  const proModelsUnlocked = hasProAiModelAccess(plan);

  if (modelId && isProAiModel(modelId) && !usingOwnApiKey && !proModelsUnlocked) {
    return {
      ok: false,
      status: 403,
      payload: {
        error: 'PRO_MODEL_REQUIRES_NECTAR',
        message: 'Akses Model AI Pro (120B / Reasoning / Pro) membutuhkan paket Nectar VIP atau Royal Enterprise.',
        plan,
        proModelsUnlocked: false,
      },
    };
  }

  return withGiftBalanceLock(userId, async () => {
    const maxDailyCredits = getDailyAiCreditsLimitForPlan(plan);
    const saved = await kvGet<{ dateKey?: string; used?: number }>(`ai_credits_${userId}`, { dateKey: todayKey, used: 0 });
    const prevUsed = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;

    if (!isUnlimited && prevUsed + amount > maxDailyCredits) {
      if (usingOwnApiKey) {
        const bal = await loadUserDewBalance(userId).catch(() => null);
        return {
          ok: true,
          payload: {
            success: true,
            plan,
            dateKey: todayKey,
            usedToday: prevUsed,
            maxDailyCredits,
            remainingCredits: 0,
            isUnlimited: false,
            proModelsUnlocked,
            paidWithDew: false,
            dewSpent: 0,
            dewBalance: bal?.paidDew ?? 0,
            seasonalDew: bal?.seasonalDew ?? 0,
            totalDew: bal?.dew ?? 0,
            seasonKey: bal?.seasonKey,
            seasonLabel: bal?.seasonLabel,
            seasonEndsAt: bal?.seasonEndsAt,
          },
        };
      }

      const dewRes = await spendPaidDew(userId, amount);
      if (!dewRes.ok) {
        return {
          ok: false,
          status: 402,
          payload: {
            error: 'AI_CREDITS_EXHAUSTED',
            message: dewRes.seasonalDewOnly
              ? 'Kredit AI harian habis. Dew Musiman dari Misi hanya untuk Toko Dew — isi Dew Permanen atau upgrade paket untuk melanjutkan.'
              : 'Kredit AI harian dan saldo Dew Permanen Anda tidak mencukupi. Isi saldo Dew atau upgrade paket untuk melanjutkan.',
            usedToday: prevUsed,
            maxDailyCredits,
            remainingCredits: 0,
            isUnlimited: false,
            proModelsUnlocked,
            dewBalance: dewRes.balance.paidDew,
            seasonalDew: dewRes.balance.seasonalDew,
            seasonalDewOnly: dewRes.seasonalDewOnly,
          },
        };
      }

      return {
        ok: true,
        payload: {
          success: true,
          plan,
          dateKey: todayKey,
          usedToday: prevUsed,
          maxDailyCredits,
          remainingCredits: 0,
          isUnlimited: false,
          proModelsUnlocked,
          paidWithDew: true,
          dewSpent: amount,
          dewBalance: dewRes.balance.paidDew,
          seasonalDew: dewRes.balance.seasonalDew,
          totalDew: dewRes.balance.dew,
          seasonKey: dewRes.balance.seasonKey,
          seasonLabel: dewRes.balance.seasonLabel,
          seasonEndsAt: dewRes.balance.seasonEndsAt,
        },
      };
    }

    const nextUsed = isUnlimited ? prevUsed : prevUsed + amount;
    if (!isUnlimited) {
      await kvSet(`ai_credits_${userId}`, { dateKey: todayKey, used: nextUsed });
    }
    const bal = await loadUserDewBalance(userId).catch(() => null);
    return {
      ok: true,
      payload: {
        success: true,
        plan,
        dateKey: todayKey,
        usedToday: nextUsed,
        maxDailyCredits,
        remainingCredits: isUnlimited ? 999999 : Math.max(0, maxDailyCredits - nextUsed),
        isUnlimited,
        proModelsUnlocked,
        paidWithDew: false,
        dewSpent: 0,
        dewBalance: bal?.paidDew ?? 0,
        seasonalDew: bal?.seasonalDew ?? 0,
        totalDew: bal?.dew ?? 0,
        seasonKey: bal?.seasonKey,
        seasonLabel: bal?.seasonLabel,
        seasonEndsAt: bal?.seasonEndsAt,
      },
    };
  });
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
    const modCtx = await getModerationRuntimeContext(app);
    const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony', {
      require2faCheck: true,
    });
    if (!perm.ok) {
      return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const userId = perm.callerId;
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

    const actorProfile = await getDbUserProfile(userId).catch(() => null);
    const actorName = actorProfile?.name || (req as any).principal?.name || 'Admin';
    await recordColonyAuditLog({
      ds: modCtx.ds,
      dbReady: modCtx.dbReady,
      app,
      memoryAuditLog: modCtx.memoryAuditLog || {},
      hubId: colonyId,
      action: isPaused ? 'INVITES_PAUSED' : 'INVITES_RESUMED',
      actorId: userId,
      actorName,
      targetName: isPaused ? `Jeda (${pauseDuration})` : 'Undangan Diaktifkan Kembali',
      details: { pauseDuration, pauseDMs: data.pauseDMs, pausedUntil },
    }).catch(() => {});

    if (isPaused && (app as any).io) {
      (app as any).io.emit('COMMUNITY_SAFETY_ALERT', {
        type: 'INVITES_PAUSED',
        hubId: colonyId,
        senderName: actorName,
        matchedKeyword: pauseDuration,
        timestamp: new Date().toISOString(),
      });
    }
    return data;
  });

  registerDual(app, 'post', '/v1/colony/colonies/:id/verify-domain', async (req, reply) => {
    const { id } = req.params as { id: string };
    const modCtx = await getModerationRuntimeContext(app);
    const perm = await assertColonyModerationPermission(req, modCtx, id, 'manage_colony');
    if (!perm.ok) {
      return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const body = ((req as any).body || {}) as { domain?: string };
    const userId = perm.callerId;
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
    registerDual(app, 'get', `${base}/:colonyId/members/me/profile`, async (req, reply) => {
      const { colonyId } = req.params as { colonyId: string };
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      return kvGet(`colony_member_profile_${colonyId}_${userId}`, {
        colonyId,
        nickname: '',
        avatarUrl: null,
        bannerUrl: null,
        bannerColor: '#5c4d44',
        bio: '',
      });
    });

    registerDual(app, 'put', `${base}/:colonyId/members/me/profile`, async (req, reply) => {
      const { colonyId } = req.params as { colonyId: string };
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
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
    const callerId = requireAuthUserId(req, reply);
    if (!callerId) return;
    const { messageId } = req.params as { messageId: string };
    const { content, channelId } = (req.body as any) || {};
    const editedAt = new Date().toISOString();
    if (typeof content !== 'string') {
      return reply.status(400).send({ message: 'Konten pesan wajib berupa teks.' });
    }
    const planId = await getEffectiveUserPlan(callerId);
    const maxChars = getMaxMessageCharsForPlan(planId);
    if (content.length > maxChars) {
      return reply.status(400).send({
        message: `Pesan terlalu panjang. Maksimal ${maxChars.toLocaleString('id-ID')} karakter untuk paket Anda.`,
      });
    }

    const modCtx = await getModerationRuntimeContext(app);
    let resolvedChannelId = channelId ? String(channelId) : '';
    let ownerSenderId = '';

    try {
      const msgRows = await dbQuery<{ channel_id: string; sender_id: string }>(
        'SELECT channel_id, sender_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
        [messageId]
      );
      if (msgRows?.[0]) {
        resolvedChannelId = resolvedChannelId || String(msgRows[0].channel_id || '');
        ownerSenderId = String(msgRows[0].sender_id || '');
      }
    } catch {}

    if ((!resolvedChannelId || !ownerSenderId) && modCtx.memoryMessages) {
      for (const [chKey, list] of Object.entries(modCtx.memoryMessages)) {
        const foundMem = (list || []).find((m: any) => m?.id === messageId);
        if (foundMem) {
          resolvedChannelId = resolvedChannelId || chKey;
          ownerSenderId = ownerSenderId || String(foundMem.senderId || '');
          break;
        }
      }
    }

    if (!ownerSenderId && resolvedChannelId) {
      const kvMsgs = await kvGet<any[]>(`colony_messages_${resolvedChannelId}`, []);
      const foundKv = (Array.isArray(kvMsgs) ? kvMsgs : []).find((m: any) => m?.id === messageId);
      if (foundKv?.senderId) {
        ownerSenderId = String(foundKv.senderId);
      }
    }

    if (!ownerSenderId) {
      return reply.status(404).send({ message: 'Pesan tidak ditemukan.' });
    }
    if (ownerSenderId !== callerId) {
      return reply.status(403).send({ message: 'Anda hanya dapat mengedit pesan milik sendiri.' });
    }

    if (resolvedChannelId) {
      const chAccess = await verifyChannelAccess(modCtx, callerId, resolvedChannelId);
      if (!chAccess.ok) {
        return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
      }
      const safetyCtx = await loadColonySafetyContext(modCtx, { channelId: resolvedChannelId });
      if (safetyCtx.hubId) {
        const ownerId = safetyCtx.hubRow?.owner_id || safetyCtx.hubRow?.ownerId;
        const msgSenderRole =
          ownerId && String(ownerId) === String(callerId)
            ? 'owner'
            : modCtx.memoryHubMembers?.[safetyCtx.hubId]?.[callerId] || 'member';
        const safetyCheck = await evaluateColonySafetyContent(modCtx, {
          hubId: safetyCtx.hubId,
          channelId: resolvedChannelId,
          senderId: callerId,
          senderName: (req as any).principal?.name || 'Anggota',
          senderRole: msgSenderRole,
          content,
        });
        if (!safetyCheck.allowed) {
          return reply.status(safetyCheck.status).send({
            error: safetyCheck.error,
            rule: safetyCheck.rule,
            matchedKeyword: safetyCheck.matchedKeyword,
            message: safetyCheck.message,
          });
        }
      }
    }

    try {
      await dbQuery(
        'UPDATE anticeil_community_messages SET content = $1, updated_at = NOW() WHERE id = $2 AND sender_id = $3',
        [content, messageId, callerId]
      );
    } catch {}
    const targetCh = resolvedChannelId || channelId;
    if (targetCh) {
      const key = `colony_messages_${targetCh}`;
      const msgs = await kvGet<any[]>(key, []);
      if (Array.isArray(msgs) && msgs.length > 0) {
        await kvSet(
          key,
          msgs.map((m) => (m.id === messageId ? { ...m, content, editedAt } : m))
        );
      }
      if (modCtx.memoryMessages?.[targetCh]) {
        modCtx.memoryMessages[targetCh] = modCtx.memoryMessages[targetCh].map((m: any) =>
          m?.id === messageId ? { ...m, content, editedAt } : m
        );
      }
    }
    if ((app as any).io) {
      (app as any).io.emit('COMMUNITY_MESSAGE_UPDATED', { id: messageId, channelId: targetCh, content, editedAt });
    }
    return { success: true, id: messageId, content, editedAt };
  };

  registerDual(app, 'patch', '/v1/colony/messages/:messageId', editMessageHandler);
  registerDual(app, 'patch', '/v1/community/messages/:messageId', editMessageHandler);

  // Trust & Safety Abuse Report for unencrypted plaintext text messages (Server Text Channels, DMs, Group DMs)
  const reportMessageHandler = async (req: any, reply: any) => {
    const reporterId = requireAuthUserId(req, reply);
    if (!reporterId) return;
    const { messageId } = req.params as { messageId: string };
    const body = (req.body as any) || {};
    const reason = String(body.reason || 'Pelanggaran pedoman komunitas / Trust & Safety').slice(0, 500);
    let channelId = body.channelId || '';
    let contentSnapshot = body.content || '';
    let senderId = body.senderId || '';
    let senderName = body.senderName || '';
    let hubId = body.colonyId || body.hubId || '';
    const modCtx = await getModerationRuntimeContext(app);

    try {
      const mRows = await dbQuery<any>(
        'SELECT channel_id, sender_id, sender_name, content FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
        [messageId]
      );
      if (mRows?.[0]) {
        channelId = channelId || mRows[0].channel_id;
        senderId = senderId || mRows[0].sender_id;
        senderName = senderName || mRows[0].sender_name;
        contentSnapshot = contentSnapshot || mRows[0].content;
      }
      if (channelId && !hubId) {
        const sCtx = await loadColonySafetyContext(modCtx, { channelId });
        hubId = sCtx.hubId || '';
      }
    } catch {}

    const reporterProf = reporterId && reporterId !== 'default-user' ? await getDbUserProfile(reporterId).catch(() => null) : null;
    const reporterName = reporterProf?.name || (req as any).principal?.name || body.reporterName || reporterId;

    const reportItem = {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      messageId,
      channelId,
      hubId: hubId || 'dm',
      reporterId,
      reporterName,
      senderId,
      senderName: senderName || senderId || 'Pengirim',
      reason,
      contentSnapshot: String(contentSnapshot).slice(0, 1000),
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    const existing = await kvGet<any[]>('trust_safety_reports', []);
    await kvSet('trust_safety_reports', [reportItem, ...(Array.isArray(existing) ? existing : [])].slice(0, 500));

    if (hubId && hubId !== 'dm' && hubId !== 'anticeil') {
      await recordColonyAuditLog({
        ds: modCtx.ds,
        dbReady: modCtx.dbReady,
        app,
        memoryAuditLog: modCtx.memoryAuditLog || {},
        hubId,
        action: 'MESSAGE_REPORTED',
        actorId: reporterId,
        actorName: reporterName,
        targetId: messageId,
        targetName: senderName || messageId,
        details: { channelId, senderId, reason, contentPreview: String(contentSnapshot).slice(0, 200) },
      }).catch(() => {});

      if ((app as any).io) {
        (app as any).io.emit('COMMUNITY_SAFETY_ALERT', {
          type: 'MESSAGE_REPORTED',
          hubId,
          channelId,
          senderName: senderName || reporterName,
          matchedKeyword: reason,
          timestamp: reportItem.createdAt,
        });
        (app as any).io.emit('COMMUNITY_MOD_REPORT_CREATED', reportItem);
      }
    }
    return { success: true, report: reportItem };
  };

  registerDual(app, 'post', '/v1/colony/messages/:messageId/report', reportMessageHandler);
  registerDual(app, 'post', '/v1/messages/:messageId/report', reportMessageHandler);

  for (const repBase of ['/v1/colonies', '/v1/colony/colonies']) {
    registerDual(app, 'get', `${repBase}/:hubId/reports`, async (req, reply) => {
      const { hubId } = req.params as { hubId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'manage_messages');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const allReports = await kvGet<any[]>('trust_safety_reports', []);
      return (Array.isArray(allReports) ? allReports : []).filter((r) => r && r.hubId === hubId);
    });

    registerDual(app, 'patch', `${repBase}/:hubId/reports/:reportId`, async (req, reply) => {
      const { hubId, reportId } = req.params as { hubId: string; reportId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'manage_messages', {
        require2faCheck: true,
      });
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const body = (req.body as any) || {};
      const nextStatus = body.status === 'dismissed' ? 'dismissed' : 'resolved';
      const shouldDeleteMsg = Boolean(body.deleteMessage);
      const allReports = await kvGet<any[]>('trust_safety_reports', []);
      const idx = (Array.isArray(allReports) ? allReports : []).findIndex(
        (r) => r && r.id === reportId && r.hubId === hubId
      );
      if (idx < 0) {
        return reply.status(404).send({ error: 'REPORT_NOT_FOUND', message: 'Laporan tidak ditemukan.' });
      }
      const targetReport = allReports[idx];
      if (shouldDeleteMsg && targetReport.messageId) {
        try {
          await dbQuery('DELETE FROM anticeil_community_messages WHERE id = $1', [targetReport.messageId]);
        } catch {}
        if (targetReport.channelId && modCtx.memoryMessages?.[targetReport.channelId]) {
          modCtx.memoryMessages[targetReport.channelId] = modCtx.memoryMessages[targetReport.channelId].filter(
            (m: any) => m.id !== targetReport.messageId
          );
          if (modCtx.persistCoreStoreKv) {
            await modCtx.persistCoreStoreKv('messages', modCtx.memoryMessages).catch(() => {});
          }
        }
        (app as any).io?.emit('COMMUNITY_MESSAGE_DELETED', {
          id: targetReport.messageId,
          channelId: targetReport.channelId,
        });
      }

      const actorProf = await getDbUserProfile(perm.callerId).catch(() => null);
      const actorName = actorProf?.name || (req as any).principal?.name || perm.callerId;
      const updated = {
        ...targetReport,
        status: nextStatus,
        resolvedBy: perm.callerId,
        resolvedByName: actorName,
        resolvedAt: new Date().toISOString(),
        deletedMessage: shouldDeleteMsg,
      };
      allReports[idx] = updated;
      await kvSet('trust_safety_reports', allReports);

      await recordColonyAuditLog({
        ds: modCtx.ds,
        dbReady: modCtx.dbReady,
        app,
        memoryAuditLog: modCtx.memoryAuditLog || {},
        hubId,
        action: 'REPORT_RESOLVED',
        actorId: perm.callerId,
        actorName,
        targetId: targetReport.messageId,
        targetName: targetReport.senderName || targetReport.messageId,
        details: { reportId, status: nextStatus, deletedMessage: shouldDeleteMsg },
      }).catch(() => {});

      return { success: true, report: updated };
    });
  }

  const pollVoteHandler = async (req: any, reply: any) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { messageId } = req.params as { messageId: string };
    const { answerIds = [], channelId } = (req.body as any) || {};
    let resolvedChannelId = channelId ? String(channelId) : '';
    if (!resolvedChannelId) {
      try {
        const msgRow = await dbQuery<{ channel_id: string }>(
          'SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
          [messageId]
        );
        resolvedChannelId = String(msgRow?.[0]?.channel_id || '');
      } catch {}
    }
    if (resolvedChannelId) {
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, userId, resolvedChannelId);
      if (!access.ok) {
        return reply.status(access.status || 403).send({ error: access.error, message: access.message });
      }
    }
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

  for (const whBase of ['/v1/colonies', '/v1/colony/colonies', '/v1/hubs', '/v1/colony/hubs']) {
    registerDual(app, 'put', `${whBase}/:colonyId/webhooks/:webhookId`, async (req, reply) => {
      const { colonyId, webhookId } = req.params as { colonyId: string; webhookId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const body = (req.body as any) || {};
      const actorName = (req as any).principal?.name || 'Admin';
      const updated = await updateColonyWebhook({
        colonyId,
        webhookId,
        updates: {
          name: body.name,
          channelId: body.channelId,
          avatarUrl: body.avatarUrl,
          enabled: body.enabled,
        },
        actorName,
      });
      if (!updated) {
        return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
      }
      return updated;
    });

    registerDual(app, 'post', `${whBase}/:colonyId/webhooks/:webhookId/regenerate-token`, async (req, reply) => {
      const { colonyId, webhookId } = req.params as { colonyId: string; webhookId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const actorName = (req as any).principal?.name || 'Admin';
      const updated = await regenerateWebhookToken({ colonyId, webhookId, actorName });
      if (!updated) {
        return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
      }
      return updated;
    });
  }

  // ── 4. Threads PUT / DELETE ──
  registerDual(app, 'put', '/v1/colony/channels/:channelId/threads/:threadId', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId, threadId } = req.params as { channelId: string; threadId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const chAccess = await verifyChannelAccess(modCtx, userId, channelId);
    if (!chAccess.ok) {
      return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
    }
    const key = `colony_threads_${channelId}`;
    const list = await kvGet<any[]>(key, []);
    const targetThread = (Array.isArray(list) ? list : []).find((t) => t.id === threadId);
    const isAuthor = targetThread?.authorId && String(targetThread.authorId) === userId;
    if (!isAuthor && chAccess.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, chAccess.hubId, 'manage_messages');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
    }
    const body = (req.body as any) || {};
    const nextTitle = body.title ?? body.name ?? null;
    const nextContent = body.content ?? body.description ?? null;
    try {
      await dbQuery(
        'UPDATE anticeil_community_threads SET title = COALESCE($1, title), content = COALESCE($2, content), is_locked = COALESCE($3, is_locked), updated_at = NOW() WHERE id = $4',
        [nextTitle, nextContent, typeof body.isLocked === 'boolean' ? body.isLocked : null, threadId]
      );
    } catch {}
    const updated = (Array.isArray(list) ? list : []).map((t) =>
      t.id === threadId
        ? {
            ...t,
            ...body,
            ...(nextTitle !== null ? { title: nextTitle, name: nextTitle } : {}),
            ...(nextContent !== null ? { content: nextContent, description: nextContent } : {}),
          }
        : t
    );
    await kvSet(key, updated);
    return updated.find((t) => t.id === threadId) || { success: true, id: threadId, ...body };
  });

  registerDual(app, 'delete', '/v1/colony/channels/:channelId/threads/:threadId', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId, threadId } = req.params as { channelId: string; threadId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const chAccess = await verifyChannelAccess(modCtx, userId, channelId);
    if (!chAccess.ok) {
      return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
    }
    const key = `colony_threads_${channelId}`;
    const list = await kvGet<any[]>(key, []);
    const targetThread = (Array.isArray(list) ? list : []).find((t) => t.id === threadId);
    const isAuthor = targetThread?.authorId && String(targetThread.authorId) === userId;
    if (!isAuthor && chAccess.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, chAccess.hubId, 'manage_messages');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
    }
    try {
      await dbQuery('DELETE FROM anticeil_community_messages WHERE channel_id = $1', [threadId]);
      await dbQuery('DELETE FROM anticeil_community_threads WHERE id = $1', [threadId]);
    } catch {}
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

  registerDual(app, 'get', '/v1/colony/channels/:channelId/stage', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    return kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/start', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    if (access.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, access.hubId, 'manage_messages');
      if (!perm.ok) return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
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

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/end', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    if (access.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, access.hubId, 'manage_messages');
      if (!perm.ok) return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = { ...current, status: 'waiting', endedAt: new Date().toISOString() };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'put', '/v1/colony/channels/:channelId/stage/topic', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    if (access.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, access.hubId, 'manage_messages');
      if (!perm.ok) return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = { ...current, topic: body.topic || '' };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/hand-raise', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const isRaised = Boolean(body.isHandRaised);
    const updatedAudience = (current.audience || []).map((a: any) =>
      a.id === userId ? { ...a, isHandRaised: isRaised } : a
    );
    const updated = { ...current, audience: updatedAudience };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  // ── 6. Shop Item Update, Games, Activity Presence, Message Requests & Notifications Delete ──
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

  // ── 9. Followed Channels CRUD (Announcement Channel Cross-Posting) ──
  const listAnnouncementSourcesHandler = async () => listAnnouncementChannels();
  registerDual(app, 'get', '/v1/colony/announcement-channels', listAnnouncementSourcesHandler);
  registerDual(app, 'get', '/v1/colonies/announcement-channels', listAnnouncementSourcesHandler);

  for (const base of ['/v1/colonies', '/v1/colony/colonies']) {
    registerDual(app, 'get', `${base}/:colonyId/followed-channels`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { colonyId } = req.params as { colonyId: string };
      const channelIdFilter = (req.query as any)?.channelId ? String((req.query as any).channelId) : undefined;
      return listFollowedChannels(colonyId, channelIdFilter);
    });

    registerDual(app, 'put', `${base}/:colonyId/followed-channels/:followId`, async (req, reply) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const body = (req.body as any) || {};
      return updateFollowedChannel({
        colonyId,
        followId,
        updates: {
          targetChannelId: body.targetChannelId,
          targetChannelName: body.targetChannelName,
          enabled: body.enabled,
        },
      });
    });

    registerDual(app, 'post', `${base}/:colonyId/followed-channels/:followId/test`, async (req, reply) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const res = await testFollowedChannel({
        colonyId,
        followId,
        actorName: (req as any).principal?.name || 'Admin',
      });
      if (!res) {
        return reply.status(404).send({ error: 'Saluran yang diikuti tidak ditemukan.' });
      }
      if (!res.ok) {
        return reply.status(res.status).send({ error: res.error, message: res.message });
      }
      return res;
    });

    registerDual(app, 'delete', `${base}/:colonyId/followed-channels/:followId`, async (req, reply) => {
      const { colonyId, followId } = req.params as { colonyId: string; followId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      return unfollowChannel({ colonyId, followId });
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
    const modCtx = await getModerationRuntimeContext(app);
    const perm = await assertColonyModerationPermission(req, modCtx, targetColonyId, 'manage_colony');
    if (!perm.ok) {
      return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    try {
      return await followAnnouncementChannel({
        sourceChannelId,
        targetColonyId,
        targetChannelId,
        body,
        userId: perm.callerId,
        actorName: req.principal?.name || 'Admin',
      });
    } catch (err: any) {
      return reply.status(err?.statusCode || 403).send({ error: 'INVALID_FOLLOW_SOURCE', message: err?.message || 'Hanya saluran pengumuman publik yang dapat diikuti.' });
    }
  };
  registerDual(app, 'post', '/v1/channels/:channelId/follow', followChannelHandler);
  registerDual(app, 'post', '/v1/colony/channels/:channelId/follow', followChannelHandler);

  // ── 10. Public Colony Widget JSON API & Embed View ──
  const buildWidgetPayload = async (id: string) => {
    let h: any = null;
    try {
      const hubRows = await dbQuery(
        `SELECT id, name, invite_code, custom_invite_vanity, engagement_settings
         FROM anticeil_community_hubs WHERE id = $1 LIMIT 1`,
        [id]
      );
      if (hubRows?.[0]) h = hubRows[0];
    } catch {}

    if (!h) {
      const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
      const mem = (Array.isArray(kvHubs) ? kvHubs : []).find((item) => item?.id === id);
      if (mem) {
        h = {
          id: mem.id,
          name: mem.name,
          invite_code: mem.inviteCode || null,
          custom_invite_vanity: mem.customInviteVanity || null,
          engagement_settings: mem.engagementSettings || {},
        };
      }
    }
    if (!h) return null;

    let eng: any = {};
    try {
      eng =
        typeof h.engagement_settings === 'string'
          ? JSON.parse(h.engagement_settings)
          : h.engagement_settings || {};
    } catch {}
    if (!eng.widgetEnabled) {
      return { disabled: true, name: h.name };
    }

    let chRows: any[] = [];
    let memberIds: string[] = [];
    try {
      chRows = await dbQuery(
        `SELECT id, name, type, user_limit
         FROM anticeil_community_channels
         WHERE hub_id = $1 AND (is_private = false OR is_private IS NULL) AND (is_direct_message = false OR is_direct_message IS NULL)
         ORDER BY created_at ASC LIMIT 25`,
        [id]
      );
      const memRows = await dbQuery(
        'SELECT DISTINCT user_id FROM anticeil_community_members WHERE hub_id = $1',
        [id]
      );
      memberIds = (memRows || []).map((r: any) => String(r.user_id || '')).filter(Boolean);
    } catch {
      const kvChans = await kvGet<any[]>('colony_channels_kv', []);
      chRows = (Array.isArray(kvChans) ? kvChans : [])
        .filter((c) => (c?.hubId === id || c?.colonyId === id) && !c?.isPrivate && !c?.isDirectMessage)
        .slice(0, 25);
      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      memberIds = Object.keys(kvMem?.[id] || {});
    }

    const presenceMap = await kvGet<Record<string, { status?: string }>>('user_presence_map_kv', {});
    const onlineMembers = memberIds.filter((uid) => {
      const st = presenceMap?.[uid]?.status;
      return !st || (st !== 'offline' && st !== 'invisible');
    });
    const presenceCount = onlineMembers.length;

    const code = h.custom_invite_vanity || h.invite_code || null;
    return {
      id: h.id,
      name: h.name,
      instant_invite: code ? `/invite/${code}` : null,
      presence_count: presenceCount,
      total_members: memberIds.length,
      channels: (chRows || []).map((c: any, i: number) => ({
        id: c.id,
        name: c.name,
        type: c.type || 'text',
        position: i,
      })),
    };
  };

  const widgetJsonHandler = async (req: any, reply: any) => {
    const { id } = req.params as { id: string };
    const data = await buildWidgetPayload(id);
    if (!data) return reply.status(404).send({ error: 'Colony not found' });
    if ((data as any).disabled) return reply.status(403).send({ error: 'Widget Disabled' });
    return data;
  };
  registerDual(app, 'get', '/v1/colonies/:id/widget.json', widgetJsonHandler);
  registerDual(app, 'get', '/v1/colony/colonies/:id/widget.json', widgetJsonHandler);
  app.get('/api/guilds/:id/widget.json', widgetJsonHandler);

  const activityFeedHandler = async (req: any, reply: any) => {
    const { id } = req.params as { id: string };
    let eng: any = {};
    let memberIds: Array<{ id: string; name?: string; avatar?: string | null }> = [];
    let hubFound = false;

    try {
      const hubRows = await dbQuery(
        'SELECT id, owner_id, engagement_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [id]
      );
      if (hubRows?.[0]) {
        hubFound = true;
        const raw = hubRows[0].engagement_settings;
        eng = typeof raw === 'string' ? JSON.parse(raw) : raw || {};
        if (eng.activityFeedEnabled === false) {
          return { enabled: false, colonyId: id, items: [] };
        }
        const mRows = await dbQuery(
          `SELECT m.user_id,
              COALESCE(NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''), ui.email, 'Anggota') AS display_name,
              ui."imageUrl" AS avatar
           FROM anticeil_community_members m
           LEFT JOIN "user" u ON u.id = m.user_id
           LEFT JOIN "user_identity" ui ON ui.id = u."identityId"
           WHERE m.hub_id = $1`,
          [id]
        );
        memberIds = (mRows || []).map((r: any) => ({
          id: String(r.user_id),
          name: r.display_name || 'Anggota',
          avatar: r.avatar || null,
        }));
      }
    } catch {}

    if (!hubFound) {
      const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
      const memHub = (Array.isArray(kvHubs) ? kvHubs : []).find((h) => h?.id === id);
      if (!memHub) {
        return reply.status(404).send({ error: 'Colony not found', enabled: false, items: [] });
      }
      eng = memHub.engagementSettings || {};
      if (eng.activityFeedEnabled === false) {
        return { enabled: false, colonyId: id, items: [] };
      }
      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      const uids = new Set<string>(Object.keys(kvMem?.[id] || {}));
      if (memHub.ownerId) uids.add(String(memHub.ownerId));
      memberIds = Array.from(uids).map((uid) => ({ id: uid }));
    }

    const totalMembers = Math.max(memberIds.length, 1);
    const items: any[] = [];
    for (const member of memberIds.slice(0, 60)) {
      const uid = member.id;
      if (!uid || uid === 'default-user') continue;
      const liveAct = await kvGet<any>(`community_user_activity_${uid}`, null);
      if (!liveAct || liveAct.hiddenByPrivacy || !liveAct.title) continue;

      const { privacy, activityPrivacy } = await getUserPrivacyAndActivitySettings(uid);
      if (activityPrivacy.shareMyActivity === false || privacy.showProfileActivity === false) continue;
      const explicitColony = activityPrivacy.colonyPrivacyMap?.[id];
      if (explicitColony === false) continue;
      if (explicitColony !== true) {
        if (activityPrivacy.shareServerScope === 'none') continue;
        if (activityPrivacy.shareServerScope === 'small' && totalMembers > 200) continue;
      }

      const dbProf = member.name ? null : await getDbUserProfile(uid).catch(() => null);
      items.push({
        userId: uid,
        userName: member.name || dbProf?.name || 'Anggota',
        userAvatar: member.avatar || (dbProf as any)?.avatar || null,
        appId: liveAct.appId || null,
        title: String(liveAct.title),
        subtitle: String(liveAct.subtitle || ''),
        icon: String(liveAct.icon || '🎮'),
        type: String(liveAct.type || 'app'),
        startedAt: liveAct.startedAt || null,
      });
    }

    items.sort((a, b) => String(b.startedAt || '').localeCompare(String(a.startedAt || '')));
    return {
      enabled: true,
      colonyId: id,
      items,
    };
  };
  registerDual(app, 'get', '/v1/colonies/:id/activity-feed', activityFeedHandler);
  registerDual(app, 'get', '/v1/colony/colonies/:id/activity-feed', activityFeedHandler);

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
    const safeInviteHref =
      data.instant_invite && /^https?:\/\//i.test(String(data.instant_invite))
        ? String(data.instant_invite).replace(/[<>"']/g, '')
        : '';
    return reply.type('text/html').send(
      `<!doctype html><html><body style="font-family:system-ui;background:${bg};color:${fg};margin:0;padding:16px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><strong style="font-size:15px;">${String(data.name).replace(/[<>&"]/g, '')}</strong><span style="font-size:11px;opacity:.75;">${data.presence_count} members</span></div><ul style="list-style:none;padding:0;margin:0 0 12px 0;">${channelsHtml}</ul>${safeInviteHref ? `<a href="${safeInviteHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 14px;border:1px solid rgba(128,128,128,0.4);border-radius:8px;color:${fg};text-decoration:none;font-size:12px;font-weight:600;">Join Colony</a>` : ''}</body></html>`
    );
  });

  // ── 11. User Account Standing & Security Posture ──
  registerDual(app, 'get', '/v1/users/me/standing', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    let userRow: any = null;
    let activeBans: any[] = [];
    try {
      const uRows = await dbQuery(
        'SELECT id, status, created FROM "user" WHERE id = $1 LIMIT 1',
        [userId]
      );
      if (uRows && uRows[0]) userRow = uRows[0];
    } catch {}
    if (!userRow) {
      const kvProf = await kvGet<any>(`user_profile_kv_${userId}`, null);
      if (kvProf?.accountStatus) userRow = { id: userId, status: kvProf.accountStatus };
    }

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
    } catch {
      const kvBansMap = await kvGet<Record<string, any[]>>('colony_bans_kv', {});
      const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
      for (const [hid, bList] of Object.entries(kvBansMap || {})) {
        for (const b of Array.isArray(bList) ? bList : []) {
          if (b?.userId === userId) {
            const hName = (Array.isArray(kvHubs) ? kvHubs : []).find((h) => h?.id === hid)?.name || hid;
            activeBans.push({
              id: b.id,
              hub_id: hid,
              colony_name: hName,
              reason: b.reason,
              created_at: b.createdAt,
            });
          }
        }
      }
    }

    const tfaStatus = await kvGet<any>(`user_2fa_status_${userId}`, { isEnabled: false });
    const statusStr = String(userRow?.status || 'ACTIVE').toLowerCase();

    let level: 'all_good' | 'limited' | 'very_limited' | 'at_risk' | 'suspended' = 'all_good';
    if (statusStr === 'suspended' || statusStr === 'disabled' || statusStr === 'inactive') {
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

  // ── 12. Family Center CRUD moved to server/src/features/family/family.routes.ts ──

  // ── 13. Per-User Authorized OAuth Apps ──
  registerDual(app, 'get', '/v1/users/me/authorized-apps', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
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

  // ── 14. Fullstack Channel Kanban Board ──
  for (const chPath of ['/v1/channels/:channelId/kanban', '/v1/colony/channels/:channelId/kanban']) {
    registerDual(app, 'get', chPath, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = req.params as { channelId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, userId, channelId);
      if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
      const cards = await kvGet<any[]>(`channel_kanban_${channelId}`, []);
      return { channelId, cards: Array.isArray(cards) ? cards : [] };
    });

    registerDual(app, 'put', chPath, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = req.params as { channelId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, userId, channelId);
      if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
      const body = (req.body as any) || {};
      const cards = Array.isArray(body.cards) ? body.cards : Array.isArray(body) ? body : [];
      await kvSet(`channel_kanban_${channelId}`, cards);
      try {
        (app as any).io?.emit('COMMUNITY_KANBAN_UPDATED', { channelId, cards });
      } catch {}
      return { success: true, channelId, cards };
    });
  }

  // ── 15. Personal Note About Another User ──
  for (const notePath of ['/v1/users/:targetUserId/note', '/v1/colony/users/:targetUserId/note']) {
    registerDual(app, 'get', notePath, async (req, reply) => {
      const me = requireAuthUserId(req, reply);
      if (!me) return;
      const { targetUserId } = req.params as { targetUserId: string };
      const saved = await kvGet<{ note?: string; updatedAt?: string }>(`user_note_${me}_${targetUserId}`, { note: '' });
      return { targetUserId, note: saved?.note || '', updatedAt: saved?.updatedAt || null };
    });

    registerDual(app, 'put', notePath, async (req, reply) => {
      const { targetUserId } = req.params as { targetUserId: string };
      const me = getReqUserId(req);
      if (!me || me === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
      const note = String((req.body as any)?.note || '').slice(0, 500);
      const payload = { targetUserId, note, updatedAt: new Date().toISOString() };
      await kvSet(`user_note_${me}_${targetUserId}`, payload);
      return { success: true, ...payload };
    });
  }

  // ── 16. Colony Member Nickname & Prune ──
  for (const nickPath of ['/v1/colonies/:hubId/members/:userId/nickname', '/v1/colony/colonies/:hubId/members/:userId/nickname']) {
    registerDual(app, 'put', nickPath, async (req, reply) => {
      const { hubId, userId } = req.params as { hubId: string; userId: string };
      const callerId = getReqUserId(req);
      if (!callerId || callerId === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
      const modCtx = await getModerationRuntimeContext(app);
      if (userId !== callerId) {
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'kick_members');
        if (!perm.ok) {
          return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
      }
      const nickname = String((req.body as any)?.nickname || '').trim().slice(0, 64);

      try {
        await dbQuery(
          'UPDATE anticeil_community_members SET nickname = $1 WHERE hub_id = $2 AND user_id = $3',
          [nickname || null, hubId, userId]
        );
      } catch {}

      const profKey = `colony_member_profile_${hubId}_${userId}`;
      const existing = await kvGet<any>(profKey, {});
      await kvSet(profKey, { ...existing, nickname: nickname || null, updatedAt: new Date().toISOString() });
      const actorProf = await getDbUserProfile(callerId).catch(() => null);
      await recordColonyAuditLog({
        ds: modCtx.ds,
        dbReady: modCtx.dbReady,
        app,
        memoryAuditLog: modCtx.memoryAuditLog || {},
        hubId,
        action: 'MEMBER_NICKNAME_UPDATE',
        actorId: callerId,
        actorName: actorProf?.name || (req as any).principal?.name || callerId,
        targetId: userId,
        targetName: nickname || userId,
        details: { nickname: nickname || '(dihapus)' },
      }).catch(() => {});

      try {
        (app as any).io?.emit('COMMUNITY_MEMBER_NICKNAME_UPDATED', { hubId, userId, nickname });
      } catch {}
      return { success: true, hubId, userId, nickname };
    });
  }

  for (const prunePath of ['/v1/colonies/:hubId/members/prune', '/v1/colony/colonies/:hubId/members/prune']) {
    registerDual(app, 'post', prunePath, async (req, reply) => {
      const { hubId } = req.params as { hubId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'kick_members', {
        require2faCheck: true,
      });
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const callerId = perm.callerId;
      const body = (req.body as any) || {};
      const days = Math.max(1, Math.min(90, Number(body.days || 7)));
      const dryRun = Boolean(body.dryRun);
      const roleFilter = Array.isArray(body.roleIds) ? body.roleIds : [];

      const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
      let candidateIds: string[] = [];

      try {
        const rows = await dbQuery<any>(
          `SELECT user_id, role, joined_at FROM anticeil_community_members
           WHERE hub_id = $1 AND role != 'owner' AND joined_at < $2`,
          [hubId, cutoff]
        );
        candidateIds = (rows || [])
          .filter((r: any) => roleFilter.length === 0 || roleFilter.includes(r.role))
          .map((r: any) => String(r.user_id));
      } catch {}

      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      const memEntries = kvMem?.[hubId] || modCtx.memoryHubMembers?.[hubId] || {};
      if (candidateIds.length === 0) {
        candidateIds = Object.entries(memEntries)
          .filter(([uid, role]) => {
            if (role === 'owner' || uid === callerId) return false;
            return roleFilter.length === 0 || roleFilter.includes(role);
          })
          .map(([uid]) => uid);
      }

      if (!dryRun && candidateIds.length > 0) {
        try {
          await dbQuery(
            'DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) AND role != $3',
            [hubId, candidateIds, 'owner']
          );
        } catch {}
        if (modCtx.memoryHubMembers?.[hubId]) {
          for (const uid of candidateIds) delete modCtx.memoryHubMembers[hubId][uid];
        }
        if (kvMem[hubId]) {
          for (const uid of candidateIds) delete kvMem[hubId][uid];
          await kvSet('colony_members_kv', kvMem);
        }
        const actorProf = await getDbUserProfile(callerId).catch(() => null);
        await recordColonyAuditLog({
          ds: modCtx.ds,
          dbReady: modCtx.dbReady,
          app,
          memoryAuditLog: modCtx.memoryAuditLog || {},
          hubId,
          action: 'MEMBER_PRUNE',
          actorId: callerId,
          actorName: actorProf?.name || (req as any).principal?.name || callerId,
          targetName: `${candidateIds.length} anggota`,
          details: { days, prunedCount: candidateIds.length, prunedUserIds: candidateIds },
        }).catch(() => {});
        for (const uid of candidateIds) {
          try {
            (app as any).io?.emit('COMMUNITY_MEMBER_KICKED', { hubId, userId: uid });
          } catch {}
        }
      }

      return { success: true, dryRun, days, prunedCount: candidateIds.length, prunedUserIds: candidateIds };
    });
  }

  // ── 17. Real Server Slash Command Execution & Soundboard Voice Broadcast ──
  registerDual(app, 'post', '/v1/community/slash-command', async (req, reply) => {
    const callerId = requireAuthUserId(req, reply);
    if (!callerId) return;
    const body = (req.body as any) || {};
    const command = String(body.command || '').trim();
    const channelId = String(body.channelId || '');
    const colonyId = body.colonyId ? String(body.colonyId) : null;
    if (!command.startsWith('/')) {
      return reply.status(400).send({ message: 'Format perintah slash tidak valid' });
    }
    const modCtx = await getModerationRuntimeContext(app);
    if (channelId) {
      const chAccess = await verifyChannelAccess(modCtx, callerId, channelId);
      if (!chAccess.ok) {
        return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
      }
    }
    const [cmdWord, ...restArgs] = command.slice(1).trim().split(/\s+/);
    const cmd = (cmdWord || '').toLowerCase();
    const argText = restArgs.join(' ');
    const callerProfile = await getDbUserProfile(callerId).catch(() => null);
    const callerKv = await kvGet<any>(`user_profile_kv_${callerId}`, null);
    const callerName = callerProfile?.name || callerKv?.displayName || 'Moderator';

    if (cmd === 'warn' || cmd === 'carl-bot') {
      if (!colonyId || colonyId === 'anticeil') {
        return reply.status(403).send({ error: 'FORBIDDEN', message: 'Perintah moderasi hanya tersedia di dalam Colony yang Anda kelola.' });
      }
      const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'kick_members', {
        targetUserId: body.targetUserId ? String(body.targetUserId) : null,
      });
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const targetToken = restArgs[0] || '@anggota';
      const reason = restArgs.slice(1).join(' ') || 'Peringatan moderator';
      if (colonyId && colonyId !== 'anticeil') {
        await recordColonyAuditLog({
          ds: null,
          dbReady: false,
          app,
          memoryAuditLog: {},
          hubId: colonyId,
          action: 'MODERATOR_WARN',
          actorId: callerId,
          actorName: callerName,
          targetName: targetToken,
          details: { reason, channelId },
        }).catch(() => {});
      }
      if (body.targetUserId) {
        await dispatchUserNotifications({
          ds: null,
          dbReady: false,
          app,
          recipientIds: [String(body.targetUserId)],
          actorId: callerId,
          actorName: callerName,
          type: 'system',
          title: 'Peringatan Moderator',
          summary: `${callerName} memberikan peringatan: "${reason}"`,
          channelId,
          colonyId,
        }).catch(() => {});
      }
      return {
        executed: true,
        command: cmd,
        replyContent: `🛡️ Peringatan tercatat untuk **${targetToken}**: ${reason}`,
      };
    }

    if (cmd === 'play' || cmd === 'sound') {
      const soundName = argText || 'Sound Effect';
      try {
        (app as any).io?.emit('COMMUNITY_SOUNDBOARD_PLAY', {
          hubId: colonyId,
          channelId,
          soundId: `cmd_${cmd}`,
          name: soundName,
          soundType: 'ding',
          volume: 0.8,
          playedBy: callerName,
        });
      } catch {}
      return {
        executed: true,
        command: cmd,
        replyContent: `🎵 Memutar suara **"${soundName}"** di saluran aktif.`,
      };
    }

    if (cmd === 'poll') {
      const question = argText || 'Setuju dengan usulan ini?';
      return {
        executed: true,
        command: cmd,
        replyContent: `📊 Polling dibuat: **${question}**`,
      };
    }

    return {
      executed: true,
      command: cmd,
      replyContent: `Perintah \`/${cmd}\` dikirim${argText ? ` (${argText})` : ''}.`,
    };
  });

  registerDual(app, 'post', '/v1/channels/:channelId/soundboard', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const chAccess = await verifyChannelAccess(modCtx, userId, channelId);
    if (!chAccess.ok) {
      return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
    }
    const body = (req.body as any) || {};
    const payload = {
      channelId,
      hubId: chAccess.hubId || body.hubId || null,
      soundId: body.soundId || `sb_${Date.now()}`,
      name: body.name || 'Sound',
      emoji: body.emoji || '🔊',
      soundType: body.soundType || 'ding',
      url: body.url || null,
      volume: typeof body.volume === 'number' ? body.volume : 0.85,
      playedBy: userId,
      playedAt: new Date().toISOString(),
    };
    try {
      (app as any).io?.emit('COMMUNITY_SOUNDBOARD_PLAY', payload);
    } catch {}
    return { success: true, ...payload };
  });

  // ── 18. AI Daily Credits & Atlas Workspace Cross-Device Sync ──
  registerDual(app, 'get', '/v1/users/me/ai-credits', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const plan = await getEffectiveUserPlan(userId).catch(() => 'free');
    const maxDailyCredits = getDailyAiCreditsLimitForPlan(plan);
    const isUnlimited = plan === 'royal_enterprise';
    const proModelsUnlocked = hasProAiModelAccess(plan);
    const saved = await kvGet<{ dateKey?: string; used?: number }>(`ai_credits_${userId}`, { dateKey: todayKey, used: 0 });
    const usedToday = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;
    const bal = await loadUserDewBalance(userId).catch(() => null);
    return {
      plan,
      dateKey: todayKey,
      usedToday,
      maxDailyCredits,
      remainingCredits: isUnlimited ? 999999 : Math.max(0, maxDailyCredits - usedToday),
      isUnlimited,
      proModelsUnlocked,
      dewBalance: bal?.paidDew ?? 0,
      seasonalDew: bal?.seasonalDew ?? 0,
      totalDew: bal?.dew ?? 0,
      seasonKey: bal?.seasonKey,
      seasonLabel: bal?.seasonLabel,
      seasonEndsAt: bal?.seasonEndsAt,
    };
  });

  registerDual(app, 'post', '/v1/users/me/ai-credits/consume', async (req, reply) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
    const body = (req.body as any) || {};
    const rawAmount = Number(body.amount);
    const amount = Number.isFinite(rawAmount) ? Math.min(100, Math.max(1, Math.floor(rawAmount))) : 1;
    const result = await consumeAiCredits({
      userId,
      amount,
      modelId: typeof body.modelId === 'string' ? body.modelId : '',
      usingOwnApiKey: Boolean(body.usingOwnApiKey),
    });
    return reply.status(result.ok ? 200 : result.status).send(result.payload);
  });

  registerDual(app, 'post', '/v1/atlas/ai/chat', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body as any) || {};
    const modelId = String(body.model || '').trim();
    if (!modelId) return reply.status(400).send({ error: 'MODEL_REQUIRED', message: 'Model AI wajib dipilih.' });
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) return reply.status(400).send({ error: 'MESSAGES_REQUIRED', message: 'Pesan tidak boleh kosong.' });
    const omnirouteKey = env.ai.omnirouteApiKey();
    if (!omnirouteKey) {
      return reply.status(503).send({ error: 'AI_NOT_CONFIGURED', message: 'Layanan AI belum dikonfigurasi oleh admin.' });
    }

    const credit = await consumeAiCredits({ userId, amount: 1, modelId, usingOwnApiKey: false });
    if (!credit.ok) return reply.status(credit.status).send(credit.payload);

    const tools = Array.isArray(body.tools) ? body.tools : undefined;
    const temperature = typeof body.temperature === 'number' ? Math.max(0, Math.min(2, body.temperature)) : 0.2;

    try {
      const upstream = await fetch(`${env.ai.omnirouteBaseUrl()}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${omnirouteKey}`,
          'HTTP-Referer': env.frontendUrl,
          'X-Title': 'Anticeil Atlas Agent',
        },
        body: JSON.stringify({
          model: modelId,
          messages,
          ...(tools && tools.length > 0 ? { tools, tool_choice: body.tool_choice || 'auto' } : {}),
          temperature,
        }),
      });
      const data = await upstream.json().catch(() => ({}));
      return reply.status(upstream.status).send(data);
    } catch {
      return reply.status(502).send({ error: 'AI_UPSTREAM_UNREACHABLE', message: 'Gagal menghubungi layanan AI.' });
    }
  });

  registerDual(app, 'get', '/v1/users/me/atlas-workspace', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    return kvGet(`atlas_workspace_${userId}`, {
      projects: [],
      enabledSkills: [],
      pinnedProjects: {},
      sessionProjects: {},
    });
  });

  registerDual(app, 'put', '/v1/users/me/atlas-workspace', async (req, reply) => {
    const userId = getReqUserId(req);
    if (!userId || userId === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
    const current = await kvGet<any>(`atlas_workspace_${userId}`, {});
    const body = (req.body as any) || {};
    const next = {
      projects: Array.isArray(body.projects) ? body.projects : current.projects || [],
      enabledSkills: Array.isArray(body.enabledSkills) ? body.enabledSkills : current.enabledSkills || [],
      pinnedProjects: body.pinnedProjects && typeof body.pinnedProjects === 'object' ? body.pinnedProjects : current.pinnedProjects || {},
      sessionProjects: body.sessionProjects && typeof body.sessionProjects === 'object' ? body.sessionProjects : current.sessionProjects || {},
      updatedAt: new Date().toISOString(),
    };
    await kvSet(`atlas_workspace_${userId}`, next);
    return { success: true, ...next };
  });

  // ── 19. Shop Item Gifting & Billing Enterprise Inquiry ──
  for (const giftPath of ['/v1/community/shop/gift', '/v1/colony/shop/gift']) {
    registerDual(app, 'post', giftPath, async (req, reply) => {
      const senderId = getReqUserId(req);
      if (!senderId || senderId === 'default-user') {
        return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan untuk mengirim hadiah.' });
      }
      const { itemId, recipientId, note = '' } = (req.body as any) || {};
      if (!itemId || !recipientId) {
        return reply.status(400).send({ message: 'Item dan penerima hadiah wajib diisi.' });
      }
      if (String(recipientId) === senderId) {
        return reply.status(400).send({ message: 'Tidak dapat mengirim hadiah ke diri sendiri.' });
      }

      const item = await resolveShopItemById(itemId);
      if (!item) {
        return reply.status(404).send({ message: 'Item toko tidak ditemukan.' });
      }

      const costDew = Number(item.priceDew ?? item.priceOrbs ?? 0);
      if (!Number.isFinite(costDew) || costDew <= 0 || item.allowDew === false) {
        return reply.status(400).send({
          error: 'DEW_GIFT_UNAVAILABLE',
          message: 'Item ini hanya tersedia untuk pembelian IDR atau tidak dapat dihadiahkan dengan Dew.',
        });
      }
      return withGiftBalanceLock(senderId, async () => {
        const spend = await spendPaidDew(senderId, costDew);
        if (!spend.ok) {
          return reply.status(400).send({
            error: 'INSUFFICIENT_DEW',
            message: spend.seasonalDewOnly
              ? `Kirim hadiah Toko memakai Dew Permanen (${spend.balance.paidDew} DEW, dibutuhkan ${costDew} DEW). Dew Musiman hanya untuk belanja pribadi.`
              : `Saldo Dew Permanen tidak cukup (${spend.balance.paidDew} DEW, dibutuhkan ${costDew} DEW).`,
          });
        }

        const orderId = `GFT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const creditResult = await creditShopItemPurchase({
          targetUserId: String(recipientId),
          itemId,
          orderId,
          gateway: 'dew_gift',
        });
        if (creditResult.alreadyOwned) {
          await creditPaidDew(senderId, costDew);
          return reply.status(409).send({ message: 'Penerima sudah memiliki item ini di inventarisnya.' });
        }

        const senderProf = await getDbUserProfile(senderId).catch(() => null);
        const senderKv = await kvGet<any>(`user_profile_kv_${senderId}`, null);
        const senderName = senderProf?.name || senderKv?.displayName || 'Teman Anticeil';

        const giftRecord = {
          id: orderId,
          type: 'shop_item',
          itemId: item.id,
          title: item.name,
          senderUserId: senderId,
          senderName,
          recipientUserId: String(recipientId),
          note: String(note || '').slice(0, 200),
          createdAt: new Date().toISOString(),
        };
        const gKey = `billing_gifts_${recipientId}`;
        const existingGifts = await kvGet<any[]>(gKey, []);
        await kvSet(gKey, [giftRecord, ...(Array.isArray(existingGifts) ? existingGifts : [])].slice(0, 50));

        await dispatchUserNotifications({
          ds: null,
          dbReady: false,
          app,
          recipientIds: [String(recipientId)],
          actorId: senderId,
          actorName: senderName,
          actorAvatar: (senderProf as any)?.avatar || senderKv?.avatarUrl || null,
          type: 'activity',
          title: `Hadiah Toko dari ${senderName}`,
          summary: `${senderName} mengirimkan hadiah "${item.name}"${note ? ` dengan catatan: "${note}"` : '!'}`,
        }).catch(() => {});

        return {
          success: true,
          gift: giftRecord,
          item: creditResult.item || item,
          remainingDew: spend.balance.paidDew,
          newBalance: spend.balance,
        };
      });
    });
  }

  registerDual(app, 'post', '/v1/billing/enterprise-inquiry', async (req, reply) => {
    const userId = getReqUserId(req);
    const body = (req.body as any) || {};
    const companyName = String(body.companyName || '').trim();
    const contactEmail = String(body.email || '').trim();
    if (!companyName || !contactEmail) {
      return reply.status(400).send({ message: 'Nama organisasi dan email kontak wajib diisi.' });
    }
    const inquiry = {
      id: `ent_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      userId,
      companyName,
      email: contactEmail,
      seats: Math.max(1, Number(body.seats || 25)),
      notes: String(body.notes || '').slice(0, 1000),
      status: 'submitted',
      createdAt: new Date().toISOString(),
    };
    const allInquiries = await kvGet<any[]>('billing_enterprise_inquiries', []);
    await kvSet('billing_enterprise_inquiries', [inquiry, ...(Array.isArray(allInquiries) ? allInquiries : [])].slice(0, 200));
    return { success: true, inquiryId: inquiry.id, inquiry };
  });
};
