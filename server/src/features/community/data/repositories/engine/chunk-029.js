"use strict";
const { env } = require("../../../../../core/config/env");
const { isOfficialPlatformAdmin } = require("../../../../../core/infrastructure/db");
const { syncMediaPauseStates } = require("../../../../media/data/repositories/retention.service");
const { addCalendarMonthsUTC, recordBoostGrant, syncExpiredColonyBoosts, getColonyBoostStatus } = require("../boost-reset.service");
const { resolveActorIdentity } = require("../notifications-audit.service");
const { assertColonyModerationPermission } = require("../moderation.service");
const { persistCoreStoreKv } = require("../kv-parity.service");

function registerChunk029(app, __engineCtx) {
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
const leaveHubHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id } = req.params;
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;

        if (id === 'anticeil') {
            return reply.status(400).send({ message: 'Anda tidak dapat meninggalkan server resmi Anticeil.' });
        }

        if (ds && __engineCtx.dbReady) {
            try {
                // If sole owner, prevent leave; must delete or transfer
                const hubRows = await ds.query('SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                if (hubRows && hubRows[0] && hubRows[0].owner_id === userId) {
                    return reply.status(400).send({ message: 'Pemilik tidak dapat meninggalkan Colony. Silakan hapus Colony atau alihkan kepemilikan terlebih dahulu.' });
                }
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {
                console.error('[leaveHubHandler] Error leaving hub:', e);
            }
        }

        if (__engineCtx.memoryHubMembers[id] && __engineCtx.memoryHubMembers[id][userId]) {
            delete __engineCtx.memoryHubMembers[id][userId];
            await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        }
        if (app.io) {
            app.io.emit('COMMUNITY_MEMBER_REMOVED', { hubId: id, userId });
        }

        return reply.send({ success: true, message: 'Berhasil keluar dari Colony.', hubId: id });
    };
const boostHubHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id } = req.params;
        const currentUserId = __engineCtx.requireAuth(req, reply);
        if (!currentUserId) return;
        const now = new Date();
        let count = 1;
        let tier = 0;
        let remainingBoostSlots = 0;
        let expiresAt = addCalendarMonthsUTC(now, 1).toISOString();
        let nextResetAt = expiresAt;
        let handledInDb = false;

        if (ds && __engineCtx.dbReady) {
            try {
                let hasUnlimited = false;
                const subRows = await ds.query('SELECT plan_id, status, boost_slots FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (subRows && subRows[0]) {
                    remainingBoostSlots = Number(subRows[0].boost_slots) || 0;
                }
                if (remainingBoostSlots <= 0) {
                    if (await isOfficialPlatformAdmin(currentUserId)) {
                        hasUnlimited = true;
                        remainingBoostSlots = 99;
                    } else {
                        return reply.status(403).send({
                            success: false,
                            error: 'NO_BOOST_SLOTS',
                            message: 'Anda tidak memiliki slot Colony Boost. Beli Slot Boost atau berlangganan Nectar/Royal terlebih dahulu!'
                        });
                    }
                }

                await syncExpiredColonyBoosts({
                    hubId: id,
                    now,
                    io: app.io,
                    onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
                }).catch(() => {});

                const rows = await ds.query('SELECT boosts_count FROM anticeil_community_hubs WHERE id = $1', [id]);
                if (rows && rows[0]) {
                    const grantResult = await recordBoostGrant({
                        hubId: id,
                        userId: currentUserId,
                        count: 1,
                        startedAt: now,
                        expiresAt,
                        source: hasUnlimited ? 'manual' : 'subscription',
                    });
                    count = grantResult.boostsCount;
                    tier = grantResult.boostTier;
                    expiresAt = grantResult.grantedRecord.expiresAt;
                    nextResetAt = grantResult.nextResetAt;
                    handledInDb = true;

                    if (!hasUnlimited) {
                        await ds.query('UPDATE anticeil_user_subscriptions SET boost_slots = GREATEST(0, boost_slots - 1), updated_at = NOW() WHERE user_id = $1', [currentUserId]);
                        remainingBoostSlots = Math.max(0, remainingBoostSlots - 1);
                    }
                }
            } catch (e) {}
        }

        if (!handledInDb) {
            const subKey = `user_subscription_${currentUserId}`;
            const kvSub = await __engineCtx.kvGet(subKey, null);
            const kvSlots = Number(kvSub?.boostSlots || 0);
            const isAdmin = await isOfficialPlatformAdmin(currentUserId);
            if (kvSlots <= 0 && !isAdmin) {
                return reply.status(403).send({
                    success: false,
                    error: 'NO_BOOST_SLOTS',
                    message: 'Anda tidak memiliki slot Colony Boost. Beli Slot Boost atau berlangganan Nectar/Royal terlebih dahulu!',
                });
            }
            if (kvSlots > 0 && kvSub) {
                remainingBoostSlots = kvSlots - 1;
                await __engineCtx.kvSet(subKey, { ...kvSub, boostSlots: remainingBoostSlots });
            } else if (isAdmin) {
                remainingBoostSlots = 99;
            }
            if (!Array.isArray(__engineCtx.memoryBoosters[id])) __engineCtx.memoryBoosters[id] = [];
            __engineCtx.memoryBoosters[id].push({
                id: `bst_${id}_${currentUserId}_${Date.now()}`,
                hubId: id,
                userId: currentUserId,
                boostCount: 1,
                startedAt: now.toISOString(),
                expiresAt,
                status: 'active',
                source: isAdmin ? 'manual' : 'subscription',
            });
            const evaluated = __engineCtx.syncMemoryHubBoosts(id, now);
            if (evaluated) {
                count = evaluated.activeBoostsCount;
                tier = evaluated.activeBoostTier;
                nextResetAt = evaluated.nextResetAt;
            }
        } else {
            const idx = __engineCtx.memoryHubs.findIndex(h => h.id === id);
            if (idx >= 0) {
                __engineCtx.memoryHubs[idx].boostsCount = count;
                __engineCtx.memoryHubs[idx].boostTier = tier;
            }
        }

        await __engineCtx.auditAction(req, ds, id, 'SERVER_BOOST', `Tingkat ${tier}`, { _targetId: id, boostsCount: count, boostTier: tier, expiresAt });
        void syncMediaPauseStates({ colonyId: id });
        if (app.io) app.io.emit('COMMUNITY_SERVER_BOOSTED', { id, boostsCount: count, boostTier: tier, userId: currentUserId, nextResetAt });
        const boostActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId, fallbackName: await __engineCtx.resolveMemberDisplayName(ds, currentUserId) });
        await __engineCtx.dispatchColonySystemMessage(ds, {
            hubId: id,
            kind: 'boost',
            actorId: currentUserId,
            actorName: boostActor.actorName,
            actorAvatar: boostActor.actorAvatar || null,
            boostsCount: count,
            boostTier: tier,
        }).catch(() => {});
        return { success: true, boostsCount: count, boostTier: tier, remainingBoostSlots, expiresAt, nextResetAt };
    };
const getHubBoostStatusHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const targetId = req.params?.id || req.params?.hubId || req.params?.colonyId;
        if (!targetId) return reply.status(400).send({ message: 'Hub ID wajib diisi' });

        if (ds && __engineCtx.dbReady) {
            try {
                const status = await getColonyBoostStatus(targetId, { io: app.io });
                return reply.send(status);
            } catch (e) {}
        }

        const evaluated = __engineCtx.syncMemoryHubBoosts(targetId);
        return reply.send({
            hubId: targetId,
            boostsCount: evaluated?.activeBoostsCount || 0,
            boostTier: evaluated?.activeBoostTier || 0,
            nextResetAt: evaluated?.nextResetAt || null,
            activeBoosts: evaluated?.activeRecords || [],
            schedule: evaluated?.schedule || [],
        });
    };
const updateMemberRoleHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const { role } = req.body || {};
        if (!role) return reply.status(400).send({ message: 'Role is required' });
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        if (ds && __engineCtx.dbReady) {
            try {
                const id = `mem_${hubId}_${userId}`;
                await ds.query(
                    'INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (hub_id, user_id) DO UPDATE SET role = $4',
                    [id, hubId, userId, role]
                );
            } catch (e) {}
        }
        if (!__engineCtx.memoryHubMembers[hubId]) __engineCtx.memoryHubMembers[hubId] = {};
        __engineCtx.memoryHubMembers[hubId][userId] = role;
        await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        await __engineCtx.auditAction(req, ds, hubId, 'MEMBER_ROLE_CHANGE', await __engineCtx.resolveMemberDisplayName(ds, userId), { _targetId: userId, newRole: role });
        if (app.io) app.io.emit('COMMUNITY_MEMBER_ROLE_UPDATED', { hubId, userId, role });
        return { success: true, userId, role };
    };
const kickMemberHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'kick_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [hubId, userId]);
            } catch (e) {}
        }
        if (__engineCtx.memoryHubMembers[hubId]) {
            delete __engineCtx.memoryHubMembers[hubId][userId];
            await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        }
        await __engineCtx.auditAction(req, ds, hubId, 'MEMBER_KICK', await __engineCtx.resolveMemberDisplayName(ds, userId), { _targetId: userId });
        if (app.io) app.io.emit('COMMUNITY_MEMBER_KICKED', { hubId, userId });
        return { success: true, userId };
    };
    Object.assign(__engineCtx, { resetAllColoniesHandler, leaveHubHandler, boostHubHandler, getHubBoostStatusHandler, updateMemberRoleHandler, kickMemberHandler });
}

module.exports = { registerChunk029 };
