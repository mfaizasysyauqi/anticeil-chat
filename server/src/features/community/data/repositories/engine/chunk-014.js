"use strict";
const { getEffectiveUserPlan } = require("../../../../billing/data/repositories/order.service");
const { dispatchUserNotifications, resolveActorIdentity } = require("../notifications-audit.service");
const { loadColonySafetyContext, getActiveMemberTimeout, verifyChannelAccess } = require("../moderation.service");
const { persistCoreStoreKv } = require("../kv-parity.service");

function registerChunk014(app, __engineCtx) {
const toggleReactionHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const { emoji, isSuper } = req.body || {};
        const superMode = Boolean(isSuper);
        if (superMode) {
            const plan = await getEffectiveUserPlan(userId);
            if (plan === 'free') {
                return reply.status(403).send({
                    error: 'SUPER_REACTION_REQUIRES_PAID',
                    message: 'Super Reactions tersedia untuk pelanggan Pollen, Nectar, dan Royal Enterprise.',
                });
            }
        }
        let reactions = {};
        let superReactions = {};
        let channelId = null;
        let msgSenderId = null;
        let msgContent = '';
        let addedReaction = false;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const found = await ds.query('SELECT channel_id, reactions, super_reactions, sender_id, content FROM anticeil_community_messages WHERE id = $1', [id]);
                if (found && found[0]) {
                    channelId = found[0].channel_id;
                    msgSenderId = found[0].sender_id || null;
                    msgContent = found[0].content || '';
                    const raw = found[0].reactions;
                    reactions = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
                    const rawSuper = found[0].super_reactions;
                    superReactions = typeof rawSuper === 'string' ? JSON.parse(rawSuper || '{}') : (rawSuper || {});
                }
            } catch (e) {}
        }
        if (!channelId) {
            for (const ch in __engineCtx.memoryMessages) {
                const msg = __engineCtx.memoryMessages[ch].find(m => m.id === id);
                if (msg) {
                    channelId = ch;
                    break;
                }
            }
        }
        if (channelId) {
            const acc = await verifyChannelAccess(__engineCtx.buildModerationCtx(ds), userId, channelId);
            if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
        }
        if (!channelId) {
            for (const ch in __engineCtx.memoryMessages) {
                const msg = __engineCtx.memoryMessages[ch].find(m => m.id === id);
                if (msg) {
                    channelId = ch;
                    msgSenderId = msg.senderId || msgSenderId;
                    msgContent = msg.content || msgContent;
                    reactions = { ...(msg.reactions || {}) };
                    superReactions = { ...(msg.superReactions || {}) };
                    break;
                }
            }
        }
        if (channelId) {
            const modCtx = __engineCtx.buildModerationCtx(ds);
            const safetyCtx = await loadColonySafetyContext(modCtx, { channelId });
            if (safetyCtx.hubId) {
                const activeTimeout = await getActiveMemberTimeout(modCtx, safetyCtx.hubId, userId);
                if (activeTimeout) {
                    return reply.status(403).send({
                        error: 'USER_TIMED_OUT',
                        message: `Anda tidak dapat memberikan reaksi karena sedang dalam timeout hingga ${new Date(activeTimeout.until).toLocaleString('id-ID')}.`,
                    });
                }
            }
        }
        if (emoji) {
            const targetBucket = superMode ? superReactions : reactions;
            const list = targetBucket[emoji] || [];
            if (list.includes(userId)) {
                targetBucket[emoji] = list.filter(u => u !== userId);
                if (targetBucket[emoji].length === 0) delete targetBucket[emoji];
            } else {
                targetBucket[emoji] = [...list, userId];
                addedReaction = true;
            }
        }
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('UPDATE anticeil_community_messages SET reactions = $1, super_reactions = $2 WHERE id = $3', [
                    JSON.stringify(reactions),
                    JSON.stringify(superReactions),
                    id,
                ]);
            } catch (e) {}
        }
        if (channelId && __engineCtx.memoryMessages[channelId]) {
            const msg = __engineCtx.memoryMessages[channelId].find(m => m.id === id);
            if (msg) {
                msg.reactions = reactions;
                msg.superReactions = superReactions;
            }
            await persistCoreStoreKv('messages', __engineCtx.memoryMessages);
        }
        if (app.io) {
            app.io.emit('COMMUNITY_REACTION_UPDATED', { id, channelId, reactions, superReactions });
        }
        if (addedReaction && emoji && msgSenderId && msgSenderId !== userId) {
            try {
                const reactor = await resolveActorIdentity({
                    req,
                    ds,
                    dbReady: __engineCtx.dbReady,
                    getDbUserProfile: __engineCtx.getDbUserProfile,
                    getReqUserId: __engineCtx.getReqUserId,
                    fallbackName: req.body?.userName || 'Anggota',
                });
                const meta = await __engineCtx.resolveChannelMeta(ds, channelId);
                await dispatchUserNotifications({
                    ds,
                    dbReady: __engineCtx.dbReady,
                    app,
                    recipientIds: [msgSenderId],
                    actorId: reactor.actorId || userId,
                    actorName: reactor.actorName,
                    actorAvatar: reactor.actorAvatar,
                    type: 'reaction',
                    title: `Reaksi ${emoji} di #${meta.channelName}`,
                    summary: `${reactor.actorName} bereaksi ${emoji} pada pesan Anda: "${String(msgContent || '[Lampiran]').slice(0, 70)}"`,
                    channelId,
                    channelName: meta.channelName,
                    colonyId: meta.hubId === 'anticeil' ? null : meta.hubId,
                    hubName: meta.hubName,
                    messageId: id,
                    messageOwnerId: msgSenderId,
                    isMention: false,
                });
            } catch (e) {}
        }
        return { id, channelId, reactions, superReactions };
    };
const getPinsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const access = await __engineCtx.requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_messages WHERE channel_id = $1 AND is_pinned = true ORDER BY pinned_at DESC LIMIT 50',
                    [channelId]
                );
                return (rows || []).map(r => ({
                    id: r.id,
                    channelId: r.channel_id,
                    senderId: r.sender_id,
                    senderName: r.sender_name,
                    senderEmail: r.sender_email,
                    senderAvatar: r.sender_avatar || null,
                    senderRole: r.sender_role || 'member',
                    content: r.content,
                    createdAt: (r.created_at instanceof Date) ? r.created_at.toISOString() : String(r.created_at),
                    attachments: typeof r.attachments === 'string' ? JSON.parse(r.attachments || '[]') : (r.attachments || []),
                    reactions: typeof r.reactions === 'string' ? JSON.parse(r.reactions || '{}') : (r.reactions || {}),
                    superReactions: typeof r.super_reactions === 'string' ? JSON.parse(r.super_reactions || '{}') : (r.super_reactions || {}),
                    isPinned: true,
                    pinnedAt: r.pinned_at ? ((r.pinned_at instanceof Date) ? r.pinned_at.toISOString() : String(r.pinned_at)) : null,
                    pinnedBy: r.pinned_by || null,
                    replyTo: typeof r.reply_to === 'string' ? JSON.parse(r.reply_to || 'null') : (r.reply_to || null),
                    crosspostSource: typeof r.crosspost_source === 'string' ? JSON.parse(r.crosspost_source || 'null') : (r.crosspost_source || null)
                }));
            } catch (e) {}
        }
        const memList = __engineCtx.memoryMessages[channelId] || [];
        return memList.filter(m => m.isPinned);
    };
const togglePinHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const { id, messageId, channelId: paramChannelId } = req.params;
        const targetId = id || messageId || req.body?.messageId;
        const body = req.body || {};
        const userName = body.userName || req.principal?.name || 'Admin';
        const channelId = body.channelId || paramChannelId;
        const ds = await __engineCtx.getDb();
        let resolvedCh = channelId;
        if (!resolvedCh && ds && __engineCtx.dbReady && targetId) {
            try {
                const f = await ds.query('SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1', [targetId]);
                resolvedCh = f?.[0]?.channel_id || resolvedCh;
            } catch {}
        }
        if (resolvedCh) {
            const acc = await verifyChannelAccess(__engineCtx.buildModerationCtx(ds), callerId, resolvedCh);
            if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
            if (acc.hubId && acc.hubId !== 'anticeil') {
                const perm = await __engineCtx.requireHubPerm(req, reply, acc.hubId, 'manage_messages');
                if (!perm) return;
            }
        }
        let updatedMsg = null;

        if (ds && __engineCtx.dbReady && targetId) {
            try {
                const found = await ds.query('SELECT * FROM anticeil_community_messages WHERE id = $1', [targetId]);
                if (found && found.length > 0) {
                    const row = found[0];
                    const nextPinned = !row.is_pinned;
                    const now = new Date();
                    const pinnedAt = nextPinned ? now.toISOString() : null;
                    const pinnedBy = nextPinned ? userName : null;

                    await ds.query(
                        'UPDATE anticeil_community_messages SET is_pinned = $1, pinned_at = $2, pinned_by = $3, updated_at = $4 WHERE id = $5',
                        [nextPinned, pinnedAt, pinnedBy, now.toISOString(), targetId]
                    );

                    updatedMsg = {
                        id: row.id,
                        channelId: row.channel_id,
                        senderId: row.sender_id,
                        senderName: row.sender_name,
                        senderEmail: row.sender_email,
                        senderAvatar: row.sender_avatar || null,
                        senderRole: row.sender_role || 'member',
                        content: row.content,
                        createdAt: (row.created_at instanceof Date) ? row.created_at.toISOString() : String(row.created_at),
                        attachments: typeof row.attachments === 'string' ? JSON.parse(row.attachments || '[]') : (row.attachments || []),
                        reactions: typeof row.reactions === 'string' ? JSON.parse(row.reactions || '{}') : (row.reactions || {}),
                        isPinned: nextPinned,
                        pinnedAt,
                        pinnedBy,
                    };
                }
            } catch (e) {}
        }

        if (!updatedMsg && targetId) {
            for (const chId in __engineCtx.memoryMessages) {
                const list = __engineCtx.memoryMessages[chId];
                for (let i = 0; i < list.length; i++) {
                    if (list[i].id === targetId) {
                        list[i].isPinned = !list[i].isPinned;
                        list[i].pinnedAt = list[i].isPinned ? new Date().toISOString() : null;
                        list[i].pinnedBy = list[i].isPinned ? userName : null;
                        updatedMsg = list[i];
                        break;
                    }
                }
                if (updatedMsg) break;
            }
        }

        if (!updatedMsg) {
            return reply.status(404).send({ message: 'Message not found' });
        }

        if (updatedMsg) {
            const pinMeta = await __engineCtx.resolveChannelMeta(ds, updatedMsg.channelId);
            if (pinMeta.hubId && pinMeta.hubId !== 'anticeil') {
                await __engineCtx.auditAction(
                    req,
                    ds,
                    pinMeta.hubId,
                    updatedMsg.isPinned ? 'MESSAGE_PINNED' : 'MESSAGE_UNPINNED',
                    `#${pinMeta.channelName}`,
                    { _targetId: updatedMsg.id, messageId: updatedMsg.id, channelId: updatedMsg.channelId, content: (updatedMsg.content || '').slice(0, 60) }
                );
            }
        }

        if (app.io && updatedMsg) {
            app.io.emit('COMMUNITY_MESSAGE_PINNED', updatedMsg);
            if (!updatedMsg.isPinned) {
                app.io.emit('COMMUNITY_MESSAGE_UNPINNED', updatedMsg);
            }
            app.io.emit('COMMUNITY_MESSAGE_UPDATED', updatedMsg);
        }
        return updatedMsg;
    };
    Object.assign(__engineCtx, { toggleReactionHandler, getPinsHandler, togglePinHandler });
}

module.exports = { registerChunk014 };
