"use strict";
const { getEffectiveUserPlan } = require("../../billing/order.service");
const { getChannelNotificationPref, setChannelNotificationPref, getColonyNotificationPref, setColonyNotificationPref } = require(".././notifications-audit.service");
const { verifyChannelAccess } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk011(app, __engineCtx) {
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
const updateColonyNotificationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const colonyId = req.params?.hubId || req.params?.colonyId || req.params?.id;
        const userId = __engineCtx.getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        return setColonyNotificationPref(app, userId, colonyId, req.body || {});
    };
const getHubEmojisHandler = async (req) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                if (Array.isArray(rows) && rows.length > 0) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        code: r.code,
                        url: r.url,
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        const kvEmojis = await __engineCtx.kvGet(`colony_emojis_${hubId}`, []);
        const mem = __engineCtx.memoryEmojis[hubId] || [];
        const merged = [...mem, ...(Array.isArray(kvEmojis) ? kvEmojis : [])];
        return Array.from(new Map(merged.filter(Boolean).map(e => [e.id || e.name, e])).values());
    };
const getUsableEmojisHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const plan = await getEffectiveUserPlan(userId);
        const crossColonyUnlocked = plan !== 'free';
        const ds = await __engineCtx.getDb();
        const results = [];
        const seen = new Set();

        const pushEmoji = (e, hubName) => {
            if (!e || (!e.id && !e.name)) return;
            const key = e.id || `${e.hubId}:${e.name}`;
            if (seen.has(key)) return;
            seen.add(key);
            results.push({ ...e, hubName: hubName || e.hubName || 'Colony' });
        };

        if (ds && __engineCtx.dbReady) {
            try {
                const hubRows = await ds.query(
                    `SELECT DISTINCT h.id, h.name
                     FROM anticeil_community_hubs h
                     LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
                     WHERE h.owner_id = $1 OR m.user_id = $1 OR h.id = 'anticeil'`,
                    [userId]
                );
                const hubIds = (hubRows || []).map((h) => h.id);
                const hubNameMap = new Map((hubRows || []).map((h) => [h.id, h.name]));
                if (hubIds.length > 0) {
                    const emojiRows = await ds.query(
                        `SELECT * FROM anticeil_community_server_emojis WHERE hub_id = ANY($1) ORDER BY created_at DESC`,
                        [hubIds]
                    );
                    for (const r of emojiRows || []) {
                        pushEmoji({
                            id: r.id,
                            hubId: r.hub_id,
                            name: r.name,
                            code: r.code,
                            url: r.url,
                            createdAt: r.created_at,
                        }, hubNameMap.get(r.hub_id));
                    }
                    for (const hid of hubIds) {
                        const kvList = await __engineCtx.kvGet(`colony_emojis_${hid}`, []);
                        for (const item of Array.isArray(kvList) ? kvList : []) {
                            pushEmoji({ ...item, hubId: item.hubId || hid }, hubNameMap.get(hid));
                        }
                    }
                }
            } catch {}
        }

        for (const h of __engineCtx.memoryHubs || []) {
            if (!h) continue;
            const isMember =
                h.id === 'anticeil' ||
                h.ownerId === userId ||
                (Array.isArray(h.members) && h.members.includes(userId)) ||
                Boolean(__engineCtx.memoryHubMembers?.[h.id]?.[userId]);
            if (!isMember) continue;
            const kvList = await __engineCtx.kvGet(`colony_emojis_${h.id}`, []);
            const memList = __engineCtx.memoryEmojis[h.id] || [];
            for (const item of [...memList, ...(Array.isArray(kvList) ? kvList : [])]) {
                pushEmoji({ ...item, hubId: item?.hubId || h.id }, h.name);
            }
        }

        return {
            crossColonyUnlocked,
            plan,
            emojis: results,
        };
    };
    Object.assign(__engineCtx, { getPinsHandler, togglePinHandler, claimGiftHandler, getChannelNotificationsHandler, updateChannelNotificationsHandler, getColonyNotificationsHandler, updateColonyNotificationsHandler, getHubEmojisHandler, getUsableEmojisHandler });
}

module.exports = { registerChunk011 };
