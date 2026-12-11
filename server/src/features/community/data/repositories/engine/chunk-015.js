"use strict";
const { getEffectiveUserPlan } = require("../../../../billing/data/repositories/order.service");
const { getChannelNotificationPref, setChannelNotificationPref, getColonyNotificationPref, setColonyNotificationPref } = require("../notifications-audit.service");
const { persistCoreStoreKv } = require("../kv-parity.service");

function registerChunk015(app, __engineCtx) {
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
const createHubEmojiHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, code, url } = req.body || {};
        const id = `emj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && name && url) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
                    [id, hubId, name, code || `:${name}:`, url]
                );
            } catch (e) {}
        }
        const emojiObj = { id, hubId, name, code: code || `:${name}:`, url, createdAt: new Date().toISOString() };
        if (name && url) {
            if (!__engineCtx.memoryEmojis[hubId]) __engineCtx.memoryEmojis[hubId] = [];
            __engineCtx.memoryEmojis[hubId].unshift(emojiObj);
            const kvList = await __engineCtx.kvGet(`colony_emojis_${hubId}`, []);
            await __engineCtx.kvSet(`colony_emojis_${hubId}`, [emojiObj, ...(Array.isArray(kvList) ? kvList : [])]);
        }
        if (hubId) {
            await __engineCtx.auditAction(req, ds, hubId, 'EMOJI_CREATED', name || emojiObj.code, { _targetId: id, code: emojiObj.code });
        }
        return { success: true, ...emojiObj };
    };
const getHubStickersHandler = async (req) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_server_stickers WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                const mapped = (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    name: r.name,
                    url: r.url,
                    tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || []),
                    createdAt: r.created_at
                }));
                if (mapped.length > 0) return mapped;
            } catch (e) {}
        }
        return __engineCtx.memoryStickers[hubId] || [];
    };
const createHubStickerHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, url, tags = [] } = req.body || {};
        const id = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && name && url) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_server_stickers (id, hub_id, name, url, tags, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
                    [id, hubId, name, url, JSON.stringify(tags)]
                );
            } catch (e) {}
        }
        const newStk = { id, hubId, name, url, tags, createdAt: new Date().toISOString() };
        if (hubId && name) {
            if (!__engineCtx.memoryStickers[hubId]) __engineCtx.memoryStickers[hubId] = [];
            __engineCtx.memoryStickers[hubId].unshift(newStk);
            await persistCoreStoreKv('stickers', __engineCtx.memoryStickers);
            await __engineCtx.auditAction(req, ds, hubId, 'STICKER_CREATED', name, { _targetId: id });
        }
        return { success: true, ...newStk };
    };
    Object.assign(__engineCtx, { claimGiftHandler, getChannelNotificationsHandler, updateChannelNotificationsHandler, getColonyNotificationsHandler, updateColonyNotificationsHandler, getHubEmojisHandler, getUsableEmojisHandler, createHubEmojiHandler, getHubStickersHandler, createHubStickerHandler });
}

module.exports = { registerChunk015 };
