import type { FastifyInstance } from 'fastify';
import { dbQuery, getDbUserProfile, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from './community-extras.shared';
import {
  assertColonyModerationPermission,
  getModerationRuntimeContext,
  loadColonySafetyContext,
} from './moderation.service';
import { recordColonyAuditLog } from './notifications-audit.service';

export function registerMessageReportRoutes(app: FastifyInstance): void {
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
}
