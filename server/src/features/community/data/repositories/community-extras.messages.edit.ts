import type { FastifyInstance } from 'fastify';
import { dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, getMaxMessageCharsForPlan } from '../../../billing/data/repositories/order.service';
import { registerDual } from './community-extras.shared';
import {
  evaluateColonySafetyContent,
  getModerationRuntimeContext,
  loadColonySafetyContext,
  verifyChannelAccess,
} from './moderation.service';

export function registerMessageEditRoutes(app: FastifyInstance): void {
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
}
