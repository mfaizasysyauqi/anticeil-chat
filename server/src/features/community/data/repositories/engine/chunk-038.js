"use strict";
const { enforceMessageRequestCreatePolicy, kvGetMessageRequests, kvSaveMessageRequests, kvMarkDmAccepted } = require("../../../../users/data/repositories/permissions.service");
const { resolveActorIdentity } = require("../notifications-audit.service");
const { isUserBannedFromHub, evaluateJoinRaidAndChallenge } = require("../moderation.service");
const { persistCoreStoreKv, updateServerInviteStatusKv } = require("../kv-parity.service");

function registerChunk038(app, __engineCtx) {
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
const createMessageRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const { receiverId, initialMessage, isSpam = false, mutualServers = 0 } = req.body || {};
        if (!receiverId) {
            return reply.status(400).send({ message: 'receiverId is required' });
        }
        const ds = await __engineCtx.getDb();
        const policy = await enforceMessageRequestCreatePolicy(__engineCtx.buildPolicyCtx(ds), {
            senderId: userId,
            receiverId,
            initialMessage: initialMessage || '',
            explicitSpam: Boolean(isSpam),
            mutualServers: Number(mutualServers || 0),
        });
        if (!policy.allowed) {
            return reply.status(policy.status || 403).send({
                error: policy.error || 'MESSAGE_REQUESTS_DISABLED',
                message: policy.message || 'Permintaan pesan tidak diterima oleh pengguna ini.',
            });
        }

        const id = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        let senderName = req.body?.senderName || req.principal?.name || 'Pengguna Anticeil';
        let senderUsername = req.body?.senderUsername || req.principal?.username || 'pengguna';
        let senderAvatar = req.body?.senderAvatar || req.principal?.imageUrl || null;
        let savedDb = false;
        if (ds && __engineCtx.dbReady) {
            try {
                const uRows = await ds.query('SELECT name, email, avatar FROM "user" WHERE id = $1', [userId]);
                if (uRows && uRows[0]) {
                    senderName = uRows[0].name || senderName;
                    senderUsername = (uRows[0].email ? uRows[0].email.split('@')[0] : senderUsername);
                    senderAvatar = uRows[0].avatar || senderAvatar;
                }
                await ds.query(
                    `INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, sender_username, sender_avatar, initial_message, is_spam, mutual_servers, created_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
                    [id, receiverId, userId, senderName, senderUsername, senderAvatar, initialMessage || '', Boolean(policy.isSpam), Number(policy.mutualServers || 0)]
                );
                savedDb = true;
            } catch (e) {}
        }
        if (!savedDb) {
            const existing = await kvGetMessageRequests();
            existing.unshift({
                id,
                receiverId,
                senderId: userId,
                senderName,
                senderUsername,
                senderAvatar,
                initialMessage: initialMessage || '',
                isSpam: Boolean(policy.isSpam),
                mutualServers: Number(policy.mutualServers || 0),
                createdAt: new Date().toISOString(),
            });
            await kvSaveMessageRequests(existing);
        }
        return reply.send({ success: true, id, isSpam: Boolean(policy.isSpam) });
    };
const acceptMessageRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        let targetDMChannel = null;
        if (ds && __engineCtx.dbReady) {
            try {
                const reqRows = await ds.query('SELECT * FROM anticeil_message_requests WHERE id = $1', [id]);
                if (reqRows && reqRows[0]) {
                    const r = reqRows[0];
                    const sortedIds = [String(r.receiver_id), String(r.sender_id)].sort();
                    const chId = `dm-${sortedIds[0]}-${sortedIds[1]}`;
                    await __engineCtx.deliverNoteToDmChannel(
                        ds,
                        { id: r.sender_id, name: r.sender_name, avatar: r.sender_avatar },
                        r.receiver_id,
                        r.initial_message || ''
                    );
                    await kvMarkDmAccepted(chId);
                    await ds.query(
                        `INSERT INTO anticeil_community_channels (id, name, category, hub_id, is_direct_message, dm_user_id)
                         VALUES ($1, $2, 'DIRECT MESSAGES', 'anticeil', true, $3)
                         ON CONFLICT (id) DO NOTHING`,
                        [chId, r.sender_name, r.sender_id]
                    );
                    targetDMChannel = { id: chId, name: r.sender_name, isDirectMessage: true, dmUserId: r.sender_id };
                }
                await ds.query('DELETE FROM anticeil_message_requests WHERE id = $1', [id]);
            } catch (e) {}
        }
        if (!targetDMChannel) {
            const kvReqs = await kvGetMessageRequests();
            const found = kvReqs.find(r => r.id === id);
            if (found) {
                const sortedIds = [String(found.receiverId), String(found.senderId)].sort();
                const chId = found.channelId || `dm-${sortedIds[0]}-${sortedIds[1]}`;
                await __engineCtx.deliverNoteToDmChannel(
                    null,
                    { id: found.senderId, name: found.senderName, avatar: found.senderAvatar },
                    found.receiverId,
                    found.initialMessage || ''
                );
                await kvMarkDmAccepted(chId);
                targetDMChannel = { id: chId, name: found.senderName, isDirectMessage: true, dmUserId: found.senderId };
                await kvSaveMessageRequests(kvReqs.filter(r => r.id !== id));
            }
        }
        return reply.send({ success: true, id, channel: targetDMChannel });
    };
    Object.assign(__engineCtx, { acceptServerInvitationHandler, rejectServerInvitationHandler, getMessageRequestsHandler, createMessageRequestHandler, acceptMessageRequestHandler });
}

module.exports = { registerChunk038 };
