"use strict";
const { env } = require("../../../config/env");
const { resolveActorIdentity } = require(".././notifications-audit.service");
const { isUserBannedFromHub, evaluateJoinRaidAndChallenge } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk024(app, __engineCtx) {
const joinColonyHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        const { colonyId, inviteCode, user: joinUser, userId: bodyUserId } = req.body || {};
        const authUserId = __engineCtx.getReqUserId(req);
        const reqUserId = authUserId && authUserId !== 'default-user' ? authUserId : (bodyUserId || joinUser?.id);
        if (!reqUserId || reqUserId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Silakan login terlebih dahulu untuk bergabung ke colony.' });
        }

        const rawInviteCode = typeof inviteCode === 'string' ? inviteCode.trim() : '';

        if (ds && __engineCtx.dbReady) {
            try {
                let h = null;
                let matchedInvite = null;

                if (rawInviteCode) {
                    const resolved = await __engineCtx.resolveInviteTarget(ds, rawInviteCode);
                    if (!resolved) {
                        return reply.status(404).send({
                            error: 'INVITE_NOT_FOUND',
                            message: 'Kode undangan tidak valid, sudah kedaluwarsa, atau telah dicabut.',
                        });
                    }
                    h = resolved.hub;
                    matchedInvite = resolved.invite;
                } else if (colonyId) {
                    const hubRows = await ds.query(
                        "SELECT * FROM anticeil_community_hubs WHERE id = $1 AND id != 'anticeil' LIMIT 1",
                        [colonyId]
                    );
                    h = hubRows?.[0] || null;
                }

                if (!h) {
                    return reply.status(404).send({
                        error: 'COLONY_NOT_FOUND',
                        message: 'Colony atau kode undangan tidak ditemukan.',
                    });
                }

                const eqIds = await __engineCtx.resolveEquivalentUserIds(ds, reqUserId);
                const banRows = await ds.query(
                    'SELECT reason FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) LIMIT 1',
                    [h.id, eqIds]
                );
                if (banRows && banRows.length > 0) {
                    return reply.status(403).send({
                        error: 'USER_BANNED',
                        message: 'Anda diblokir dari colony ini dan tidak dapat bergabung.',
                    });
                }

                const existingMem = await ds.query(
                    'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) LIMIT 1',
                    [h.id, eqIds]
                );
                const isOwner = Boolean(h.owner_id && eqIds.includes(String(h.owner_id)));
                const isAlreadyMember = isOwner || Boolean(existingMem && existingMem.length > 0);

                if (!isAlreadyMember) {
                    const isPrivateHub = h.is_public === false || h.visibility === 'private';
                    if (!rawInviteCode && isPrivateHub) {
                        return reply.status(403).send({
                            error: 'INVITE_REQUIRED',
                            message: 'Colony ini bersifat privat dan memerlukan tautan atau kode undangan yang valid.',
                        });
                    }

                    if (rawInviteCode) {
                        const pauseState = await __engineCtx.getColonyInvitePauseState(ds, h.id, h);
                        if (pauseState.paused) {
                            return reply.status(403).send({
                                error: 'INVITES_PAUSED',
                                message: pauseState.reason,
                            });
                        }

                        if (matchedInvite) {
                            const expMs = matchedInvite.expires_at ? new Date(matchedInvite.expires_at).getTime() : NaN;
                            if (matchedInvite.expires_at && !Number.isNaN(expMs) && expMs <= Date.now()) {
                                return reply.status(410).send({
                                    error: 'INVITE_EXPIRED',
                                    message: 'Tautan undangan ini sudah kedaluwarsa.',
                                });
                            }

                            const incRows = await ds.query(
                                `UPDATE anticeil_community_invites
                                 SET uses = COALESCE(uses, 0) + 1
                                 WHERE id = $1
                                   AND (expires_at IS NULL OR expires_at > NOW())
                                   AND (COALESCE(max_uses, 0) = 0 OR COALESCE(uses, 0) < max_uses)
                                 RETURNING *`,
                                [matchedInvite.id]
                            );
                            if (!incRows || incRows.length === 0) {
                                const latestRows = await ds.query(
                                    'SELECT expires_at FROM anticeil_community_invites WHERE id = $1 LIMIT 1',
                                    [matchedInvite.id]
                                );
                                const latest = latestRows?.[0];
                                const expiredNow = latest?.expires_at && new Date(latest.expires_at).getTime() <= Date.now();
                                return reply.status(410).send({
                                    error: expiredNow ? 'INVITE_EXPIRED' : 'INVITE_MAX_USES',
                                    message: expiredNow
                                        ? 'Tautan undangan ini sudah kedaluwarsa.'
                                        : 'Batas pemakaian tautan undangan ini sudah habis.',
                                });
                            }
                            if (app.io) {
                                app.io.emit('COMMUNITY_INVITE_USED', {
                                    hubId: h.id,
                                    inviteId: matchedInvite.id,
                                    uses: Number(incRows[0].uses || 0),
                                });
                            }
                        }
                    }

                    const raidCheckDb = await evaluateJoinRaidAndChallenge(__engineCtx.buildModerationCtx(ds), {
                        hubId: h.id,
                        hubName: h.name,
                        ownerId: h.owner_id,
                        userId: reqUserId,
                        req,
                    });
                    if (!raidCheckDb.allowed) {
                        return reply.status(raidCheckDb.status).send({
                            error: raidCheckDb.error,
                            message: raidCheckDb.message,
                            ...(raidCheckDb.challenge ? { challenge: raidCheckDb.challenge } : {}),
                        });
                    }

                    await ds.query(
                        'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (hub_id, user_id) DO NOTHING',
                        [`${h.id}_${reqUserId}`, h.id, reqUserId, isOwner ? 'owner' : 'member', isOwner ? 'Pemilik' : 'Anggota', platformId]
                    );
                    await __engineCtx.kvSet(`colony_member_joined_${h.id}_${reqUserId}`, new Date().toISOString()).catch(() => {});

                    await __engineCtx.auditAction(req, ds, h.id, 'MEMBER_JOIN_INVITE', rawInviteCode || h.name, { _targetId: reqUserId });
                    if (app.io) {
                        app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: h.id, userId: reqUserId });
                    }
                    const joinActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId, fallbackName: joinUser?.name || await __engineCtx.resolveMemberDisplayName(ds, reqUserId) });
                    await __engineCtx.dispatchColonySystemMessage(ds, {
                        hub: __engineCtx.formatHubSummary(h, 1, 'member'),
                        kind: 'welcome',
                        actorId: reqUserId,
                        actorName: joinActor.actorName,
                        actorAvatar: joinActor.actorAvatar || joinUser?.avatar || null,
                    }).catch(() => {});
                }
                if (!__engineCtx.memoryHubMembers[h.id]) __engineCtx.memoryHubMembers[h.id] = {};
                __engineCtx.memoryHubMembers[h.id][reqUserId] = isOwner ? 'owner' : (existingMem?.[0]?.role || 'member');

                const countRows = await ds.query('SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1', [h.id]);
                const membersCount = Math.max(Number(countRows?.[0]?.cnt || 0), 1);
                const resolvedRole = isOwner ? 'owner' : (existingMem?.[0]?.role || 'member');
                return reply.send({
                    success: true,
                    alreadyMember: isAlreadyMember,
                    colony: __engineCtx.formatHubSummary(h, membersCount, resolvedRole),
                });
            } catch (e) {
                console.error('[joinColonyHandler] Error:', e);
                return reply.status(500).send({ error: 'JOIN_COLONY_ERROR', message: 'Gagal bergabung ke colony' });
            }
        }
        let memHub = null;
        if (rawInviteCode) {
            const normCode = rawInviteCode.toUpperCase();
            memHub = __engineCtx.memoryHubs.find(
                h =>
                    h.id !== 'anticeil' &&
                    ((h.inviteCode && h.inviteCode.toUpperCase() === normCode) ||
                        (h.customInviteVanity && h.customInviteVanity.toUpperCase() === normCode)),
            );
            if (!memHub) {
                for (const [hid, invList] of Object.entries(__engineCtx.memoryInvites || {})) {
                    const matched = (Array.isArray(invList) ? invList : []).find(
                        inv => inv && inv.code && String(inv.code).toUpperCase() === normCode,
                    );
                    if (matched) {
                        if (matched.expiresAt && new Date(matched.expiresAt).getTime() <= Date.now()) {
                            return reply.status(404).send({
                                error: 'INVITE_EXPIRED',
                                message: 'Kode undangan sudah kedaluwarsa.',
                            });
                        }
                        if (matched.maxUses && matched.maxUses > 0 && Number(matched.uses || 0) >= matched.maxUses) {
                            return reply.status(404).send({
                                error: 'INVITE_MAX_USES',
                                message: 'Batas pemakaian tautan undangan ini sudah habis.',
                            });
                        }
                        matched.uses = Number(matched.uses || 0) + 1;
                        await persistCoreStoreKv('invites', __engineCtx.memoryInvites);
                        memHub = __engineCtx.memoryHubs.find(h => h.id === hid && h.id !== 'anticeil') || null;
                        break;
                    }
                }
            }
        } else if (colonyId) {
            memHub = __engineCtx.memoryHubs.find(h => h.id === colonyId && h.id !== 'anticeil');
        }
        if (memHub) {
            const modCtxMem = __engineCtx.buildModerationCtx(ds);
            const banCheckMem = await isUserBannedFromHub(modCtxMem, memHub.id, reqUserId);
            if (banCheckMem.banned) {
                return reply.status(403).send({
                    error: 'USER_BANNED',
                    message: 'Anda sedang diblokir dari Colony ini dan tidak dapat bergabung kembali.',
                });
            }
            if (!__engineCtx.memoryHubMembers[memHub.id]) __engineCtx.memoryHubMembers[memHub.id] = {};
            const already = Boolean(__engineCtx.memoryHubMembers[memHub.id][reqUserId] || memHub.ownerId === reqUserId);
            if (!already) {
                if (rawInviteCode) {
                    const pauseStateMem = await __engineCtx.getColonyInvitePauseState(ds, memHub.id, memHub);
                    if (pauseStateMem.paused) {
                        return reply.status(403).send({
                            error: 'INVITES_PAUSED',
                            message: pauseStateMem.reason,
                        });
                    }
                }
                const raidCheckMem = await evaluateJoinRaidAndChallenge(modCtxMem, {
                    hubId: memHub.id,
                    hubName: memHub.name,
                    ownerId: memHub.ownerId,
                    userId: reqUserId,
                    req,
                });
                if (!raidCheckMem.allowed) {
                    return reply.status(raidCheckMem.status).send({
                        error: raidCheckMem.error,
                        message: raidCheckMem.message,
                        ...(raidCheckMem.challenge ? { challenge: raidCheckMem.challenge } : {}),
                    });
                }
                await __engineCtx.kvSet(`colony_member_joined_${memHub.id}_${reqUserId}`, new Date().toISOString()).catch(() => {});
            }
            __engineCtx.memoryHubMembers[memHub.id][reqUserId] = memHub.ownerId === reqUserId ? 'owner' : (__engineCtx.memoryHubMembers[memHub.id][reqUserId] || 'member');
            await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
            if (!already) {
                const joinActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId, fallbackName: joinUser?.name || 'Anggota Baru' });
                if (app.io) {
                    app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: memHub.id, userId: reqUserId });
                }
                await __engineCtx.dispatchColonySystemMessage(ds, {
                    hub: memHub,
                    kind: 'welcome',
                    actorId: reqUserId,
                    actorName: joinActor.actorName,
                    actorAvatar: joinActor.actorAvatar || joinUser?.avatar || null,
                }).catch(() => {});
            }
            const memCnt = Math.max(Object.keys(__engineCtx.memoryHubMembers[memHub.id]).length, 1);
            return reply.send({
                success: true,
                alreadyMember: already,
                colony: { ...memHub, membersCount: memCnt, role: __engineCtx.memoryHubMembers[memHub.id][reqUserId] },
            });
        }
        return reply.status(404).send({ error: 'COLONY_NOT_FOUND', message: 'Colony tidak ditemukan' });
    };
const resetAllColoniesHandler = async (req, reply) => {
        const adminId = await __engineCtx.requireOfficialAdmin(req, reply);
        if (!adminId) return;
        if (process.env.ALLOW_ADMIN_RESET !== 'true') {
            return reply.status(403).send({ error: 'RESET_DISABLED', message: 'Reset massal dinonaktifkan demi keamanan produksi.' });
        }
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        let dbRowsRemoved = 0;
        if (ds && __engineCtx.dbReady) {
            try {
                const tables = [
                    "DELETE FROM anticeil_colony_apps WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_assignments WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_calendar_events WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_messages WHERE channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id != 'anticeil')",
                    "DELETE FROM anticeil_community_channels WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_members WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_roles WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_invites WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_bans WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_audit_log WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_hubs WHERE id != 'anticeil'",
                ];
                for (const sql of tables) {
                    const res = await ds.query(sql);
                    if (Array.isArray(res) && typeof res[1] === 'number') dbRowsRemoved += res[1];
                }
            } catch (e) {
                console.error('[resetAllColoniesHandler] Error:', e);
                return reply.status(500).send({ error: 'Gagal menghapus database colony' });
            }
        }
        const beforeMem = __engineCtx.memoryHubs.length;
        for (let i = __engineCtx.memoryHubs.length - 1; i >= 0; i--) {
            if (__engineCtx.memoryHubs[i]?.id !== 'anticeil') __engineCtx.memoryHubs.splice(i, 1);
        }
        for (let i = __engineCtx.memoryChannels.length - 1; i >= 0; i--) {
            if (__engineCtx.memoryChannels[i]?.hubId !== 'anticeil') __engineCtx.memoryChannels.splice(i, 1);
        }
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        return reply.send({ success: true, memoryKeysRemoved: beforeMem - __engineCtx.memoryHubs.length, dbRowsRemoved });
    };
    Object.assign(__engineCtx, { joinColonyHandler, resetAllColoniesHandler });
}

module.exports = { registerChunk024 };
