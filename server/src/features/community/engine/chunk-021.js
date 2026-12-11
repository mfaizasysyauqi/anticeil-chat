"use strict";
const { DEFAULT_PERMISSIONS_SETTINGS, DEFAULT_PRIVACY_SETTINGS, loadUserFullSettings, evaluateFriendRequestPermission, kvGetFriends, kvAddFriendPair, kvGetFriendRequests, kvSaveFriendRequests, kvMarkDmAccepted } = require("../../users/permissions.service");
const { listOfflineUsers } = require(".././kv-parity.service");

function registerChunk021(app, __engineCtx) {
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
const sendFriendRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { targetUsername, targetUserId } = req.body || {};
        if (!targetUsername && !targetUserId) {
            return reply.status(400).send({ message: 'Target username atau user ID wajib diisi' });
        }
        const ds = await __engineCtx.getDb();
        const id = `freq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        let sender = null;
        let receiver = null;

        if (ds && __engineCtx.dbReady) {
            sender = await __engineCtx.getDbUserProfile(ds, userId);
            if (targetUserId) receiver = await __engineCtx.getDbUserProfile(ds, targetUserId);
            if (!receiver && targetUsername) receiver = await __engineCtx.findDbUser(ds, targetUsername);
        }

        const senderName = sender?.name || req.body?.senderName || req.principal?.name || 'Pengguna Anticeil';
        const senderUsername = sender?.username || req.body?.senderUsername || req.principal?.username || 'user';
        const senderAvatar = sender?.avatar || req.body?.senderAvatar || req.principal?.imageUrl || null;

        const resolvedReceiverId = receiver?.id || targetUserId || targetUsername;
        const resolvedReceiverName = receiver?.name || targetUsername || 'Teman';

        if (resolvedReceiverId === userId) {
            return reply.status(400).send({ message: 'Tidak bisa menambahkan diri sendiri sebagai teman' });
        }

        const rawNote = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
        const frPolicy = await evaluateFriendRequestPermission(__engineCtx.buildPolicyCtx(ds), userId, resolvedReceiverId);
        if (!frPolicy.allowed) {
            return reply.status(frPolicy.status || 403).send({
                error: frPolicy.error || 'FRIEND_REQUEST_RESTRICTED',
                message: frPolicy.message || 'Pengguna ini tidak menerima permintaan pertemanan sesuai pengaturan privasi mereka.',
            });
        }

        if (ds && __engineCtx.dbReady) {
            try {
                const senderIds = await resolveEquivalentUserIds(ds, userId);
                const receiverIds = await resolveEquivalentUserIds(ds, resolvedReceiverId);

                // Check if either user has blocked the other
                const blockedRows = await ds.query(
                    'SELECT 1 FROM anticeil_blocked_users WHERE (user_id = ANY($1) AND blocked_user_id = ANY($2)) OR (user_id = ANY($2) AND blocked_user_id = ANY($1))',
                    [senderIds, receiverIds]
                );
                if (blockedRows && blockedRows.length > 0) {
                    return reply.status(403).send({ message: 'Tidak dapat mengirim permintaan pertemanan karena salah satu pengguna memblokir' });
                }

                // Check if already friends
                const existingFriends = await ds.query(
                    'SELECT 1 FROM anticeil_friends WHERE (user_id = ANY($1) AND friend_id = ANY($2)) OR (user_id = ANY($2) AND friend_id = ANY($1))',
                    [senderIds, receiverIds]
                );
                if (existingFriends && existingFriends.length > 0) {
                    return reply.status(400).send({ message: 'Sudah berteman dengan pengguna ini' });
                }

                // Check if friend request already exists
                const existingReqs = await ds.query(
                    'SELECT id, sender_id, receiver_id FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))',
                    [senderIds, receiverIds]
                );
                if (existingReqs && existingReqs.length > 0) {
                    const reverseReq = existingReqs.find((r) => receiverIds.includes(r.sender_id) && senderIds.includes(r.receiver_id));
                    if (reverseReq) {
                        const fId1 = `friend_${Date.now()}_1`;
                        const fId2 = `friend_${Date.now()}_2`;
                        const otherName = resolvedReceiverName;
                        const otherUsername = receiver?.username || targetUsername || 'user';
                        const otherAvatar = receiver?.avatar || null;
                        const otherEmail = receiver?.email || null;
                        await ds.query(
                            'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                            [fId1, userId, resolvedReceiverId, otherName, otherUsername, otherAvatar, otherEmail, 'accepted']
                        );
                        await ds.query(
                            'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                            [fId2, resolvedReceiverId, userId, senderName, senderUsername, senderAvatar, sender?.email || null, 'accepted']
                        );
                        await ds.query(
                            'DELETE FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))',
                            [senderIds, receiverIds]
                        );
                        if (app.io) {
                            app.io.emit('COMMUNITY_FRIEND_REQUEST_ACCEPTED', {
                                userId,
                                friendId: resolvedReceiverId,
                                userIds: senderIds,
                                friendIds: receiverIds,
                            });
                        }
                        return reply.send({ success: true, autoAccepted: true, friendId: resolvedReceiverId, message: `Sekarang berteman dengan ${resolvedReceiverName}` });
                    }
                    return reply.status(400).send({ message: 'Permintaan pertemanan sudah dikirim sebelumnya' });
                }

                await ds.query(
                    'INSERT INTO anticeil_friend_requests (id, sender_id, sender_name, sender_username, sender_avatar, receiver_id, receiver_name, note, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
                    [id, userId, senderName, senderUsername, senderAvatar, resolvedReceiverId, resolvedReceiverName, rawNote || null, 'pending']
                );
                if (app.io) {
                    app.io.emit('COMMUNITY_FRIEND_REQUEST_SENT', {
                        senderId: userId,
                        receiverId: resolvedReceiverId,
                        senderIds,
                        receiverIds,
                    });
                }
                return reply.send({ success: true, id, message: `Permintaan pertemanan dikirim ke ${resolvedReceiverName}` });
            } catch (e) {
                console.error('[sendFriendRequestHandler] Error:', e);
            }
        }
        const kvFriends = await kvGetFriends(userId);
        if (kvFriends.some(f => f.id === resolvedReceiverId)) {
            return reply.status(400).send({ message: 'Sudah berteman dengan pengguna ini' });
        }
        const kvReqs = await kvGetFriendRequests();
        if (kvReqs.some(r => r.senderId === userId && r.receiverId === resolvedReceiverId)) {
            return reply.status(400).send({ message: 'Permintaan pertemanan sudah dikirim sebelumnya' });
        }
        const reverseKv = kvReqs.find(r => r.senderId === resolvedReceiverId && r.receiverId === userId);
        if (reverseKv) {
            await kvAddFriendPair(
                { id: userId, name: senderName, username: senderUsername, avatar: senderAvatar },
                { id: resolvedReceiverId, name: resolvedReceiverName, username: receiver?.username || targetUsername || null, avatar: receiver?.avatar || null }
            );
            await kvSaveFriendRequests(kvReqs.filter(r => r.id !== reverseKv.id));
            return reply.send({ success: true, autoAccepted: true, friendId: resolvedReceiverId, message: `Sekarang berteman dengan ${resolvedReceiverName}` });
        }
        kvReqs.unshift({
            id,
            senderId: userId,
            senderName,
            senderUsername,
            senderAvatar,
            receiverId: resolvedReceiverId,
            receiverName: resolvedReceiverName,
            receiverUsername: receiver?.username || targetUsername || null,
            receiverAvatar: receiver?.avatar || null,
            note: rawNote || null,
            status: 'pending',
            createdAt: new Date().toISOString(),
        });
        await kvSaveFriendRequests(kvReqs);
        return reply.send({ success: true, id, message: `Permintaan pertemanan dikirim ke ${resolvedReceiverName}` });
    };
const deliverNoteToDmChannel = async (ds, senderInfo, receiverId, noteText) => {
        if (!noteText || !String(noteText).trim()) return;
        const sortedIds = [String(receiverId), String(senderInfo.id)].sort();
        const canonicalDmId = `dm-${sortedIds[0]}-${sortedIds[1]}`;
        const msgId = `msg-fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const createdAt = new Date().toISOString();
        const noteMsg = {
            id: msgId,
            channelId: canonicalDmId,
            senderId: senderInfo.id,
            senderName: senderInfo.name || 'Pengguna Anticeil',
            senderEmail: senderInfo.email || 'user@anticeil.com',
            senderAvatar: senderInfo.avatar || null,
            senderRole: 'member',
            content: String(noteText).trim(),
            createdAt,
            attachments: [],
            reactions: {},
            replyTo: null,
        };
        await kvMarkDmAccepted(canonicalDmId);
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `INSERT INTO anticeil_community_channels (id, name, category, hub_id, is_direct_message, dm_user_id)
                     VALUES ($1, $2, 'DIRECT MESSAGES', 'anticeil', true, $3)
                     ON CONFLICT (id) DO NOTHING`,
                    [canonicalDmId, noteMsg.senderName, senderInfo.id]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
                    [msgId, canonicalDmId, noteMsg.senderId, noteMsg.senderName, noteMsg.senderEmail, noteMsg.senderAvatar, 'member', noteMsg.content, '[]', '{}', createdAt, null]
                );
            } catch {}
        }
        if (!__engineCtx.memoryMessages[canonicalDmId]) __engineCtx.memoryMessages[canonicalDmId] = [];
        __engineCtx.memoryMessages[canonicalDmId].push(noteMsg);
        if (app.io) app.io.emit('COMMUNITY_CHAT_MESSAGE', noteMsg);
    };
    Object.assign(__engineCtx, { searchUsersHandler, resolveEquivalentUserIds, getFriendsHandler, getFriendRequestsHandler, sendFriendRequestHandler, deliverNoteToDmChannel });
}

module.exports = { registerChunk021 };
