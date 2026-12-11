"use strict";
const { kvAddFriendPair, kvGetFriendRequests, kvSaveFriendRequests } = require("../../users/permissions.service");
const { getBlockedUsersKv, removeFriendPairKv, buildOfflineUserRecord } = require(".././kv-parity.service");

function registerChunk022(app, __engineCtx) {
const acceptFriendRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const reqRows = await ds.query('SELECT * FROM anticeil_friend_requests WHERE id = $1', [id]);
                if (reqRows && reqRows[0]) {
                    const fr = reqRows[0];
                    const myIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
                    if (!myIds.includes(fr.receiver_id)) {
                        return reply.status(403).send({ message: 'Hanya penerima permintaan yang dapat menyetujuinya.' });
                    }
                    const otherUserId = myIds.includes(fr.sender_id) ? fr.receiver_id : fr.sender_id;
                    const otherIds = await __engineCtx.resolveEquivalentUserIds(ds, otherUserId);

                    const userMe = await __engineCtx.getDbUserProfile(ds, userId);
                    const userOther = await __engineCtx.getDbUserProfile(ds, otherUserId);

                    const meName = userMe?.name || 'Pengguna';
                    const meUsername = userMe?.username || 'user';
                    const meAvatar = userMe?.avatar || null;
                    const meEmail = userMe?.email || null;

                    const otherName = userOther?.name || fr.sender_name || 'Teman';
                    const otherUsername = userOther?.username || fr.sender_username || 'user';
                    const otherAvatar = userOther?.avatar || fr.sender_avatar || null;
                    const otherEmail = userOther?.email || null;

                    const fId1 = `friend_${Date.now()}_1`;
                    const fId2 = `friend_${Date.now()}_2`;

                    // Bidirectional friendship
                    await ds.query(
                        'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                        [fId1, userId, otherUserId, otherName, otherUsername, otherAvatar, otherEmail, 'accepted']
                    );
                    await ds.query(
                        'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                        [fId2, otherUserId, userId, meName, meUsername, meAvatar, meEmail, 'accepted']
                    );

                    if (fr.note) {
                        await __engineCtx.deliverNoteToDmChannel(
                            ds,
                            { id: fr.sender_id, name: fr.sender_name, avatar: fr.sender_avatar, email: otherEmail },
                            fr.receiver_id,
                            fr.note
                        );
                    }

                    await ds.query(
                        'DELETE FROM anticeil_friend_requests WHERE id = $1 OR (sender_id = ANY($2) AND receiver_id = ANY($3)) OR (sender_id = ANY($3) AND receiver_id = ANY($2))',
                        [id, myIds, otherIds]
                    );
                    if (app.io) {
                        app.io.emit('COMMUNITY_FRIEND_REQUEST_ACCEPTED', {
                            userId,
                            friendId: otherUserId,
                            userIds: myIds,
                            friendIds: otherIds,
                        });
                    }
                    return reply.send({ success: true, friendId: otherUserId });
                }
            } catch (e) {
                console.error('[acceptFriendRequestHandler] Error:', e);
            }
        }
        const kvReqs = await kvGetFriendRequests();
        const found = kvReqs.find(r => r.id === id);
        if (found) {
            await kvAddFriendPair(
                { id: found.senderId, name: found.senderName, username: found.senderUsername, avatar: found.senderAvatar },
                { id: found.receiverId, name: found.receiverName, username: found.receiverUsername || null, avatar: found.receiverAvatar || null }
            );
            if (found.note) {
                await __engineCtx.deliverNoteToDmChannel(
                    null,
                    { id: found.senderId, name: found.senderName, avatar: found.senderAvatar },
                    found.receiverId,
                    found.note
                );
            }
            await kvSaveFriendRequests(kvReqs.filter(r => r.id !== id));
            return reply.send({ success: true, friendId: found.senderId === userId ? found.receiverId : found.senderId });
        }
        return reply.send({ success: true, id });
    };
const ignoreFriendRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const myIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
                await ds.query(
                    'DELETE FROM anticeil_friend_requests WHERE id = $1 AND (receiver_id = ANY($2) OR sender_id = ANY($2))',
                    [id, myIds]
                );
            } catch (e) {}
        }
        const kvReqs = await kvGetFriendRequests();
        if (kvReqs.some(r => r.id === id && (r.receiverId === userId || r.senderId === userId))) {
            await kvSaveFriendRequests(kvReqs.filter(r => r.id !== id));
        }
        return reply.send({ success: true, id });
    };
const deleteFriendHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { friendId } = req.params;
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        let myIds = [String(userId)];
        let friendIds = [String(friendId)];
        if (ds && __engineCtx.dbReady && userId && userId !== 'default-user' && friendId) {
            try {
                myIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
                friendIds = await __engineCtx.resolveEquivalentUserIds(ds, friendId);
                await ds.query('DELETE FROM anticeil_friends WHERE (user_id = ANY($1) AND friend_id = ANY($2)) OR (user_id = ANY($2) AND friend_id = ANY($1))', [myIds, friendIds]);
                await ds.query('DELETE FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))', [myIds, friendIds]);
                if (app.io) {
                    app.io.emit('COMMUNITY_FRIEND_REMOVED', { userId, friendId, userIds: myIds, friendIds });
                }
            } catch (e) {}
        }
        if (userId && userId !== 'default-user' && friendId) {
            await removeFriendPairKv(myIds, friendIds);
        }
        return reply.send({ success: true, friendId });
    };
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
    Object.assign(__engineCtx, { acceptFriendRequestHandler, ignoreFriendRequestHandler, deleteFriendHandler, getPinnedFriendsHandler, togglePinFriendHandler, getChatPrefsHandler, updateChatPrefsActionHandler, createChatListHandler, updateChatListHandler, deleteChatListHandler, getMutualColoniesHandler, getBlockedUsersHandler });
}

module.exports = { registerChunk022 };
