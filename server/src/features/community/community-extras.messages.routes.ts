import type { FastifyInstance } from 'fastify';
import { dbQuery, getDbUserProfile, kvGet, kvSet, requireAuthUserId } from '../../infrastructure/db';
import { getEffectiveUserPlan, getMaxMessageCharsForPlan } from '../billing/order.service';
import { registerDual } from './community-extras.shared';
import {
  assertColonyModerationPermission,
  evaluateColonySafetyContent,
  getModerationRuntimeContext,
  loadColonySafetyContext,
  verifyChannelAccess,
} from './moderation.service';
import { recordColonyAuditLog } from './notifications-audit.service';
import { regenerateWebhookToken, updateColonyWebhook } from './integrations.service';

export function registerMessageRoutes(app: FastifyInstance) {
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
}
