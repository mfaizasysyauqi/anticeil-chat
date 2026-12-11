"use strict";
const { isOfficialPlatformAdmin } = require("../../../../../core/infrastructure/db");
const { syncMediaPauseStates } = require("../../../../media/data/repositories/retention.service");
const { maybeSyncExpiredBoostsThrottled } = require("../boost-reset.service");
const { registerCommunityRuntimeContext } = require("../integrations.service");
const { resolveActorIdentity, recordColonyAuditLog } = require("../notifications-audit.service");
const { registerModerationRuntimeContext } = require("../moderation.service");
const { persistCoreStoreKv } = require("../kv-parity.service");

function registerChunk020(app, __engineCtx) {
async function resolveChannelMeta(ds, channelId) {
        const mem = __engineCtx.memoryChannels.find(c => c.id === channelId);
        let hubId = mem?.hubId || mem?.colonyId || null;
        let channelName = mem?.name || null;
        if ((!hubId || !channelName) && ds && __engineCtx.dbReady && channelId) {
            try {
                const rows = await ds.query('SELECT hub_id, name FROM anticeil_community_channels WHERE id = $1 LIMIT 1', [channelId]);
                if (rows?.[0]) {
                    hubId = hubId || rows[0].hub_id || 'anticeil';
                    channelName = channelName || rows[0].name || 'general';
                }
            } catch {}
        }
        const resolvedHubId = hubId || 'anticeil';
        const hubName = resolvedHubId === 'anticeil' ? 'Pesan Langsung' : await __engineCtx.resolveHubDisplayName(ds, resolvedHubId);
        return {
            hubId: resolvedHubId,
            channelName: channelName || 'general',
            hubName,
        };
    }
async function resolveMemberDisplayName(ds, targetUserId) {
        if (!targetUserId) return 'Anggota';
        const profile = await __engineCtx.getDbUserProfile(ds, targetUserId).catch(() => null);
        if (profile?.name) return profile.name;
        const kvProf = await __engineCtx.kvGet(`user_profile_kv_${targetUserId}`, null);
        if (kvProf?.displayName || kvProf?.name) return kvProf.displayName || kvProf.name;
        return targetUserId;
    }
async function resolveAcceptedFriendIds(ds, userId) {
        const out = new Set();
        if (!userId || userId === 'default-user') return [];
        const eqIds = await __engineCtx.resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT friend_id FROM anticeil_friends WHERE user_id = ANY($1::varchar[]) AND status = $2',
                    [eqIds, 'accepted']
                );
                for (const r of rows || []) {
                    if (r.friend_id && !eqIds.includes(r.friend_id)) out.add(r.friend_id);
                }
            } catch {}
        }
        const kvGlobal = await __engineCtx.kvGet('friends', []);
        const kvPerUser = await __engineCtx.kvGet(`community_friends_${userId}`, []);
        for (const f of [...(Array.isArray(kvGlobal) ? kvGlobal : []), ...(Array.isArray(kvPerUser) ? kvPerUser : [])]) {
            const fid = f?.friendId || f?.userId || f?.id;
            const owner = f?.ownerId || f?.userId;
            if (fid && !eqIds.includes(fid) && (!owner || eqIds.includes(owner) || f?.friendId === fid)) {
                out.add(String(fid));
            }
        }
        return Array.from(out);
    }
async function auditAction(req, ds, hubId, action, targetName = '', details = {}) {
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady: __engineCtx.dbReady,
            getDbUserProfile: __engineCtx.getDbUserProfile,
            getReqUserId: __engineCtx.getReqUserId,
            fallbackName: req?.principal?.name || undefined,
        });
        let resolvedTarget = targetName;
        if (!resolvedTarget || resolvedTarget === hubId) {
            resolvedTarget = await __engineCtx.resolveHubDisplayName(ds, hubId);
        }
        return recordColonyAuditLog({
            ds,
            dbReady: __engineCtx.dbReady,
            app,
            memoryAuditLog: __engineCtx.memoryAuditLog,
            hubId,
            action,
            actorId: actor.actorId,
            actorName: actor.actorName,
            actorAvatar: actor.actorAvatar,
            targetId: typeof targetName === 'string' && targetName !== resolvedTarget ? targetName : (details?._targetId || null),
            targetName: resolvedTarget,
            details,
        });
    }
async function recordAuditLog(ds, hubId, action, actorName, targetName = '', details = {}) {
        return recordColonyAuditLog({
            ds,
            dbReady: __engineCtx.dbReady,
            app,
            memoryAuditLog: __engineCtx.memoryAuditLog,
            hubId,
            action,
            actorName: actorName || 'Admin',
            targetName: targetName || '',
            details,
        });
    }
registerCommunityRuntimeContext({
        app,
        ensureTables: __engineCtx.ensureTables,
        getDb: __engineCtx.getDb,
        isDbReady: () => __engineCtx.dbReady,
        recordAuditLog,
        memoryHubs: __engineCtx.memoryHubs,
        memoryChannels: __engineCtx.memoryChannels,
        memoryMessages: __engineCtx.memoryMessages,
        memoryHubMembers: __engineCtx.memoryHubMembers,
        memoryRoles: __engineCtx.memoryRoles,
        memoryEmojis: __engineCtx.memoryEmojis,
    });
registerModerationRuntimeContext({
        getDb: __engineCtx.getDb,
        isDbReady: () => __engineCtx.dbReady,
        app,
        memoryHubs: __engineCtx.memoryHubs,
        memoryChannels: __engineCtx.memoryChannels,
        memoryMessages: __engineCtx.memoryMessages,
        memoryHubMembers: __engineCtx.memoryHubMembers,
        memoryRoles: __engineCtx.memoryRoles,
        memoryBans: __engineCtx.memoryBans,
        memoryAuditLog: __engineCtx.memoryAuditLog,
        persistCoreStoreKv,
    });
const getHubsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        const userId = __engineCtx.getReqUserId(req);
        const wantsAll = req.query?.all === 'true' || req.query?.all === true;
        const isAll = wantsAll ? await isOfficialPlatformAdmin(userId) : false;
        const eqIds = (!isAll && userId && userId !== 'default-user')
            ? await __engineCtx.resolveEquivalentUserIds(ds, userId)
            : [];

        if (ds && __engineCtx.dbReady) {
            try {
                await maybeSyncExpiredBoostsThrottled({
                    io: app.io,
                    onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
                }).catch(() => {});
                let query = '';
                let params = [];
                const countSub = `(SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) as members_count`;
                if (isAll) {
                    query = `SELECT h.*, ${countSub} FROM anticeil_community_hubs h ORDER BY h.created_at ASC`;
                } else if (eqIds.length > 0) {
                    query = `
                        SELECT h.*,
                            ${countSub},
                            CASE
                                WHEN h.owner_id = ANY($1::varchar[]) THEN 'owner'
                                WHEN my_m.role IS NOT NULL THEN my_m.role
                                ELSE 'member'
                            END as user_role
                        FROM anticeil_community_hubs h
                        LEFT JOIN LATERAL (
                            SELECT m.role
                            FROM anticeil_community_members m
                            WHERE m.hub_id = h.id AND m.user_id = ANY($1::varchar[])
                            ORDER BY CASE WHEN m.role = 'owner' THEN 0 WHEN m.role = 'admin' THEN 1 ELSE 2 END
                            LIMIT 1
                        ) my_m ON true
                        WHERE h.id = 'anticeil'
                           OR h.owner_id = ANY($1::varchar[])
                           OR my_m.role IS NOT NULL
                        ORDER BY h.created_at ASC
                    `;
                    params = [eqIds];
                } else {
                    query = `SELECT h.*, ${countSub} FROM anticeil_community_hubs h WHERE h.id = 'anticeil' ORDER BY h.created_at ASC`;
                }
                const rows = await ds.query(query, params);
                if (rows && rows.length > 0) {
                    const eqSet = new Set(eqIds.map(String));
                    const mapped = rows.map(r => {
                        const realCount = Number(r.members_count || 0) > 0 ? Number(r.members_count) : (r.owner_id ? 1 : 0);
                        const isOwner = Boolean(r.owner_id && eqSet.has(String(r.owner_id)));
                        const resolvedRole = r.user_role || (isOwner ? 'owner' : (r.id === 'anticeil' ? 'owner' : 'member'));
                        return __engineCtx.formatHubSummary(r, realCount, resolvedRole);
                    });
                    if (eqIds.length > 0 && __engineCtx.memoryHubs.length > 0) {
                        const seenIds = new Set(mapped.map(h => h.id));
                        for (const h of __engineCtx.memoryHubs) {
                            if (!h || seenIds.has(h.id)) continue;
                            const isMemMatch = isAll || eqIds.some(
                                uid => h.ownerId === uid || (h.members && h.members.includes(uid)) || (__engineCtx.memoryHubMembers[h.id] && __engineCtx.memoryHubMembers[h.id][uid])
                            );
                            if (isMemMatch) {
                                mapped.push(h);
                                seenIds.add(h.id);
                            }
                        }
                    }
                    return mapped;
                }
            } catch (e) {
                console.error('[getHubsHandler] Error querying hubs:', e);
            }
        }
        if (__engineCtx.memoryHubs.length > 0) {
            for (const h of __engineCtx.memoryHubs) {
                __engineCtx.syncMemoryHubBoosts(h.id);
                const kvInt = await __engineCtx.kvGet(`colony_integrations_${h.id}`, null);
                if (kvInt && typeof kvInt === 'object') h.integrations = kvInt;
                const kvApps = await __engineCtx.kvGet(`colony_apps_${h.id}`, null);
                if (Array.isArray(kvApps)) h.installedApps = kvApps;
                const kvEmojis = await __engineCtx.kvGet(`colony_emojis_${h.id}`, null);
                if (Array.isArray(kvEmojis)) h.emojis = kvEmojis;
            }
            if (isAll) return __engineCtx.memoryHubs;
            if (eqIds.length > 0) {
                return __engineCtx.memoryHubs.filter(h =>
                    h.id === 'anticeil' ||
                    eqIds.some(uid => h.ownerId === uid || (h.members && h.members.includes(uid)) || (__engineCtx.memoryHubMembers[h.id] && __engineCtx.memoryHubMembers[h.id][uid]))
                );
            }
            return __engineCtx.memoryHubs.filter(h => h.id === 'anticeil');
        }
        return [{
            id: 'anticeil',
            name: 'Pesan Langsung',
            iconType: 'logo',
            initials: 'DM',
            description: 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.',
            role: 'owner',
            color: 'bg-indigo-600',
            tags: ['komunitas', 'anticeil'],
            emojis: [{ id: '1', name: 'rocket', char: '🚀' }],
            boostsCount: 0,
            boostTier: 0
        }];
    };
    Object.assign(__engineCtx, { resolveChannelMeta, resolveMemberDisplayName, resolveAcceptedFriendIds, auditAction, getHubsHandler });
}

module.exports = { registerChunk020 };
