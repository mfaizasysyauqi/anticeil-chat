"use strict";
const { isOfficialPlatformAdmin } = require("../../../infrastructure/db");
const { syncMediaPauseStates } = require("../../media/retention.service");
const { loadUserFullSettings } = require("../../users/permissions.service");
const { maybeSyncExpiredBoostsThrottled } = require(".././boost-reset.service");
const { registerCommunityRuntimeContext } = require(".././integrations.service");
const { resolveActorIdentity, recordColonyAuditLog } = require(".././notifications-audit.service");
const { registerModerationRuntimeContext } = require(".././moderation.service");
const { persistCoreStoreKv, getTemplateKv } = require(".././kv-parity.service");

function registerChunk012(app, __engineCtx) {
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
const getDiscoverColoniesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { q, category } = req.query || {};
        let hubs = [];

        if (ds && __engineCtx.dbReady) {
            try {
                await maybeSyncExpiredBoostsThrottled({
                    io: app.io,
                    onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
                }).catch(() => {});
                const rows = await ds.query(
                    `SELECT h.*, 
                        COUNT(DISTINCT m.user_id)::int as members_count
                     FROM anticeil_community_hubs h
                     LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
                     WHERE h.id != 'anticeil'
                       AND COALESCE(h.is_public, true) = true
                       AND COALESCE(h.visibility, 'public') != 'private'
                     GROUP BY h.id
                     ORDER BY h.boosts_count DESC, h.created_at ASC`
                );
                if (rows && rows.length > 0) {
                    hubs = rows.map(r => {
                        const realCount = Number(r.members_count || 0) > 0 ? Number(r.members_count) : (r.owner_id ? 1 : 0);
                        return {
                            id: r.id,
                            name: r.name,
                            iconType: r.icon_type || 'code',
                            initials: r.initials || (r.name || 'SV').slice(0, 2).toUpperCase(),
                            description: r.description || '',
                            inviteCode: r.invite_code,
                            customInviteVanity: r.custom_invite_vanity || null,
                            color: r.color || 'bg-indigo-600',
                            iconUrl: r.icon_url || null,
                            bannerUrl: r.banner_url || null,
                            serverBannerUrl: r.server_banner_url || null,
                            inviteBackgroundUrl: r.invite_background_url || null,
                            ownerId: r.owner_id || null,
                            isPublic: r.is_public !== false,
                            visibility: r.visibility || 'public',
                            role: 'member',
                            tags: r.tags ? (typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags) : ['komunitas'],
                            emojis: r.emojis ? (typeof r.emojis === 'string' ? JSON.parse(r.emojis) : r.emojis) : [],
                            boostsCount: Number(r.boosts_count || 0),
                            boostTier: Number(r.boost_tier || 0),
                            membersCount: realCount,
                            onlineCount: realCount,
                            verified: Number(r.boost_tier || 0) >= 1 || (r.tags && r.tags.includes('verified'))
                        };
                    });
                }
            } catch (e) {}
        }

        if (hubs.length === 0 && !(ds && __engineCtx.dbReady)) {
            hubs = __engineCtx.memoryHubs.filter(h => h.id !== 'anticeil' && h.isPublic !== false && h.visibility !== 'private').map(h => ({
                ...h,
                bannerUrl: h.bannerUrl ?? null,
                membersCount: 1,
                onlineCount: 1,
                verified: false,
            }));
        }

        // Apply filters
        let filtered = hubs;
        if (q && typeof q === 'string') {
            const cleanQ = q.toLowerCase();
            filtered = filtered.filter(h =>
                h.name.toLowerCase().includes(cleanQ) ||
                (h.description && h.description.toLowerCase().includes(cleanQ)) ||
                (h.tags && h.tags.some(t => t.toLowerCase().includes(cleanQ)))
            );
        }
        if (category && category !== 'all') {
            const cleanCat = category.toLowerCase();
            filtered = filtered.filter(h =>
                (h.tags && h.tags.some(t => t.toLowerCase().includes(cleanCat))) ||
                (h.description && h.description.toLowerCase().includes(cleanCat))
            );
        }

        const reqUserId = __engineCtx.getReqUserId(req);
        if (reqUserId && reqUserId !== 'default-user' && !q) {
            try {
                const { privacy } = await loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), reqUserId);
                if (privacy.useDataForPersonalization !== false && ds && __engineCtx.dbReady) {
                    const userTagRows = await ds.query(
                        `SELECT h.tags FROM anticeil_community_members m
                         JOIN anticeil_community_hubs h ON h.id = m.hub_id
                         WHERE m.user_id = $1`,
                        [reqUserId]
                    );
                    const preferredTags = new Set();
                    for (const row of userTagRows || []) {
                        const tList = typeof row.tags === 'string' ? JSON.parse(row.tags || '[]') : (row.tags || []);
                        for (const tg of Array.isArray(tList) ? tList : []) {
                            preferredTags.add(String(tg).toLowerCase());
                        }
                    }
                    if (preferredTags.size > 0) {
                        filtered = [...filtered].sort((a, b) => {
                            const score = (item) => {
                                const iTags = Array.isArray(item.tags) ? item.tags : [];
                                return iTags.reduce((acc, t) => acc + (preferredTags.has(String(t).toLowerCase()) ? 10 : 0), 0)
                                    + Number(item.boostsCount || 0);
                            };
                            return score(b) - score(a);
                        });
                    }
                }
            } catch {}
        }

        return reply.send(filtered);
    };
const getTemplateHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { code } = req.params;
        if (!code) return reply.status(400).send({ message: 'Template code is required' });

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_colony_templates WHERE code = $1 LIMIT 1',
                    [code]
                );
                if (rows && rows.length > 0) {
                    const r = rows[0];
                    return reply.send({
                        code: r.code,
                        hubId: r.hub_id,
                        name: r.name,
                        description: r.description,
                        creatorName: r.creator_name,
                        usageCount: Number(r.usage_count || 0),
                        blueprint: typeof r.blueprint === 'string' ? JSON.parse(r.blueprint) : r.blueprint,
                        createdAt: r.created_at,
                        updatedAt: r.updated_at
                    });
                }
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error getting template');
            }
        }
        const kvTpl = await getTemplateKv(code, false);
        if (kvTpl) return reply.send(kvTpl);
        return reply.status(404).send({ message: 'Template tidak ditemukan' });
    };
    Object.assign(__engineCtx, { resolveAcceptedFriendIds, auditAction, getHubsHandler, getDiscoverColoniesHandler, getTemplateHandler });
}

module.exports = { registerChunk012 };
