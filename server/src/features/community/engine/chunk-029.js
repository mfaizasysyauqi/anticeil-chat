"use strict";
const { DEFAULT_PERMISSIONS_SETTINGS, DEFAULT_PRIVACY_SETTINGS, loadUserFullSettings, kvGetFriends, kvGetFriendRequests } = require("../../users/permissions.service");
const { listOfflineUsers } = require(".././kv-parity.service");

function registerChunk029(app, __engineCtx) {
async function getDbUserProfile(ds, userId) {
        if (!ds || !userId) return null;
        try {
            const rows = await ds.query(`
                SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", p.avatar_url, p.widgets
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
                LIMIT 1
            `, [userId]);
            if (rows && rows[0]) {
                const u = rows[0];
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                let widgets = {};
                try {
                    widgets = typeof u.widgets === 'string' ? JSON.parse(u.widgets) : (u.widgets || {});
                } catch {}
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar: avatar,
                    displayNameStyle: widgets.displayNameStyle || 'default',
                    avatarDecoration: widgets.avatarDecoration || 'none',
                    nameplate: widgets.nameplate || 'none',
                };
            }
        } catch (e) {}
        return null;
    }
async function findDbUser(ds, query) {
        if (!ds || !query) return null;
        const raw = String(query).trim();
        const clean = raw.replace(/^@/, '').toLowerCase();
        if (!clean) return null;
        try {
            const rows = await ds.query(`
                SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", p.avatar_url
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1
                   OR ui.id = $1
                   OR LOWER(ui.email) = $2
                   OR LOWER(ui.email) LIKE $3
                   OR REGEXP_REPLACE(LOWER(SPLIT_PART(ui.email, '@', 1)), '[^a-z0-9_]', '', 'g') = $2
                   OR LOWER(ui."firstName") = $2
                   OR LOWER(ui."lastName") = $2
                   OR LOWER(TRIM(CONCAT(COALESCE(ui."firstName", ''), ' ', COALESCE(ui."lastName", '')))) = $2
                LIMIT 1
            `, [raw, clean, `${clean}@%`]);
            if (rows && rows[0]) {
                const u = rows[0];
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar
                };
            }
        } catch (e) {}
        return null;
    }
const searchUsersHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const rawQuery = String(req.query?.q || req.query?.query || '').trim();
        const clean = rawQuery.replace(/^@/, '').toLowerCase();
        if (!clean) return reply.send([]);
        const ds = await __engineCtx.getDb();
        if (!ds || !__engineCtx.dbReady) return reply.send(await listOfflineUsers(clean, 50));
        try {
            const pattern = `%${clean}%`;
            const rows = await ds.query(`
                SELECT DISTINCT ON (COALESCE(NULLIF(LOWER(ui.email), ''), u.id))
                    u.id,
                    ui."firstName",
                    ui."lastName",
                    ui.email,
                    ui."imageUrl",
                    p.avatar_url
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1
                   OR ui.id = $1
                   OR LOWER(ui.email) LIKE $2
                   OR REGEXP_REPLACE(LOWER(SPLIT_PART(ui.email, '@', 1)), '[^a-z0-9_]', '', 'g') LIKE $2
                   OR LOWER(ui."firstName") LIKE $2
                   OR LOWER(ui."lastName") LIKE $2
                   OR LOWER(TRIM(CONCAT(COALESCE(ui."firstName", ''), ' ', COALESCE(ui."lastName", '')))) LIKE $2
                ORDER BY COALESCE(NULLIF(LOWER(ui.email), ''), u.id), p.avatar_url NULLS LAST, u.id
                LIMIT 50
            `, [rawQuery, pattern]);
            const results = (rows || []).map((u) => {
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar,
                    status: 'online'
                };
            });
            return reply.send(results);
        } catch (e) {
            console.error('[searchUsersHandler] Error:', e);
            return reply.send([]);
        }
    };
const resolveEquivalentUserIds = async (ds, userId) => {
        const cleanId = String(userId || '').trim();
        if (!cleanId) return [];
        if (!ds || !__engineCtx.dbReady || cleanId === 'default-user') return [cleanId];
        try {
            const rows = await ds.query(
                `SELECT u2.id, u1."identityId"
                 FROM "user" u1
                 JOIN "user" u2 ON u1."identityId" = u2."identityId"
                 WHERE u1.id = $1 OR u1."identityId" = $1`,
                [cleanId]
            );
            const ids = new Set([cleanId]);
            for (const r of rows || []) {
                if (r?.id) ids.add(String(r.id));
                if (r?.identityId) ids.add(String(r.identityId));
            }
            return Array.from(ids);
        } catch {
            return [cleanId];
        }
    };
const mergeKvFriendsForIds = async (ids, existing = []) => {
        const map = new Map();
        const mySet = new Set(ids.map(String));
        const pushFriend = (item) => {
            const id = String(item?.id || '');
            if (!id || mySet.has(id) || map.has(id)) return;
            map.set(id, item);
        };
        for (const item of existing) pushFriend(item);
        for (const uid of ids) {
            const kvList = await kvGetFriends(uid);
            for (const f of kvList || []) pushFriend(f);
        }
        return Array.from(map.values());
    };
const getFriendsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        let myIds = [String(userId)];
        let dbFriends = null;
        if (ds && __engineCtx.dbReady && userId && userId !== 'default-user') {
            try {
                myIds = await resolveEquivalentUserIds(ds, userId);
                const rows = await ds.query(`
                    SELECT DISTINCT ON (COALESCE(NULLIF(LOWER(ui.email), ''), CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END))
                        CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END as other_user_id,
                        COALESCE(
                            NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''),
                            ui.email,
                            CASE WHEN f.user_id = ANY($1) THEN NULLIF(f.friend_name, '') ELSE NULL END,
                            CASE WHEN f.user_id = ANY($1) THEN NULLIF(f.friend_username, '') ELSE NULL END,
                            CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END
                        ) as real_name,
                        ui.email as real_email,
                        COALESCE(ui."imageUrl", CASE WHEN f.user_id = ANY($1) THEN f.friend_avatar ELSE NULL END) as real_avatar,
                        f.status,
                        f.created_at
                    FROM anticeil_friends f
                    LEFT JOIN "user" u ON (CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END) = u.id
                    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                    WHERE (f.user_id = ANY($1) OR f.friend_id = ANY($1))
                      AND NOT ((CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END) = ANY($1))
                    ORDER BY COALESCE(NULLIF(LOWER(ui.email), ''), CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END), f.created_at DESC
                `, [myIds]);

                dbFriends = (rows || []).map(r => ({
                    id: r.other_user_id,
                    name: r.real_name || 'Pengguna Anticeil',
                    username: r.real_email ? r.real_email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null,
                    avatar: r.real_avatar || null,
                    email: r.real_email || '',
                    status: __engineCtx.resolvePublicPresenceStatus(r.other_user_id, userId),
                    createdAt: r.created_at
                }));
            } catch (e) {
                console.error('[getFriendsHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user') {
            return reply.send(await mergeKvFriendsForIds(myIds, dbFriends || []));
        }
        return reply.send([]);
    };
const getFriendRequestsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const viewerFull = (userId && userId !== 'default-user')
            ? await loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), userId)
            : { permissions: DEFAULT_PERMISSIONS_SETTINGS, privacy: DEFAULT_PRIVACY_SETTINGS };
        const viewerPerms = viewerFull.permissions || DEFAULT_PERMISSIONS_SETTINGS;
        const allowPersonalizedNotes =
            viewerPerms.showPersonalizedFriendRequests !== false &&
            viewerFull.privacy?.useDataForPersonalization !== false;

        if (ds && __engineCtx.dbReady && userId && userId !== 'default-user') {
            try {
                const myIds = await resolveEquivalentUserIds(ds, userId);
                const rows = await ds.query(`
                    SELECT 
                        fr.id,
                        fr.sender_id,
                        fr.receiver_id,
                        fr.note,
                        fr.status,
                        fr.created_at,
                        -- sender live info
                        COALESCE(NULLIF(TRIM(CONCAT(s_ui."firstName", ' ', s_ui."lastName")), ''), s_ui.email, fr.sender_name) as s_name,
                        s_ui.email as s_email,
                        COALESCE(s_ui."imageUrl", fr.sender_avatar) as s_avatar,
                        -- receiver live info
                        COALESCE(NULLIF(TRIM(CONCAT(r_ui."firstName", ' ', r_ui."lastName")), ''), r_ui.email, fr.receiver_name) as r_name,
                        r_ui.email as r_email,
                        r_ui."imageUrl" as r_avatar
                    FROM anticeil_friend_requests fr
                    LEFT JOIN "user" su ON fr.sender_id = su.id
                    LEFT JOIN "user_identity" s_ui ON su."identityId" = s_ui.id
                    LEFT JOIN "user" ru ON fr.receiver_id = ru.id
                    LEFT JOIN "user_identity" r_ui ON ru."identityId" = r_ui.id
                    WHERE fr.receiver_id = ANY($1) OR fr.sender_id = ANY($1)
                    ORDER BY fr.created_at DESC
                `, [myIds]);

                return reply.send((rows || []).map(r => {
                    const isIncoming = myIds.includes(r.receiver_id);
                    const targetName = isIncoming ? r.s_name : r.r_name;
                    const targetEmail = isIncoming ? r.s_email : r.r_email;
                    const targetAvatar = isIncoming ? r.s_avatar : r.r_avatar;
                    const targetUsername = targetEmail 
                        ? targetEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') 
                        : null;
                    const rawNote = r.note || null;

                    return {
                        id: r.id,
                        name: targetName || 'Pengguna Anticeil',
                        username: targetUsername,
                        avatar: targetAvatar || null,
                        direction: isIncoming ? 'incoming' : 'outgoing',
                        status: r.status,
                        createdAt: r.created_at,
                        senderId: r.sender_id,
                        receiverId: r.receiver_id,
                        note: isIncoming && !allowPersonalizedNotes ? null : rawNote,
                        personalizedNoteHidden: Boolean(isIncoming && rawNote && !allowPersonalizedNotes),
                    };
                }));
            } catch (e) {
                console.error('[getFriendRequestsHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user') {
            const kvReqs = await kvGetFriendRequests();
            const mine = kvReqs.filter(r => r.receiverId === userId || r.senderId === userId);
            return reply.send(mine.map(r => {
                const isIncoming = r.receiverId === userId;
                const rawNote = r.note || null;
                return {
                    id: r.id,
                    name: (isIncoming ? r.senderName : r.receiverName) || 'Pengguna Anticeil',
                    username: isIncoming ? r.senderUsername : (r.receiverUsername || null),
                    avatar: (isIncoming ? r.senderAvatar : r.receiverAvatar) || null,
                    direction: isIncoming ? 'incoming' : 'outgoing',
                    status: r.status || 'pending',
                    createdAt: r.createdAt,
                    senderId: r.senderId,
                    receiverId: r.receiverId,
                    note: isIncoming && !allowPersonalizedNotes ? null : rawNote,
                    personalizedNoteHidden: Boolean(isIncoming && rawNote && !allowPersonalizedNotes),
                };
            }));
        }
        return reply.send([]);
    };
    Object.assign(__engineCtx, { getDbUserProfile, findDbUser, searchUsersHandler, resolveEquivalentUserIds, getFriendsHandler, getFriendRequestsHandler });
}

module.exports = { registerChunk029 };
