"use strict";
const { getEffectiveUserPlan } = require("../../billing/order.service");
const { getChannelNotificationPref, setChannelNotificationPref, getColonyNotificationPref, dispatchUserNotifications, resolveActorIdentity } = require(".././notifications-audit.service");
const { loadColonySafetyContext, getActiveMemberTimeout, verifyChannelAccess } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk008(app, __engineCtx) {
const clearDmHistoryHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params || {};
        const peerId = req.query?.peerId ? String(req.query.peerId) : '';
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        if (!channelId || !String(channelId).startsWith('dm-')) {
            return reply.status(400).send({ message: 'Hanya riwayat DM yang dapat dihapus dari endpoint ini.' });
        }
        const dmAccess = await __engineCtx.requireChannelMembership(req, reply, channelId);
        if (!dmAccess) return;
        const candidateIds = new Set([String(channelId)]);
        if (peerId) {
            const sorted = [String(userId), peerId].sort();
            candidateIds.add(`dm-${sorted[0]}-${sorted[1]}`);
            candidateIds.add(`dm-${userId}-${peerId}`);
            candidateIds.add(`dm-${peerId}-${userId}`);
            candidateIds.add(`dm-${peerId}`);
            candidateIds.add(`dm-${userId}`);
        }
        const idsArr = Array.from(candidateIds);
        const ds = await __engineCtx.getDb();
        let permanentlyDeleted = false;
        if (ds && __engineCtx.dbReady) {
            try {
                for (const chId of idsArr) {
                    await ds.query(
                        `INSERT INTO anticeil_dm_clears (channel_id, user_id, cleared_at)
                         VALUES ($1, $2, NOW())
                         ON CONFLICT (channel_id, user_id)
                         DO UPDATE SET cleared_at = NOW()`,
                        [chId, String(userId)]
                    );
                }
                if (peerId) {
                    const clearCheck = await ds.query(
                        `SELECT
                            MAX(CASE WHEN user_id = $2 THEN cleared_at END) AS my_cleared,
                            MAX(CASE WHEN user_id = $3 THEN cleared_at END) AS peer_cleared
                         FROM anticeil_dm_clears
                         WHERE channel_id = ANY($1) AND user_id IN ($2, $3)`,
                        [idsArr, String(userId), peerId]
                    );
                    const myCleared = clearCheck?.[0]?.my_cleared;
                    const peerCleared = clearCheck?.[0]?.peer_cleared;
                    if (myCleared && peerCleared) {
                        const cutoff = new Date(myCleared) < new Date(peerCleared) ? myCleared : peerCleared;
                        await ds.query(
                            'DELETE FROM anticeil_community_messages WHERE channel_id = ANY($1) AND created_at <= $2',
                            [idsArr, cutoff]
                        );
                        permanentlyDeleted = true;
                    }
                }
            } catch (e) {
                app.log.error({ e }, '[clearDmHistoryHandler] Error clearing DM history');
            }
        }
        if (!ds || !__engineCtx.dbReady || permanentlyDeleted) {
            for (const chId of idsArr) {
                if (__engineCtx.memoryMessages[chId]) {
                    delete __engineCtx.memoryMessages[chId];
                }
            }
            await persistCoreStoreKv('messages', __engineCtx.memoryMessages);
        }
        if (app.io) {
            app.io.emit('COMMUNITY_DM_HISTORY_CLEARED', { channelId: String(channelId), candidateIds: idsArr, clearedBy: userId });
        }
        return reply.send({ success: true, channelId, clearedIds: idsArr, permanentlyDeleted });
    };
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
const claimGiftHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const body = req.body || {};
        const userName = body.userName || 'You';
        const ds = await __engineCtx.getDb();
        let updatedMsg = null;

        if (ds && __engineCtx.dbReady && id) {
            try {
                const found = await ds.query('SELECT * FROM anticeil_community_messages WHERE id = $1', [id]);
                if (found && found.length > 0) {
                    const row = found[0];
                    let attachments = typeof row.attachments === 'string' ? JSON.parse(row.attachments || '[]') : (row.attachments || []);
                    attachments = attachments.map(att => {
                        if (att.type === 'gift') {
                            return {
                                ...att,
                                giftData: {
                                    ...(att.giftData || {}),
                                    claimed: true,
                                    claimedBy: userName,
                                    claimedAt: new Date().toISOString()
                                }
                            };
                        }
                        return att;
                    });
                    await ds.query('UPDATE anticeil_community_messages SET attachments = $1 WHERE id = $2', [JSON.stringify(attachments), id]);
                    updatedMsg = {
                        id: row.id,
                        channelId: row.channel_id,
                        attachments
                    };
                }
            } catch (e) {}
        }
        if (!updatedMsg && id) {
            for (const chId of Object.keys(__engineCtx.memoryMessages)) {
                const list = __engineCtx.memoryMessages[chId] || [];
                const idx = list.findIndex(m => m.id === id);
                if (idx >= 0 && Array.isArray(list[idx].attachments)) {
                    list[idx].attachments = list[idx].attachments.map(att =>
                        att?.type === 'gift'
                            ? { ...att, giftData: { ...(att.giftData || {}), claimed: true, claimedBy: userName, claimedAt: new Date().toISOString() } }
                            : att
                    );
                    updatedMsg = { id, channelId: chId, attachments: list[idx].attachments };
                    await persistCoreStoreKv('messages', __engineCtx.memoryMessages);
                    break;
                }
            }
        }
        if (app.io && updatedMsg) {
            app.io.emit('COMMUNITY_GIFT_CLAIMED', updatedMsg);
        }
        return { success: true, messageId: id, claimedBy: userName };
    };
const getChannelNotificationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const userId = __engineCtx.getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const ds = await __engineCtx.getDb();
        return getChannelNotificationPref(ds, __engineCtx.dbReady, userId, channelId);
    };
const updateChannelNotificationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const userId = __engineCtx.getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const ds = await __engineCtx.getDb();
        return setChannelNotificationPref(ds, __engineCtx.dbReady, app, userId, channelId, req.body || {});
    };
const getColonyNotificationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const colonyId = req.params?.hubId || req.params?.colonyId || req.params?.id;
        const userId = __engineCtx.getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const hub = await __engineCtx.loadHubRecordById(ds, colonyId);
        const eng = __engineCtx.normalizeEngagementSettings(hub?.engagementSettings);
        return getColonyNotificationPref(userId, colonyId, eng.defaultNotifications);
    };
    Object.assign(__engineCtx, { clearDmHistoryHandler, toggleReactionHandler, getPinsHandler, togglePinHandler, claimGiftHandler, getChannelNotificationsHandler, updateChannelNotificationsHandler, getColonyNotificationsHandler });
}

module.exports = { registerChunk008 };
