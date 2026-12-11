"use strict";
const { loadColonySafetyContext, assertColonyModerationPermission, verifyChannelAccess } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk013(app, __engineCtx) {
const deleteMessageHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const reqUserId = __engineCtx.requireAuth(req, reply);
        if (!reqUserId) return;
        const { id } = req.params;
        const scope = String(req.query?.scope || req.body?.scope || 'everyone').toLowerCase();
        let channelId = null;
        let msgSenderId = null;
        let msgSenderName = null;
        let msgPreview = '';
        const ds = await __engineCtx.getDb();

        if (ds && __engineCtx.dbReady) {
            try {
                const found = await ds.query('SELECT channel_id, sender_id, sender_name, content FROM anticeil_community_messages WHERE id = $1', [id]);
                if (found && found[0]) {
                    channelId = found[0].channel_id;
                    msgSenderId = found[0].sender_id || null;
                    msgSenderName = found[0].sender_name || null;
                    msgPreview = String(found[0].content || '').slice(0, 80);
                }
            } catch {}
        }
        if (!channelId) {
            for (const ch in __engineCtx.memoryMessages) {
                const foundMem = __engineCtx.memoryMessages[ch].find(m => m.id === id);
                if (foundMem) {
                    channelId = ch;
                    msgSenderId = foundMem.senderId || msgSenderId;
                    msgSenderName = foundMem.senderName || msgSenderName;
                    msgPreview = String(foundMem.content || '').slice(0, 80);
                    break;
                }
            }
        }
        if (!channelId) {
            return reply.status(404).send({ message: 'Pesan tidak ditemukan.' });
        }

        const modCtx = __engineCtx.buildModerationCtx(ds);
        const chAccess = await verifyChannelAccess(modCtx, reqUserId, channelId);
        if (!chAccess.ok) {
            return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
        }
        const delMeta = await loadColonySafetyContext(modCtx, { channelId });
        const isAuthor = Boolean(msgSenderId && String(msgSenderId) === reqUserId);
        const isModeratorDelete = Boolean(scope !== 'me' && delMeta.hubId && !isAuthor);
        if (scope !== 'me' && !isAuthor) {
            if (!delMeta.hubId || delMeta.hubId === 'anticeil') {
                return reply.status(403).send({ error: 'FORBIDDEN', message: 'Anda hanya dapat menghapus pesan milik sendiri.' });
            }
            const perm = await assertColonyModerationPermission(req, modCtx, delMeta.hubId, 'manage_messages');
            if (!perm.ok) {
                return reply.status(perm.status).send({ error: perm.error, message: perm.message });
            }
        }

        if (ds && __engineCtx.dbReady) {
            try {
                if (scope === 'me' && reqUserId && reqUserId !== 'default-user') {
                    await ds.query(
                        `INSERT INTO anticeil_message_hides (message_id, user_id, hidden_at)
                         VALUES ($1, $2, NOW())
                         ON CONFLICT (message_id, user_id) DO NOTHING`,
                        [id, reqUserId]
                    );
                    if (app.io) {
                        app.io.emit('COMMUNITY_MESSAGE_DELETED', { id, channelId, deletedForUserId: reqUserId });
                    }
                    return { success: true, id, channelId, scope: 'me' };
                }
                await ds.query('DELETE FROM anticeil_community_messages WHERE id = $1', [id]);
                await ds.query('DELETE FROM anticeil_message_hides WHERE message_id = $1', [id]);
            } catch (e) {}
        }
        for (const ch in __engineCtx.memoryMessages) {
            const idx = __engineCtx.memoryMessages[ch].findIndex(m => m.id === id);
            if (idx >= 0) {
                channelId = ch;
                __engineCtx.memoryMessages[ch].splice(idx, 1);
                break;
            }
        }
        await persistCoreStoreKv('messages', __engineCtx.memoryMessages);
        if (isModeratorDelete && delMeta.hubId) {
            await __engineCtx.auditAction(req, ds, delMeta.hubId, 'MESSAGE_DELETED', msgSenderName || msgSenderId || id, {
                _targetId: msgSenderId || id,
                messageId: id,
                channelId,
                preview: msgPreview,
            });
        }
        if (app.io) {
            app.io.emit('COMMUNITY_MESSAGE_DELETED', { id, channelId });
        }
        return { success: true, id, channelId, scope: 'everyone' };
    };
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
    Object.assign(__engineCtx, { deleteMessageHandler, clearDmHistoryHandler });
}

module.exports = { registerChunk013 };
