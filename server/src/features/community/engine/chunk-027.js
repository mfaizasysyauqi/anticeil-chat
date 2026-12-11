"use strict";
const { persistCoreStoreKv, buildOfflineColonyMembers } = require(".././kv-parity.service");

function registerChunk027(app, __engineCtx) {
const updateColonyAppPermissionsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;
        const { permissions, allowedChannels, enabled, settings } = req.body || {};

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_colony_apps
                     SET permissions = CASE WHEN $1::text IS NOT NULL THEN $1 ELSE permissions END,
                         allowed_channels = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE allowed_channels END,
                         enabled = COALESCE($3, enabled),
                         settings = CASE WHEN $4::text IS NOT NULL THEN $4 ELSE settings END,
                         updated_at = NOW()
                     WHERE hub_id = $5 AND app_id = $6`,
                    [
                        permissions ? JSON.stringify(permissions) : null,
                        allowedChannels ? JSON.stringify(allowedChannels) : null,
                        typeof enabled === 'boolean' ? enabled : null,
                        settings ? JSON.stringify(settings) : null,
                        targetHubId,
                        appId
                    ]
                );

                // Update hub installed_apps json
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    try {
                        const curr = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                        if (Array.isArray(curr)) {
                            const updated = curr.map(a => {
                                if (a.id === appId) {
                                    return {
                                        ...a,
                                        permissions: permissions !== undefined ? permissions : a.permissions,
                                        allowedChannels: allowedChannels !== undefined ? allowedChannels : a.allowedChannels,
                                        enabled: enabled !== undefined ? enabled : a.enabled,
                                        settings: settings !== undefined ? settings : a.settings
                                    };
                                }
                                return a;
                            });
                            await ds.query('UPDATE anticeil_community_hubs SET installed_apps = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(updated), targetHubId]);
                        }
                    } catch (e) {}
                }
            } catch (e) {}
        }

        const existingKvApps = await __engineCtx.kvGet(`colony_apps_${targetHubId}`, []);
        if (Array.isArray(existingKvApps)) {
            await __engineCtx.kvSet(`colony_apps_${targetHubId}`, existingKvApps.map(a => {
                if (a.id === appId) {
                    return {
                        ...a,
                        permissions: permissions !== undefined ? permissions : a.permissions,
                        allowedChannels: allowedChannels !== undefined ? allowedChannels : a.allowedChannels,
                        enabled: enabled !== undefined ? enabled : a.enabled,
                        settings: settings !== undefined ? settings : a.settings
                    };
                }
                return a;
            }));
        }

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(__engineCtx.memoryHubs[idx].installedApps)) {
            __engineCtx.memoryHubs[idx].installedApps = __engineCtx.memoryHubs[idx].installedApps.map(a => {
                if (a.id === appId) {
                    return {
                        ...a,
                        permissions: permissions !== undefined ? permissions : a.permissions,
                        allowedChannels: allowedChannels !== undefined ? allowedChannels : a.allowedChannels,
                        enabled: enabled !== undefined ? enabled : a.enabled,
                        settings: settings !== undefined ? settings : a.settings
                    };
                }
                return a;
            });
        }

        await __engineCtx.auditAction(req, ds, targetHubId, 'APP_PERMISSIONS_UPDATED', appId, { _targetId: appId, permissions, allowedChannels, enabled });
        if (app.io) {
            app.io.emit('COLONY_APP_UPDATED', { hubId: targetHubId, appId, permissions, allowedChannels, enabled });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId });
        }

        return reply.send({ success: true, appId, permissions, allowedChannels, enabled });
    };
const deleteHubHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const { id } = req.params;
        const platformId = await __engineCtx.resolvePlatformId(req, ds);

        if (id === 'anticeil') {
            return reply.status(403).send({ message: 'Colony resmi Anticeil tidak dapat dihapus.' });
        }

        if (ds && __engineCtx.dbReady) {
            try {
                const hubRows = await ds.query('SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                if (!hubRows || hubRows.length === 0) {
                    return reply.status(404).send({ message: 'Colony tidak ditemukan.' });
                }
                const ownerId = hubRows[0].owner_id;
                if (ownerId && ownerId !== userId) {
                    return reply.status(403).send({ message: 'Hanya Pemilik Colony yang berhak menghapus Colony ini.' });
                }
                await ds.query('DELETE FROM anticeil_colony_apps WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_assignments WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_calendar_events WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_messages WHERE channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id = $1)', [id]);
                await ds.query('DELETE FROM anticeil_community_channels WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_roles WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_invites WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_bans WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_audit_log WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_hubs WHERE id = $1 AND (platform_id = $2 OR platform_id IS NULL)', [id, platformId]);
            } catch (e) {
                console.error('[deleteHubHandler] Error deleting hub:', e);
            }
        }
        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === id);
        if (idx >= 0) __engineCtx.memoryHubs.splice(idx, 1);
        for (let i = __engineCtx.memoryChannels.length - 1; i >= 0; i--) {
            if (__engineCtx.memoryChannels[i]?.hubId === id) __engineCtx.memoryChannels.splice(i, 1);
        }
        delete __engineCtx.memoryHubMembers[id];
        delete __engineCtx.memoryRoles[id];
        delete __engineCtx.memoryInvites[id];
        delete __engineCtx.memoryBans[id];
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        await persistCoreStoreKv('roles', __engineCtx.memoryRoles);
        await persistCoreStoreKv('invites', __engineCtx.memoryInvites);
        await persistCoreStoreKv('bans', __engineCtx.memoryBans);
        if (app.io) app.io.emit('COMMUNITY_HUB_DELETED', { id });
        return reply.send({ success: true, id });
    };
const getColonyMembersHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const hubId = req.params?.hubId || req.params?.id;
        if (!hubId || hubId === 'anticeil') {
            return reply.send([]);
        }
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    `SELECT DISTINCT ON (m.user_id)
                        m.user_id as id,
                        m.role,
                        m.role_label as "roleLabel",
                        m.nickname,
                        m.join_method as "joinMethod",
                        m.created_at as "joinedAt",
                        ui."firstName",
                        ui."lastName",
                        ui.email,
                        ui."imageUrl" as avatar,
                        u."platformRole",
                        u.created as "accountCreatedAt",
                        p.avatar_url AS profile_avatar,
                        p.widgets AS profile_widgets
                     FROM anticeil_community_members m
                     LEFT JOIN "user" u ON u.id = m.user_id
                     LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                     LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = m.user_id OR p.user_id = u.id OR p.user_id = ui.id)
                     WHERE m.hub_id = $1
                     ORDER BY m.user_id, CASE WHEN m.role = 'owner' THEN 1 WHEN m.role = 'admin' THEN 2 ELSE 3 END ASC`,
                    [hubId]
                );
                const enriched = [];
                for (const r of rows || []) {
                    const name = `${r.firstName || ''} ${r.lastName || ''}`.trim() || r.email?.split('@')[0] || 'Pengguna Anticeil';
                    let widgets = {};
                    try {
                        widgets = typeof r.profile_widgets === 'string' ? JSON.parse(r.profile_widgets) : (r.profile_widgets || {});
                    } catch {}
                    const resolvedAvatar =
                        (r.profile_avatar && !String(r.profile_avatar).includes('logo.'))
                            ? r.profile_avatar
                            : (r.avatar || null);
                    const colProf = await __engineCtx.kvGet(`colony_member_profile_${hubId}_${r.id}`, null);
                    enriched.push({
                        id: r.id,
                        name,
                        nickname: colProf?.nickname || r.nickname || null,
                        email: r.email || '',
                        avatar: colProf?.avatar || resolvedAvatar,
                        username: r.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') || null,
                        role: r.role || 'member',
                        roleLabel: r.roleLabel || (r.role === 'owner' ? 'Pemilik' : r.role === 'admin' ? 'Admin' : undefined),
                        platformRole: r.platformRole || undefined,
                        displayNameStyle: widgets.displayNameStyle || 'default',
                        avatarDecoration: widgets.avatarDecoration || 'none',
                        nameplate: widgets.nameplate || 'none',
                        customCosmeticUrls: widgets.customCosmeticUrls || undefined,
                        joinedAt: r.joinedAt || null,
                        accountCreatedAt: r.accountCreatedAt || null,
                        joinMethod: r.joinMethod || (r.role === 'owner' ? 'Pembuat Colony' : 'Tautan Undangan'),
                        status: __engineCtx.resolvePublicPresenceStatus(r.id, __engineCtx.getReqUserId(req)),
                    });
                }
                return reply.send(enriched);
            } catch (e) {
                console.error('[getColonyMembersHandler] Error:', e);
            }
        }
        return reply.send(await buildOfflineColonyMembers({ hubId, memoryHubs: __engineCtx.memoryHubs, memoryHubMembers: __engineCtx.memoryHubMembers }));
    };
    Object.assign(__engineCtx, { updateColonyAppPermissionsHandler, deleteHubHandler, getColonyMembersHandler });
}

module.exports = { registerChunk027 };
