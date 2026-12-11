"use strict";
const { getBlockedUsersKv, setBlockedUserKv, removeFriendPairKv, buildOfflineUserRecord } = require(".././kv-parity.service");

function registerChunk031(app, __engineCtx) {
const getPinnedFriendsHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const myIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
        const merged = [];
        const seen = new Set();
        for (const uid of myIds) {
            const list = await __engineCtx.kvGet(`pinned_friends_${uid}`, []);
            if (Array.isArray(list)) {
                for (const id of list) {
                    const s = String(id);
                    if (!seen.has(s)) {
                        seen.add(s);
                        merged.push(s);
                    }
                }
            }
        }
        return reply.send(merged.slice(0, 3));
    };
const togglePinFriendHandler = async (req, reply) => {
        const { friendId } = req.params || {};
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        if (!friendId) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `pinned_friends_${userId}`;
        const current = await __engineCtx.kvGet(key, []);
        const list = Array.isArray(current) ? current.map(String) : [];
        const fid = String(friendId);
        let next;
        let pinned;
        if (list.includes(fid)) {
            next = list.filter((id) => id !== fid);
            pinned = false;
        } else {
            if (list.length >= 3) {
                return reply.status(400).send({ message: 'Maksimal 3 teman yang dapat disematkan.' });
            }
            next = [fid, ...list];
            pinned = true;
        }
        await __engineCtx.kvSet(key, next);
        return reply.send({ success: true, pinned, pinnedIds: next });
    };
const DEFAULT_CHAT_PREFS = {
        archivedIds: [],
        favouriteIds: [],
        unreadIds: [],
        pinnedColonyIds: [],
        muted: {},
        lists: [],
    };
const normalizeChatPrefs = (raw) => {
        const base = (raw && typeof raw === 'object') ? raw : {};
        const muted = (base.muted && typeof base.muted === 'object') ? { ...base.muted } : {};
        const now = Date.now();
        for (const [k, v] of Object.entries(muted)) {
            if (v && typeof v.until === 'number' && v.until > 0 && v.until <= now) {
                delete muted[k];
            }
        }
        return {
            archivedIds: Array.isArray(base.archivedIds) ? base.archivedIds.map(String) : [],
            favouriteIds: Array.isArray(base.favouriteIds) ? base.favouriteIds.map(String) : [],
            unreadIds: Array.isArray(base.unreadIds) ? base.unreadIds.map(String) : [],
            pinnedColonyIds: Array.isArray(base.pinnedColonyIds) ? base.pinnedColonyIds.map(String) : [],
            muted,
            lists: Array.isArray(base.lists) ? base.lists : [],
        };
    };
const getChatPrefsHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const myIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
        for (const uid of myIds) {
            const raw = await __engineCtx.kvGet(`chat_prefs_${uid}`, null);
            if (raw && typeof raw === 'object') {
                return reply.send(normalizeChatPrefs(raw));
            }
        }
        return reply.send(normalizeChatPrefs(DEFAULT_CHAT_PREFS));
    };
const updateChatPrefsActionHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { targetId, action, duration } = req.body || {};
        if (!targetId || !action) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await __engineCtx.kvGet(key, DEFAULT_CHAT_PREFS));
        const tid = String(targetId);

        const toggleIn = (arr, add) => add ? (arr.includes(tid) ? arr : [tid, ...arr]) : arr.filter((x) => x !== tid);

        switch (action) {
            case 'archive': prefs.archivedIds = toggleIn(prefs.archivedIds, true); break;
            case 'unarchive': prefs.archivedIds = toggleIn(prefs.archivedIds, false); break;
            case 'favourite': prefs.favouriteIds = toggleIn(prefs.favouriteIds, true); break;
            case 'unfavourite': prefs.favouriteIds = toggleIn(prefs.favouriteIds, false); break;
            case 'mark_unread': prefs.unreadIds = toggleIn(prefs.unreadIds, true); break;
            case 'mark_read': prefs.unreadIds = toggleIn(prefs.unreadIds, false); break;
            case 'pin_colony': prefs.pinnedColonyIds = toggleIn(prefs.pinnedColonyIds, true); break;
            case 'unpin_colony': prefs.pinnedColonyIds = toggleIn(prefs.pinnedColonyIds, false); break;
            case 'mute': {
                const dur = duration === '8h' || duration === '1w' ? duration : 'always';
                const ms = dur === '8h' ? 8 * 3600 * 1000 : dur === '1w' ? 7 * 24 * 3600 * 1000 : null;
                prefs.muted[tid] = {
                    label: dur,
                    until: ms ? Date.now() + ms : null,
                };
                break;
            }
            case 'unmute': {
                delete prefs.muted[tid];
                break;
            }
            default:
                return reply.status(400).send({ message: 'Unknown action' });
        }

        await __engineCtx.kvSet(key, prefs);
        return reply.send({ success: true, prefs });
    };
const createChatListHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { name, itemIds } = req.body || {};
        if (!name || !String(name).trim()) {
            return reply.status(400).send({ message: 'List name is required' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await __engineCtx.kvGet(key, DEFAULT_CHAT_PREFS));
        const newList = {
            id: `list_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: String(name).trim(),
            itemIds: Array.isArray(itemIds) ? Array.from(new Set(itemIds.map(String))) : [],
            createdAt: new Date().toISOString(),
        };
        prefs.lists = [...prefs.lists, newList];
        await __engineCtx.kvSet(key, prefs);
        return reply.send({ success: true, list: newList, prefs });
    };
const updateChatListHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { listId } = req.params || {};
        const { name, itemIds, toggleItemId } = req.body || {};
        if (!listId) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await __engineCtx.kvGet(key, DEFAULT_CHAT_PREFS));
        let found = false;
        prefs.lists = prefs.lists.map((l) => {
            if (l.id !== listId) return l;
            found = true;
            let nextIds = Array.isArray(l.itemIds) ? l.itemIds.map(String) : [];
            if (Array.isArray(itemIds)) {
                nextIds = Array.from(new Set(itemIds.map(String)));
            } else if (toggleItemId) {
                const tid = String(toggleItemId);
                nextIds = nextIds.includes(tid) ? nextIds.filter((x) => x !== tid) : [...nextIds, tid];
            }
            return {
                ...l,
                name: name && String(name).trim() ? String(name).trim() : l.name,
                itemIds: nextIds,
            };
        });
        if (!found) return reply.status(404).send({ message: 'List not found' });
        await __engineCtx.kvSet(key, prefs);
        return reply.send({ success: true, prefs });
    };
const deleteChatListHandler = async (req, reply) => {
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { listId } = req.params || {};
        if (!listId) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await __engineCtx.kvGet(key, DEFAULT_CHAT_PREFS));
        prefs.lists = prefs.lists.filter((l) => l.id !== listId);
        await __engineCtx.kvSet(key, prefs);
        return reply.send({ success: true, prefs });
    };
const getMutualColoniesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const currentUserId = __engineCtx.getReqUserId(req);
        const { targetUserId } = req.params || {};
        if (!currentUserId || currentUserId === 'default-user' || !targetUserId) {
            return reply.send([]);
        }
        const ds = await __engineCtx.getDb();
        if (!ds || !__engineCtx.dbReady) {
            const shared = __engineCtx.memoryHubs.filter(h =>
                h && h.id !== 'anticeil' &&
                (h.ownerId === currentUserId || __engineCtx.memoryHubMembers[h.id]?.[currentUserId]) &&
                (h.ownerId === targetUserId || __engineCtx.memoryHubMembers[h.id]?.[targetUserId])
            ).map(h => ({
                id: h.id,
                name: h.name,
                initials: h.initials || (h.name || 'SV').slice(0, 2).toUpperCase(),
                iconUrl: h.iconUrl || null,
                iconType: h.iconType || 'code',
                membersCount: Object.keys(__engineCtx.memoryHubMembers[h.id] || {}).length || 1,
            }));
            return reply.send(shared);
        }
        try {
            const rows = await ds.query(`
                SELECT DISTINCT
                    h.id,
                    h.name,
                    h.initials,
                    h.icon_url AS "iconUrl",
                    h.icon_type AS "iconType",
                    (SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) AS "membersCount"
                FROM anticeil_community_hubs h
                INNER JOIN anticeil_community_members m1 ON m1.hub_id = h.id AND m1.user_id = $1
                INNER JOIN anticeil_community_members m2 ON m2.hub_id = h.id AND m2.user_id = $2
                WHERE h.id != 'anticeil'
                ORDER BY h.name ASC
            `, [String(currentUserId), String(targetUserId)]);
            return reply.send(rows || []);
        } catch (e) {
            app.log.error({ e }, '[getMutualColoniesHandler] Error');
            return reply.send([]);
        }
    };
const getBlockedUsersHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && userId && userId !== 'default-user') {
            try {
                const rows = await ds.query(
                    'SELECT blocked_user_id, created_at FROM anticeil_blocked_users WHERE user_id = $1 ORDER BY created_at DESC',
                    [userId]
                );
                const results = [];
                for (const r of rows || []) {
                    const u = await __engineCtx.getDbUserProfile(ds, r.blocked_user_id);
                    results.push({
                        id: r.blocked_user_id,
                        name: u?.name || 'Pengguna Anticeil',
                        username: u?.username || null,
                        avatar: u?.avatar || null,
                        blockedAt: r.created_at,
                    });
                }
                return reply.send(results);
            } catch (e) {
                console.error('[getBlockedUsersHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user') {
            const blockedIds = await getBlockedUsersKv(userId);
            const offlineResults = [];
            for (const bid of blockedIds) {
                const u = await buildOfflineUserRecord(bid);
                offlineResults.push({ id: bid, name: u.name, username: u.username, avatar: u.avatar, blockedAt: new Date().toISOString() });
            }
            return reply.send(offlineResults);
        }
        return reply.send([]);
    };
const blockUserHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const targetUserId = req.body?.targetUserId;
        if (!targetUserId) {
            return reply.status(400).send({ message: 'targetUserId wajib diisi' });
        }
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        if (targetUserId === userId) {
            return reply.status(400).send({ message: 'Tidak bisa memblokir diri sendiri' });
        }
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                await ds.query(
                    'INSERT INTO anticeil_blocked_users (id, user_id, blocked_user_id) VALUES ($1, $2, $3) ON CONFLICT (user_id, blocked_user_id) DO NOTHING',
                    [id, userId, targetUserId]
                );
                // Blocking automatically unfriends and removes pending friend requests
                await ds.query(
                    'DELETE FROM anticeil_friends WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)',
                    [userId, targetUserId]
                );
                await ds.query(
                    'DELETE FROM anticeil_friend_requests WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)',
                    [userId, targetUserId]
                );
                if (app.io) {
                    app.io.emit('COMMUNITY_USER_BLOCKED', { userId, targetUserId });
                }
                return reply.send({ success: true, targetUserId });
            } catch (e) {
                console.error('[blockUserHandler] Error:', e);
                return reply.status(500).send({ message: 'Gagal memblokir pengguna' });
            }
        }
        await setBlockedUserKv(userId, targetUserId, true);
        await removeFriendPairKv(userId, targetUserId);
        if (app.io) app.io.emit('COMMUNITY_USER_BLOCKED', { userId, targetUserId });
        return reply.send({ success: true, targetUserId });
    };
const unblockUserHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const { targetUserId } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady && userId && userId !== 'default-user' && targetUserId) {
            try {
                await ds.query(
                    'DELETE FROM anticeil_blocked_users WHERE user_id = $1 AND blocked_user_id = $2',
                    [userId, targetUserId]
                );
                if (app.io) {
                    app.io.emit('COMMUNITY_USER_UNBLOCKED', { userId, targetUserId });
                }
            } catch (e) {
                console.error('[unblockUserHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user' && targetUserId) {
            await setBlockedUserKv(userId, targetUserId, false);
            if (app.io) app.io.emit('COMMUNITY_USER_UNBLOCKED', { userId, targetUserId });
        }
        return reply.send({ success: true, targetUserId });
    };
    Object.assign(__engineCtx, { getPinnedFriendsHandler, togglePinFriendHandler, getChatPrefsHandler, updateChatPrefsActionHandler, createChatListHandler, updateChatListHandler, deleteChatListHandler, getMutualColoniesHandler, getBlockedUsersHandler, blockUserHandler, unblockUserHandler });
}

module.exports = { registerChunk031 };
