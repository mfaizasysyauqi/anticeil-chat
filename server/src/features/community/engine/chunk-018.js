"use strict";
const { isOfficialPlatformAdmin } = require("../../../infrastructure/db");
const { syncMediaPauseStates } = require("../../media/retention.service");
const { addCalendarMonthsUTC, recordBoostGrant, syncExpiredColonyBoosts, getColonyBoostStatus } = require(".././boost-reset.service");
const { resolveActorIdentity } = require(".././notifications-audit.service");
const { assertColonyModerationPermission } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk018(app, __engineCtx) {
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
const getRolesHandler = async (req) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 ORDER BY position ASC, created_at ASC', [hubId]);
                if (rows && rows.length > 0) {
                    return rows.map(r => {
                        let parsedPerms = ['SEND_MESSAGES'];
                        try {
                            parsedPerms = typeof r.permissions === 'string' ? JSON.parse(r.permissions) : (r.permissions || ['SEND_MESSAGES']);
                        } catch (e) {}
                        let parsedReqs = {};
                        try {
                            parsedReqs = typeof r.requirements === 'string' ? JSON.parse(r.requirements) : (r.requirements || {});
                        } catch (e) {}
                        return {
                            id: r.id,
                            hubId: r.hub_id,
                            name: r.name,
                            color: r.color || '#6366f1',
                            permissions: parsedPerms,
                            position: r.position || 0,
                            hoist: Boolean(r.hoist),
                            mentionable: r.mentionable !== false,
                            icon: r.icon || undefined,
                            style: r.style || 'solid',
                            requirements: parsedReqs,
                        };
                    });
                }
            } catch (e) {}
        }
        if (__engineCtx.memoryRoles[hubId] && __engineCtx.memoryRoles[hubId].length > 0) return __engineCtx.memoryRoles[hubId];
        return [
            { id: 'role-owner', hubId, name: 'Owner', color: '#ef4444', permissions: ['ADMINISTRATOR', 'MANAGE_CHANNELS', 'KICK_MEMBERS', 'BAN_MEMBERS'] },
            { id: 'role-admin', hubId, name: 'Admin', color: '#8b5cf6', permissions: ['MANAGE_CHANNELS', 'KICK_MEMBERS', 'MANAGE_WEBHOOKS'] },
            { id: 'role-mod', hubId, name: 'Moderator', color: '#3b82f6', permissions: ['KICK_MEMBERS', 'MANAGE_MESSAGES'] },
            { id: 'role-member', hubId, name: 'Member', color: '#64748b', permissions: ['SEND_MESSAGES', 'ATTACH_FILES', 'ADD_REACTIONS'] }
        ];
    };
const createRoleHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        const { name, color = '#6366f1', permissions = ['SEND_MESSAGES'], hoist = false, mentionable = true, icon = null, style = 'solid', requirements = {} } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Nama peran wajib diisi' });

        let existingRoleCount = (__engineCtx.memoryRoles[hubId] || []).length;
        if (ds && __engineCtx.dbReady) {
            try {
                const cntRows = await ds.query(
                    'SELECT COUNT(*)::int AS cnt FROM anticeil_community_roles WHERE hub_id = $1',
                    [hubId]
                );
                if (cntRows && cntRows[0]) existingRoleCount = Math.max(existingRoleCount, Number(cntRows[0].cnt || 0));
            } catch (e) {}
        }
        if (existingRoleCount >= __engineCtx.MAX_COLONY_ROLES) {
            return reply.status(400).send({
                error: 'COLONY_ROLE_LIMIT_REACHED',
                message: `Maksimal ${__engineCtx.MAX_COLONY_ROLES} role per Colony telah tercapai.`,
            });
        }

        const id = `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const newRole = { id, hubId, name, color, permissions, position: existingRoleCount, hoist: Boolean(hoist), mentionable: mentionable !== false, icon: icon || undefined, style: style || 'solid', requirements: requirements || {} };
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position, hoist, mentionable, icon, style, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
                    [id, hubId, name, color, JSON.stringify(permissions), newRole.position, newRole.hoist, newRole.mentionable, icon || null, newRole.style, JSON.stringify(newRole.requirements)]
                );
            } catch (e) {}
        }
        if (!__engineCtx.memoryRoles[hubId]) __engineCtx.memoryRoles[hubId] = [];
        __engineCtx.memoryRoles[hubId].push(newRole);
        await persistCoreStoreKv('roles', __engineCtx.memoryRoles);
        await __engineCtx.auditAction(req, ds, hubId, 'ROLE_CREATED', name, { _targetId: id, color });
        if (app.io) app.io.emit('COMMUNITY_ROLE_CREATED', { hubId, role: newRole });
        return reply.status(201).send(newRole);
    };
const updateRoleHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, roleId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        const { name, color, permissions, position, hoist, mentionable, icon, style, requirements } = req.body || {};

        let updatedRole = null;
        if (ds && __engineCtx.dbReady) {
            try {
                const permsJson = permissions !== undefined ? (typeof permissions === 'string' ? permissions : JSON.stringify(permissions)) : null;
                const reqsJson = requirements !== undefined ? (typeof requirements === 'string' ? requirements : JSON.stringify(requirements)) : null;
                const iconProvided = icon !== undefined;
                await ds.query(`
                    UPDATE anticeil_community_roles
                    SET name = COALESCE($1, name),
                        color = COALESCE($2, color),
                        permissions = CASE WHEN $3 IS NOT NULL THEN $3 ELSE permissions END,
                        position = COALESCE($4, position),
                        hoist = COALESCE($7, hoist),
                        mentionable = COALESCE($8, mentionable),
                        icon = CASE WHEN $9::boolean THEN NULLIF($10::text, '') ELSE icon END,
                        style = COALESCE($11, style),
                        requirements = CASE WHEN $12 IS NOT NULL THEN $12 ELSE requirements END
                    WHERE hub_id = $5 AND id = $6
                `, [
                    name || null,
                    color || null,
                    permsJson,
                    position !== undefined && position !== null ? position : null,
                    hubId,
                    roleId,
                    typeof hoist === 'boolean' ? hoist : null,
                    typeof mentionable === 'boolean' ? mentionable : null,
                    iconProvided,
                    icon ?? '',
                    style || null,
                    reqsJson,
                ]);

                let rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
                if (!rows || rows.length === 0) {
                    await ds.query(`
                        INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position, hoist, mentionable, icon, style, requirements)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                        ON CONFLICT (id) DO UPDATE
                        SET name = COALESCE(EXCLUDED.name, anticeil_community_roles.name),
                            color = COALESCE(EXCLUDED.color, anticeil_community_roles.color),
                            permissions = COALESCE(EXCLUDED.permissions, anticeil_community_roles.permissions),
                            position = COALESCE(EXCLUDED.position, anticeil_community_roles.position),
                            hoist = COALESCE(EXCLUDED.hoist, anticeil_community_roles.hoist),
                            mentionable = COALESCE(EXCLUDED.mentionable, anticeil_community_roles.mentionable),
                            icon = COALESCE(EXCLUDED.icon, anticeil_community_roles.icon),
                            style = COALESCE(EXCLUDED.style, anticeil_community_roles.style),
                            requirements = COALESCE(EXCLUDED.requirements, anticeil_community_roles.requirements)
                    `, [
                        roleId,
                        hubId,
                        name || (roleId === 'everyone' ? '@everyone' : 'Role'),
                        color || '#6366f1',
                        permsJson || JSON.stringify(['SEND_MESSAGES']),
                        position !== undefined && position !== null ? position : 0,
                        Boolean(hoist),
                        mentionable !== false,
                        icon || null,
                        style || 'solid',
                        reqsJson || '{}',
                    ]);
                    rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
                }
                if (rows && rows.length > 0) {
                    const r = rows[0];
                    let parsedPerms = ['SEND_MESSAGES'];
                    let parsedReqs = {};
                    try { parsedPerms = typeof r.permissions === 'string' ? JSON.parse(r.permissions) : (r.permissions || ['SEND_MESSAGES']); } catch (e) {}
                    try { parsedReqs = typeof r.requirements === 'string' ? JSON.parse(r.requirements) : (r.requirements || {}); } catch (e) {}
                    updatedRole = {
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        color: r.color || '#6366f1',
                        permissions: parsedPerms,
                        position: r.position || 0,
                        hoist: Boolean(r.hoist),
                        mentionable: r.mentionable !== false,
                        icon: r.icon || undefined,
                        style: r.style || 'solid',
                        requirements: parsedReqs,
                    };
                }
            } catch (e) {}
        }
        if (!updatedRole) {
            if (!__engineCtx.memoryRoles[hubId]) __engineCtx.memoryRoles[hubId] = [];
            let r = __engineCtx.memoryRoles[hubId].find(x => x.id === roleId);
            if (!r) {
                r = {
                    id: roleId,
                    hubId,
                    name: name || 'Role',
                    color: color || '#6366f1',
                    permissions: permissions || ['SEND_MESSAGES'],
                    position: position || 0,
                    hoist: Boolean(hoist),
                    mentionable: mentionable !== false,
                    icon: icon || undefined,
                    style: style || 'solid',
                    requirements: requirements || {},
                };
                __engineCtx.memoryRoles[hubId].push(r);
            } else {
                if (name) r.name = name;
                if (color) r.color = color;
                if (permissions) r.permissions = permissions;
                if (position !== undefined) r.position = position;
                if (hoist !== undefined) r.hoist = Boolean(hoist);
                if (mentionable !== undefined) r.mentionable = Boolean(mentionable);
                if (icon !== undefined) r.icon = icon || undefined;
                if (style !== undefined) r.style = style || 'solid';
                if (requirements !== undefined) r.requirements = requirements || {};
            }
            updatedRole = r;
        }
        await persistCoreStoreKv('roles', __engineCtx.memoryRoles);
        await __engineCtx.auditAction(req, ds, hubId, 'ROLE_UPDATED', updatedRole?.name || name || roleId, { _targetId: roleId, color, permissions });
        if (app.io) app.io.emit('COMMUNITY_ROLE_UPDATED', { hubId, role: updatedRole });
        return reply.send(updatedRole);
    };
const deleteRoleHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, roleId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
            } catch (e) {}
        }
        if (__engineCtx.memoryRoles[hubId]) {
            __engineCtx.memoryRoles[hubId] = __engineCtx.memoryRoles[hubId].filter(r => r.id !== roleId);
            await persistCoreStoreKv('roles', __engineCtx.memoryRoles);
        }
        await __engineCtx.auditAction(req, ds, hubId, 'ROLE_DELETED', roleId, { _targetId: roleId });
        if (app.io) app.io.emit('COMMUNITY_ROLE_DELETED', { hubId, roleId });
        return { success: true, id: roleId };
    };
    Object.assign(__engineCtx, { boostHubHandler, getHubBoostStatusHandler, updateMemberRoleHandler, kickMemberHandler, getRolesHandler, createRoleHandler, updateRoleHandler, deleteRoleHandler });
}

module.exports = { registerChunk018 };
