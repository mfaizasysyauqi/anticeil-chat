"use strict";
const { kvGetMessageRequests } = require("../../users/permissions.service");
const { resolveActorIdentity } = require(".././notifications-audit.service");
const { isUserBannedFromHub, evaluateJoinRaidAndChallenge } = require(".././moderation.service");
const { persistCoreStoreKv, setBlockedUserKv, removeFriendPairKv, listServerInvitesKv, addServerInviteKv, updateServerInviteStatusKv, buildOfflineUserRecord, listOfflineUsers } = require(".././kv-parity.service");

function registerChunk023(app, __engineCtx) {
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
const getServerInvitationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        let myIds = [String(userId)];
        if (ds && __engineCtx.dbReady) {
            try {
                myIds = await __engineCtx.resolveEquivalentUserIds(ds, userId);
                const rows = await ds.query(`
                    SELECT 
                        si.id,
                        si.hub_id as "serverId",
                        h.name as "serverName",
                        h.description as "serverDescription",
                        h.icon_url as "serverIconUrl",
                        COALESCE(NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''), ui.email, 'Admin') as "inviterName",
                        ui.email as "inviterEmail",
                        ui."imageUrl" as "inviterAvatar",
                        si.created_at as "createdAt",
                        (SELECT COUNT(*) FROM anticeil_community_members cm WHERE cm.hub_id = si.hub_id) as "membersCount"
                    FROM anticeil_server_invitations si
                    JOIN anticeil_community_hubs h ON si.hub_id = h.id
                    LEFT JOIN "user" u ON si.inviter_id = u.id
                    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                    WHERE si.invitee_id = ANY($1::varchar[]) AND si.status = 'pending'
                    ORDER BY si.created_at DESC
                `, [myIds]);

                return reply.send((rows || []).map(r => ({
                    id: r.id,
                    serverId: r.serverId,
                    serverName: r.serverName,
                    serverDescription: r.serverDescription || 'Komunitas Anticeil untuk kolaborasi dan obrolan santai.',
                    serverIconUrl: r.serverIconUrl || null,
                    inviterName: r.inviterName,
                    inviterUsername: r.inviterEmail ? r.inviterEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null,
                    inviterAvatar: r.inviterAvatar || null,
                    createdAt: new Date(r.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
                    membersCount: Number(r.membersCount || 1)
                })));
            } catch (e) {
                console.error('[getServerInvitationsHandler] Error:', e);
            }
        }
        const seen = new Set();
        const kvInvs = [];
        for (const uid of myIds) {
            const list = await listServerInvitesKv(uid);
            for (const inv of list || []) {
                if (inv?.status === 'pending' && inv?.id && !seen.has(inv.id)) {
                    seen.add(inv.id);
                    kvInvs.push(inv);
                }
            }
        }
        return reply.send(kvInvs);
    };
const inviteUserToHubHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const inviterId = perm.callerId;
        const { targetUserId, targetUsername } = req.body || {};
        if (!targetUserId && !targetUsername) {
            return reply.status(400).send({ success: false, message: 'Target user ID atau username wajib diisi' });
        }
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                let targetUser = null;
                if (targetUserId) targetUser = await __engineCtx.getDbUserProfile(ds, targetUserId);
                if (!targetUser && targetUsername) targetUser = await __engineCtx.findDbUser(ds, targetUsername);

                if (!targetUser) {
                    return reply.status(404).send({ success: false, code: 'USER_NOT_FOUND', message: 'Pengguna tidak ditemukan di database' });
                }

                // Check if already a member of the server
                const memberRows = await ds.query(
                    'SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2',
                    [hubId, targetUser.id]
                );
                if (memberRows && memberRows.length > 0) {
                    return reply.send({ success: false, alreadyMember: true, message: `Pengguna @${targetUser.username || targetUser.name} sudah menjadi anggota server ini` });
                }

                // Check if already pending invitation
                const pendingRows = await ds.query(
                    'SELECT 1 FROM anticeil_server_invitations WHERE hub_id = $1 AND invitee_id = $2 AND status = $3',
                    [hubId, targetUser.id, 'pending']
                );
                if (pendingRows && pendingRows.length > 0) {
                    return reply.send({ success: false, alreadyInvited: true, message: `Undangan sudah pernah dikirim ke @${targetUser.username || targetUser.name}` });
                }

                const invId = `sinv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                await ds.query(
                    'INSERT INTO anticeil_server_invitations (id, hub_id, inviter_id, invitee_id, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, invitee_id) DO UPDATE SET status = $5, created_at = NOW()',
                    [invId, hubId, inviterId, targetUser.id, 'pending']
                );

                if (app.io) {
                    app.io.emit('COMMUNITY_SERVER_INVITATION_RECEIVED', { hubId, inviteeId: targetUser.id });
                }

                return reply.send({ success: true, message: `Undangan ke server berhasil dikirim ke ${targetUser.name}!`, user: targetUser });
            } catch (e) {
                console.error('[inviteUserToHubHandler] Error:', e);
                return reply.status(500).send({ success: false, message: 'Gagal mengirim undangan server' });
            }
        }
        const users = await listOfflineUsers(targetUserId || targetUsername, 10);
        const matched = targetUserId
            ? users.find(u => u.id === targetUserId) || await buildOfflineUserRecord(targetUserId)
            : users[0];
        if (!matched) {
            return reply.status(404).send({ success: false, code: 'USER_NOT_FOUND', message: 'Pengguna tidak ditemukan' });
        }
        const hub = __engineCtx.memoryHubs.find(h => h.id === hubId) || { id: hubId, name: hubId, description: '' };
        const actor = await buildOfflineUserRecord(inviterId);
        const invItem = {
            id: `sinv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            serverId: hubId,
            serverName: hub.name || 'Colony',
            serverDescription: hub.description || 'Komunitas Anticeil',
            serverIconUrl: hub.iconUrl || null,
            inviterName: actor.name || 'Admin',
            inviterUsername: actor.username || null,
            inviterAvatar: actor.avatar || null,
            recipientId: matched.id,
            status: 'pending',
            createdAt: new Date().toISOString(),
            membersCount: Object.keys(__engineCtx.memoryHubMembers[hubId] || {}).length || 1,
        };
        await addServerInviteKv(invItem);
        if (app.io) app.io.emit('COMMUNITY_SERVER_INVITATION_RECEIVED', { hubId, inviteeId: matched.id });
        return reply.send({ success: true, message: `Undangan ke server berhasil dikirim ke ${matched.name}!`, user: matched });
    };
const acceptServerInvitationHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const invRows = await ds.query(
                    'SELECT * FROM anticeil_server_invitations WHERE id = $1 AND invitee_id = $2',
                    [id, userId]
                );
                if (!invRows || !invRows[0]) {
                    return reply.status(404).send({ success: false, message: 'Undangan tidak ditemukan' });
                }
                const inv = invRows[0];
                const modCtxInv = __engineCtx.buildModerationCtx(ds);
                const banCheckInv = await isUserBannedFromHub(modCtxInv, inv.hub_id, userId);
                if (banCheckInv.banned) {
                    return reply.status(403).send({ success: false, error: 'USER_BANNED', message: 'Anda diblokir dari colony ini dan tidak dapat bergabung.' });
                }
                const pauseStateInv = await __engineCtx.getColonyInvitePauseState(ds, inv.hub_id);
                if (pauseStateInv.paused) {
                    return reply.status(403).send({ success: false, error: 'INVITES_PAUSED', message: pauseStateInv.reason });
                }
                const raidCheckInv = await evaluateJoinRaidAndChallenge(modCtxInv, {
                    hubId: inv.hub_id,
                    hubName: inv.hub_name || inv.hub_id,
                    userId,
                    req,
                });
                if (!raidCheckInv.allowed) {
                    return reply.status(raidCheckInv.status).send({
                        success: false,
                        error: raidCheckInv.error,
                        message: raidCheckInv.message,
                        ...(raidCheckInv.challenge ? { challenge: raidCheckInv.challenge } : {}),
                    });
                }
                const memId = `mem_${inv.hub_id}_${userId}`;
                await ds.query(
                    'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING',
                    [memId, inv.hub_id, userId, 'member', 'Anggota']
                );
                await __engineCtx.kvSet(`colony_member_joined_${inv.hub_id}_${userId}`, new Date().toISOString()).catch(() => {});
                await ds.query('DELETE FROM anticeil_server_invitations WHERE id = $1', [id]);

                // Fetch hub details to return to frontend
                const hubRows = await ds.query('SELECT * FROM anticeil_community_hubs WHERE id = $1', [inv.hub_id]);
                let hub = null;
                if (hubRows && hubRows[0]) {
                    const r = hubRows[0];
                    hub = {
                        id: r.id,
                        name: r.name,
                        iconType: r.icon_type || 'code',
                        initials: r.initials || (r.name || 'SV').slice(0, 2).toUpperCase(),
                        description: r.description || '',
                        inviteCode: r.invite_code,
                        customInviteVanity: r.custom_invite_vanity || null,
                        color: r.color || 'bg-indigo-600',
                        iconUrl: r.icon_url || null,
                        role: 'member'
                    };
                }

                if (app.io) {
                    app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: inv.hub_id, userId });
                }
                const invActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId, fallbackName: await __engineCtx.resolveMemberDisplayName(ds, userId) });
                await __engineCtx.dispatchColonySystemMessage(ds, {
                    hub: hubRows?.[0] ? __engineCtx.formatHubSummary(hubRows[0], 1, 'member') : hub,
                    kind: 'welcome',
                    actorId: userId,
                    actorName: invActor.actorName,
                    actorAvatar: invActor.actorAvatar || null,
                }).catch(() => {});

                return reply.send({ success: true, hub });
            } catch (e) {
                console.error('[acceptServerInvitationHandler] Error:', e);
                return reply.status(500).send({ success: false, message: 'Gagal menerima undangan server' });
            }
        }
        const inv = await updateServerInviteStatusKv(id, 'accepted');
        if (!inv) {
            return reply.status(404).send({ success: false, message: 'Undangan tidak ditemukan' });
        }
        const modCtxKvInv = __engineCtx.buildModerationCtx(ds);
        const banCheckKvInv = await isUserBannedFromHub(modCtxKvInv, inv.serverId, userId);
        if (banCheckKvInv.banned) {
            return reply.status(403).send({ success: false, error: 'USER_BANNED', message: 'Anda diblokir dari colony ini dan tidak dapat bergabung.' });
        }
        const pauseStateKvInv = await __engineCtx.getColonyInvitePauseState(ds, inv.serverId);
        if (pauseStateKvInv.paused) {
            return reply.status(403).send({ success: false, error: 'INVITES_PAUSED', message: pauseStateKvInv.reason });
        }
        if (!__engineCtx.memoryHubMembers[inv.serverId]) __engineCtx.memoryHubMembers[inv.serverId] = {};
        __engineCtx.memoryHubMembers[inv.serverId][userId] = 'member';
        await __engineCtx.kvSet(`colony_member_joined_${inv.serverId}_${userId}`, new Date().toISOString()).catch(() => {});
        await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        const hub = __engineCtx.memoryHubs.find(h => h.id === inv.serverId) || null;
        if (app.io) app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: inv.serverId, userId });
        if (hub) {
            const invActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId, fallbackName: 'Anggota Baru' });
            await __engineCtx.dispatchColonySystemMessage(ds, {
                hub,
                kind: 'welcome',
                actorId: userId,
                actorName: invActor.actorName,
                actorAvatar: invActor.actorAvatar || null,
            }).catch(() => {});
        }
        return reply.send({ success: true, hub: hub ? { ...hub, role: 'member' } : { id: inv.serverId, name: inv.serverName, role: 'member' } });
    };
const rejectServerInvitationHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'DELETE FROM anticeil_server_invitations WHERE id = $1 AND invitee_id = $2',
                    [id, userId]
                );
                return reply.send({ success: true, id });
            } catch (e) {
                console.error('[rejectServerInvitationHandler] Error:', e);
            }
        }
        await updateServerInviteStatusKv(id, 'rejected');
        return reply.send({ success: true, id });
    };
const getMessageRequestsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_message_requests WHERE receiver_id = $1 ORDER BY created_at DESC',
                    [userId]
                );
                return reply.send(rows.map(r => ({
                    id: r.id,
                    userId: r.sender_id,
                    name: r.sender_name,
                    username: r.sender_username,
                    avatar: r.sender_avatar,
                    initialMessage: r.initial_message,
                    isSpam: r.is_spam,
                    mutualServers: r.mutual_servers,
                    date: new Date(r.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                })));
            } catch (e) {}
        }
        const kvReqs = await kvGetMessageRequests();
        const mine = kvReqs.filter(r => r.receiverId === userId);
        return reply.send(mine.map(r => ({
            id: r.id,
            userId: r.senderId,
            name: r.senderName,
            username: r.senderUsername,
            avatar: r.senderAvatar,
            initialMessage: r.initialMessage,
            isSpam: Boolean(r.isSpam),
            mutualServers: Number(r.mutualServers || 0),
            date: new Date(r.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        })));
    };
    Object.assign(__engineCtx, { blockUserHandler, unblockUserHandler, getServerInvitationsHandler, inviteUserToHubHandler, acceptServerInvitationHandler, rejectServerInvitationHandler, getMessageRequestsHandler });
}

module.exports = { registerChunk023 };
