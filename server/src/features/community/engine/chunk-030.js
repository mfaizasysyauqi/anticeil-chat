"use strict";
const { evaluateFriendRequestPermission, kvGetFriends, kvAddFriendPair, kvGetFriendRequests, kvSaveFriendRequests, kvMarkDmAccepted } = require("../../users/permissions.service");
const { removeFriendPairKv } = require(".././kv-parity.service");

function registerChunk030(app, __engineCtx) {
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
                const senderIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
                const receiverIds = await __engineCtx.resolveEquivalentUserIds(ds, resolvedReceiverId);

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
                        await deliverNoteToDmChannel(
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
                await deliverNoteToDmChannel(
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
    Object.assign(__engineCtx, { sendFriendRequestHandler, deliverNoteToDmChannel, acceptFriendRequestHandler, ignoreFriendRequestHandler, deleteFriendHandler });
}

module.exports = { registerChunk030 };
