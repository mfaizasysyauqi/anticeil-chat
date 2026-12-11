"use strict";
const crypto = require("crypto");
const { resolveActorIdentity } = require(".././notifications-audit.service");
const { isUserBannedFromHub, listActiveHubTimeouts, setMemberTimeoutInHub, assertColonyModerationPermission, deleteUserMessagesInHub } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk019(app, __engineCtx) {
const resolveInviteHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const rawCode = String(req.params?.code || '').trim();
        if (!rawCode) {
            return reply.status(400).send({ valid: false, errorCode: 'INVALID_CODE', message: 'Kode undangan wajib diisi.' });
        }

        try {
            const target = await __engineCtx.resolveInviteTarget(ds, rawCode);
            if (!target || !target.hub) {
                return reply.status(404).send({
                    valid: false,
                    errorCode: 'INVITE_NOT_FOUND',
                    message: 'Kode undangan tidak ditemukan, kedaluwarsa, atau sudah dicabut.',
                });
            }

            const { hub: h, invite, kind } = target;
            const pauseState = await __engineCtx.getColonyInvitePauseState(ds, h.id, h);
            let membersCount = 1;
            let alreadyMember = false;
            let isBanned = false;
            const reqUserId = __engineCtx.getReqUserId(req);
            const modCtx = __engineCtx.buildModerationCtx(ds);

            if (ds && __engineCtx.dbReady) {
                const countRows = await ds.query(
                    'SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1',
                    [h.id]
                );
                membersCount = Math.max(Number(countRows?.[0]?.cnt || 0), 1);

                if (reqUserId && reqUserId !== 'default-user') {
                    const [memRows, banCheck] = await Promise.all([
                        ds.query('SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1', [h.id, reqUserId]),
                        isUserBannedFromHub(modCtx, h.id, reqUserId),
                    ]);
                    alreadyMember = Boolean((h.owner_id && h.owner_id === reqUserId) || (memRows && memRows.length > 0));
                    isBanned = banCheck.banned;
                }
            } else {
                const memMap = __engineCtx.memoryHubMembers[h.id] || {};
                membersCount = Math.max(Object.keys(memMap).length, 1);
                if (reqUserId && reqUserId !== 'default-user') {
                    alreadyMember = Boolean((h.ownerId && h.ownerId === reqUserId) || memMap[reqUserId]);
                    const banCheck = await isUserBannedFromHub(modCtx, h.id, reqUserId);
                    isBanned = banCheck.banned;
                }
            }

            const expIso = invite?.expires_at || invite?.expiresAt || null;
            const isExpired = Boolean(expIso && new Date(expIso).getTime() <= Date.now());
            const maxUsesVal = Number(invite?.max_uses ?? invite?.maxUses ?? 0);
            const usesVal = Number(invite?.uses ?? 0);
            const isMaxed = Boolean(invite && maxUsesVal > 0 && usesVal >= maxUsesVal);

            let errorCode = null;
            let message = null;
            if (isBanned) {
                errorCode = 'USER_BANNED';
                message = 'Anda diblokir dari colony ini.';
            } else if (!alreadyMember && pauseState.paused) {
                errorCode = 'INVITES_PAUSED';
                message = pauseState.reason;
            } else if (isExpired) {
                errorCode = 'INVITE_EXPIRED';
                message = 'Tautan undangan ini sudah kedaluwarsa.';
            } else if (isMaxed) {
                errorCode = 'INVITE_MAX_USES';
                message = 'Batas pemakaian tautan undangan ini sudah habis.';
            }

            return reply.send({
                valid: !errorCode,
                code: invite?.code || (kind === 'vanity' ? h.custom_invite_vanity : h.invite_code) || rawCode,
                kind,
                colony: __engineCtx.formatHubSummary(h, membersCount, alreadyMember ? 'member' : 'guest'),
                inviterName: invite?.inviter_name || invite?.inviterName || `${h.name} (Colony Link)`,
                uses: usesVal,
                maxUses: maxUsesVal,
                expiresAt: expIso,
                isPaused: pauseState.paused,
                alreadyMember,
                isBanned,
                errorCode,
                message,
            });
        } catch (e) {
            console.error('[resolveInviteHandler] Error:', e);
            return reply.status(500).send({ valid: false, errorCode: 'INTERNAL_ERROR', message: 'Gagal memvalidasi kode undangan.' });
        }
    };
const getInvitesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        if (!hubId || hubId === 'anticeil') {
            return [];
        }
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_invites WHERE hub_id = $1 ORDER BY created_at DESC',
                    [hubId]
                );
                return (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    colonyId: r.hub_id,
                    code: r.code,
                    inviterId: r.inviter_id || null,
                    inviterName: r.inviter_name || 'Anggota',
                    channelId: r.channel_id || null,
                    uses: Number(r.uses || 0),
                    maxUses: Number(r.max_uses || 0),
                    expiresAt: r.expires_at || null,
                    createdAt: r.created_at,
                }));
            } catch (e) {
                console.error('[getInvitesHandler] Error:', e);
                return reply.status(500).send({ error: 'Gagal memuat daftar undangan' });
            }
        }
        return Array.isArray(__engineCtx.memoryInvites[hubId]) ? __engineCtx.memoryInvites[hubId] : [];
    };
const createInviteHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan untuk membuat tautan undangan.' });
        }
        if (!hubId || hubId === 'anticeil') {
            return reply.status(400).send({ error: 'INVALID_COLONY', message: 'Tidak dapat membuat kode undangan untuk ruang pesan langsung.' });
        }

        const { maxUses = 0, expiresAt = null, channelId = null } = req.body || {};

        if (ds && __engineCtx.dbReady) {
            try {
                const hubRows = await ds.query('SELECT id, owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                if (!hubRows || !hubRows[0]) {
                    return reply.status(404).send({ error: 'COLONY_NOT_FOUND', message: 'Colony tidak ditemukan.' });
                }
                const isOwner = hubRows[0].owner_id === userId;
                if (!isOwner) {
                    const memRows = await ds.query(
                        'SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
                        [hubId, userId]
                    );
                    if (!memRows || memRows.length === 0) {
                        return reply.status(403).send({ error: 'FORBIDDEN', message: 'Hanya anggota colony yang dapat membuat tautan undangan.' });
                    }
                }
            } catch (e) {
                return reply.status(500).send({ error: 'Gagal memverifikasi keanggotaan colony.' });
            }
        }

        const code = await __engineCtx.generateUniqueInviteCode(ds);
        const id = `inv_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const actorProfile = await __engineCtx.getDbUserProfile(ds, userId).catch(() => null);
        const inviterName = actorProfile?.name || req.principal?.name || 'Anggota';
        const newInvite = {
            id,
            hubId,
            colonyId: hubId,
            code,
            inviterId: userId,
            inviterName,
            channelId: channelId || null,
            uses: 0,
            maxUses: Math.max(0, Number(maxUses) || 0),
            expiresAt: expiresAt || null,
            createdAt: new Date().toISOString(),
        };

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `INSERT INTO anticeil_community_invites
                        (id, hub_id, code, inviter_id, inviter_name, channel_id, max_uses, uses, expires_at, created_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                    [id, hubId, code, userId, inviterName, newInvite.channelId, newInvite.maxUses, 0, newInvite.expiresAt, newInvite.createdAt]
                );
            } catch (e) {
                console.error('[createInviteHandler] Error inserting invite:', e);
                return reply.status(500).send({ error: 'INVITE_CREATE_FAILED', message: 'Gagal menyimpan tautan undangan ke database.' });
            }
        }
        if (!__engineCtx.memoryInvites[hubId]) __engineCtx.memoryInvites[hubId] = [];
        __engineCtx.memoryInvites[hubId].unshift(newInvite);
        await persistCoreStoreKv('invites', __engineCtx.memoryInvites);
        await __engineCtx.auditAction(req, ds, hubId, 'INVITE_CREATE', code, { _targetId: id, maxUses: newInvite.maxUses, expiresAt: newInvite.expiresAt });
        if (app.io) app.io.emit('COMMUNITY_INVITE_CREATED', newInvite);
        return reply.status(201).send(newInvite);
    };
const deleteInviteHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, inviteId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const userId = perm.callerId;

        let deletedCode = inviteId;
        if (ds && __engineCtx.dbReady) {
            try {
                const deleted = await ds.query(
                    'DELETE FROM anticeil_community_invites WHERE hub_id = $1 AND (id = $2 OR LOWER(code) = LOWER($2)) RETURNING id, code',
                    [hubId, inviteId]
                );
                if (!deleted || deleted.length === 0) {
                    return reply.status(404).send({ error: 'INVITE_NOT_FOUND', message: 'Tautan undangan tidak ditemukan.' });
                }
                deletedCode = deleted[0].code || inviteId;
            } catch (e) {
                console.error('[deleteInviteHandler] Error deleting invite:', e);
                return reply.status(500).send({ error: 'INVITE_DELETE_FAILED', message: 'Gagal mencabut undangan.' });
            }
        }
        if (__engineCtx.memoryInvites[hubId]) {
            __engineCtx.memoryInvites[hubId] = __engineCtx.memoryInvites[hubId].filter(
                i => i.id !== inviteId && String(i.code || '').toLowerCase() !== String(inviteId).toLowerCase()
            );
            await persistCoreStoreKv('invites', __engineCtx.memoryInvites);
        }
        await __engineCtx.auditAction(req, ds, hubId, 'INVITE_REVOKE', deletedCode, { _targetId: inviteId });
        if (app.io) app.io.emit('COMMUNITY_INVITE_DELETED', { hubId, inviteId });
        return { success: true, id: inviteId, code: deletedCode };
    };
const regeneratePrimaryInviteHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan.' });
        }
        if (!hubId || hubId === 'anticeil') {
            return reply.status(400).send({ error: 'INVALID_COLONY', message: 'Colony utama tidak mendukung reset kode undangan.' });
        }

        if (ds && __engineCtx.dbReady) {
            const hubRows = await ds.query('SELECT id, owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
            if (!hubRows || !hubRows[0]) {
                return reply.status(404).send({ error: 'COLONY_NOT_FOUND', message: 'Colony tidak ditemukan.' });
            }
            const isOwner = hubRows[0].owner_id === userId;
            if (!isOwner && hubRows[0].owner_id) {
                const memRows = await ds.query(
                    'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
                    [hubId, userId]
                );
                const role = memRows?.[0]?.role;
                if (role !== 'owner' && role !== 'admin') {
                    return reply.status(403).send({ error: 'FORBIDDEN', message: 'Hanya Pemilik atau Admin colony yang dapat mengatur ulang kode undangan utama.' });
                }
            }
        }

        const newCode = await __engineCtx.generateUniqueInviteCode(ds);
        if (ds && __engineCtx.dbReady) {
            await ds.query('UPDATE anticeil_community_hubs SET invite_code = $1, updated_at = NOW() WHERE id = $2', [newCode, hubId]);
        }
        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === hubId);
        if (idx >= 0) __engineCtx.memoryHubs[idx].inviteCode = newCode;

        await __engineCtx.auditAction(req, ds, hubId, 'INVITE_PRIMARY_REGENERATED', newCode, { _targetId: hubId });
        if (app.io) app.io.emit('COMMUNITY_HUB_UPDATED', { id: hubId, inviteCode: newCode });
        return { success: true, inviteCode: newCode };
    };
const getBansHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_bans WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                if (rows) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        userId: r.user_id,
                        userName: r.user_name || 'Pengguna',
                        userEmail: r.user_email || '',
                        reason: r.reason || '',
                        bannedByName: r.banned_by_name || 'Admin',
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        return __engineCtx.memoryBans[hubId] || [];
    };
const createBanHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const { userId, userName, userEmail, reason = 'Melanggar aturan komunitas', deleteMessageDays = 0 } = req.body || {};
        if (!userId) return reply.status(400).send({ message: 'User ID is required' });
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        const banActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
        const targetDisplay = userName || await __engineCtx.resolveMemberDisplayName(ds, userId);
        const id = `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const cleanDeleteDays = Math.max(0, Math.min(7, Number(deleteMessageDays || 0)));
        const newBan = {
            id,
            hubId,
            userId,
            userName: targetDisplay,
            userEmail: userEmail || '',
            reason,
            bannedByName: banActor.actorName,
            deleteMessageDays: cleanDeleteDays,
            createdAt: new Date().toISOString()
        };

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_bans (id, hub_id, user_id, user_name, user_email, reason, banned_by_name, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (hub_id, user_id) DO UPDATE SET reason = $6',
                    [id, hubId, userId, newBan.userName, newBan.userEmail, reason, newBan.bannedByName, newBan.createdAt]
                );
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [hubId, userId]);
            } catch (e) {}
        }
        if (!__engineCtx.memoryBans[hubId]) __engineCtx.memoryBans[hubId] = [];
        __engineCtx.memoryBans[hubId] = [newBan, ...__engineCtx.memoryBans[hubId].filter(b => b.userId !== userId)];
        if (__engineCtx.memoryHubMembers[hubId]) {
            delete __engineCtx.memoryHubMembers[hubId][userId];
            await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        }
        await persistCoreStoreKv('bans', __engineCtx.memoryBans);

        const deletedMessagesCount = cleanDeleteDays > 0
            ? await deleteUserMessagesInHub(modCtx, { hubId, userId, deleteMessageDays: cleanDeleteDays })
            : 0;

        await __engineCtx.auditAction(req, ds, hubId, 'MEMBER_BAN', newBan.userName, {
            _targetId: userId,
            reason,
            deleteMessageDays: cleanDeleteDays,
            deletedMessagesCount,
        });
        if (app.io) app.io.emit('COMMUNITY_USER_BANNED', { hubId, userId });
        return reply.status(201).send({ ...newBan, deletedMessagesCount });
    };
const deleteBanHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_bans WHERE hub_id = $1 AND (user_id = $2 OR id = $2)', [hubId, userId]);
            } catch (e) {}
        }
        if (__engineCtx.memoryBans[hubId]) {
            __engineCtx.memoryBans[hubId] = __engineCtx.memoryBans[hubId].filter(b => b.userId !== userId && b.id !== userId);
            await persistCoreStoreKv('bans', __engineCtx.memoryBans);
        }
        await __engineCtx.auditAction(req, ds, hubId, 'MEMBER_UNBAN', await __engineCtx.resolveMemberDisplayName(ds, userId), { _targetId: userId });
        if (app.io) app.io.emit('COMMUNITY_USER_UNBANNED', { hubId, userId });
        return { success: true, userId };
    };
const getTimeoutsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'timeout_members');
        if (!perm) return;
        return listActiveHubTimeouts(__engineCtx.buildModerationCtx(ds), hubId);
    };
const timeoutMemberHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const { durationSeconds = 300, reason = '' } = req.body || {};
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'timeout_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const actor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
        const targetName = await __engineCtx.resolveMemberDisplayName(ds, userId);
        const timeout = await setMemberTimeoutInHub(modCtx, {
            hubId,
            userId,
            durationSeconds: durationSeconds === null ? 0 : Number(durationSeconds),
            reason: String(reason || ''),
            moderatorId: perm.callerId,
            moderatorName: actor.actorName,
            targetName,
        });
        return { success: true, hubId, userId, timeout };
    };
    Object.assign(__engineCtx, { resolveInviteHandler, getInvitesHandler, createInviteHandler, deleteInviteHandler, regeneratePrimaryInviteHandler, getBansHandler, createBanHandler, deleteBanHandler, getTimeoutsHandler, timeoutMemberHandler });
}

module.exports = { registerChunk019 };
