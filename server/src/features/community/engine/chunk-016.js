"use strict";
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk016(app, __engineCtx) {
const getColonyAppsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_colony_apps WHERE hub_id = $1 ORDER BY installed_at DESC',
                    [targetHubId]
                );
                if (rows && rows.length > 0) {
                    const apps = rows.map(r => ({
                        id: r.app_id,
                        name: r.name,
                        description: r.description || '',
                        category: r.category || 'Utilities',
                        icon: r.icon,
                        banner: r.banner,
                        badge: r.badge,
                        verified: Boolean(r.verified),
                        slashCommands: r.slash_commands ? (typeof r.slash_commands === 'string' ? JSON.parse(r.slash_commands) : r.slash_commands) : [],
                        permissions: r.permissions ? (typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions) : [],
                        allowedChannels: r.allowed_channels ? (typeof r.allowed_channels === 'string' ? JSON.parse(r.allowed_channels) : r.allowed_channels) : [],
                        settings: r.settings ? (typeof r.settings === 'string' ? JSON.parse(r.settings) : r.settings) : {},
                        enabled: r.enabled !== false,
                        installedBy: r.installed_by || 'Admin',
                        installedAt: r.installed_at
                    }));
                    return reply.send(apps);
                }

                // Fallback to installed_apps in anticeil_community_hubs
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    const parsed = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        return reply.send(parsed);
                    }
                }
            } catch (e) {}
        }

        const kvApps = await __engineCtx.kvGet(`colony_apps_${targetHubId}`, null);
        if (Array.isArray(kvApps)) {
            return reply.send(kvApps);
        }
        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(__engineCtx.memoryHubs[idx].installedApps)) {
            return reply.send(__engineCtx.memoryHubs[idx].installedApps);
        }
        return reply.send([]);
    };
const installColonyAppHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;
        const body = req.body || {};

        const appData = {
            id: appId,
            name: body.name || appId,
            description: body.description || '',
            category: body.category || 'Utilities',
            icon: body.icon || '🤖',
            banner: body.banner || '',
            badge: body.badge || 'Colony Bot',
            verified: body.verified !== undefined ? Boolean(body.verified) : true,
            slashCommands: Array.isArray(body.slashCommands) ? body.slashCommands : (body.commands || []),
            permissions: Array.isArray(body.permissions) ? body.permissions : ['Send Messages', 'Embed Links', 'Use Slash Commands'],
            allowedChannels: Array.isArray(body.allowedChannels) ? body.allowedChannels : [],
            settings: body.settings || {},
            enabled: true,
            installedBy: req.principal?.name || 'Admin',
            installedAt: new Date().toISOString()
        };

        if (ds && __engineCtx.dbReady) {
            try {
                const rowId = `app_${targetHubId}_${appId}`;
                await ds.query(
                    `INSERT INTO anticeil_colony_apps (
                        id, hub_id, app_id, name, description, category, icon, banner, badge, verified,
                        slash_commands, permissions, allowed_channels, settings, enabled, installed_by, installed_at, updated_at
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                        $11, $12, $13, $14, true, $15, NOW(), NOW()
                    )
                    ON CONFLICT (hub_id, app_id) DO UPDATE SET
                        name = EXCLUDED.name,
                        description = EXCLUDED.description,
                        category = EXCLUDED.category,
                        icon = EXCLUDED.icon,
                        banner = EXCLUDED.banner,
                        badge = EXCLUDED.badge,
                        verified = EXCLUDED.verified,
                        slash_commands = EXCLUDED.slash_commands,
                        permissions = EXCLUDED.permissions,
                        enabled = true,
                        updated_at = NOW()`,
                    [
                        rowId,
                        targetHubId,
                        appId,
                        appData.name,
                        appData.description,
                        appData.category,
                        appData.icon,
                        appData.banner,
                        appData.badge,
                        appData.verified,
                        JSON.stringify(appData.slashCommands),
                        JSON.stringify(appData.permissions),
                        JSON.stringify(appData.allowedChannels),
                        JSON.stringify(appData.settings),
                        appData.installedBy
                    ]
                );

                // Sync to anticeil_community_hubs.installed_apps
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                let currApps = [];
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    try {
                        currApps = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                        if (!Array.isArray(currApps)) currApps = [];
                    } catch (e) {}
                }
                const filtered = currApps.filter(a => a.id !== appId);
                filtered.push(appData);
                await ds.query(
                    'UPDATE anticeil_community_hubs SET installed_apps = $1, updated_at = NOW() WHERE id = $2',
                    [JSON.stringify(filtered), targetHubId]
                );

                // Add bot as colony member
                const botUserId = `bot_${appId}`;
                const botMemberId = `mem_${targetHubId}_${botUserId}`;
                await ds.query(
                    `INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label)
                     VALUES ($1, $2, $3, 'bot', 'Bot')
                     ON CONFLICT (hub_id, user_id) DO UPDATE SET role = 'bot', role_label = 'Bot'`,
                    [botMemberId, targetHubId, botUserId]
                );
            } catch (e) {}
        }

        const existingKvApps = await __engineCtx.kvGet(`colony_apps_${targetHubId}`, []);
        const nextKvApps = (Array.isArray(existingKvApps) ? existingKvApps : []).filter(a => a.id !== appId);
        nextKvApps.push(appData);
        await __engineCtx.kvSet(`colony_apps_${targetHubId}`, nextKvApps);
        if (!__engineCtx.memoryHubMembers[targetHubId]) __engineCtx.memoryHubMembers[targetHubId] = {};
        __engineCtx.memoryHubMembers[targetHubId][`bot_${appId}`] = 'bot';

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            const list = Array.isArray(__engineCtx.memoryHubs[idx].installedApps) ? __engineCtx.memoryHubs[idx].installedApps : [];
            const filtered = list.filter(a => a.id !== appId);
            filtered.push(appData);
            __engineCtx.memoryHubs[idx].installedApps = filtered;
        }

        await __engineCtx.auditAction(req, ds, targetHubId, 'APP_INSTALLED', appData.name, { _targetId: appId, appId, permissions: appData.permissions });
        if (app.io) {
            app.io.emit('COLONY_APP_INSTALLED', { hubId: targetHubId, app: appData });
            app.io.emit('COMMUNITY_MEMBER_JOINED', {
                hubId: targetHubId,
                member: {
                    id: `bot_${appId}`,
                    name: appData.name,
                    role: 'bot',
                    roleLabel: 'Bot',
                    avatarUrl: appData.icon,
                    isBot: true
                }
            });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId });
        }

        return reply.send({ success: true, app: appData });
    };
const uninstallColonyAppHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await __engineCtx.requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_colony_apps WHERE hub_id = $1 AND app_id = $2', [targetHubId, appId]);

                // Sync to anticeil_community_hubs.installed_apps
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    try {
                        const currApps = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                        if (Array.isArray(currApps)) {
                            const filtered = currApps.filter(a => a.id !== appId);
                            await ds.query('UPDATE anticeil_community_hubs SET installed_apps = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(filtered), targetHubId]);
                        }
                    } catch (e) {}
                }

                // Remove bot member
                const botUserId = `bot_${appId}`;
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [targetHubId, botUserId]);
            } catch (e) {}
        }

        const existingKvApps = await __engineCtx.kvGet(`colony_apps_${targetHubId}`, []);
        await __engineCtx.kvSet(`colony_apps_${targetHubId}`, (Array.isArray(existingKvApps) ? existingKvApps : []).filter(a => a.id !== appId));
        if (__engineCtx.memoryHubMembers[targetHubId]) delete __engineCtx.memoryHubMembers[targetHubId][`bot_${appId}`];

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(__engineCtx.memoryHubs[idx].installedApps)) {
            __engineCtx.memoryHubs[idx].installedApps = __engineCtx.memoryHubs[idx].installedApps.filter(a => a.id !== appId);
        }

        await __engineCtx.auditAction(req, ds, targetHubId, 'APP_UNINSTALLED', appId, { _targetId: appId, appId });
        if (app.io) {
            app.io.emit('COLONY_APP_UNINSTALLED', { hubId: targetHubId, appId });
            app.io.emit('COMMUNITY_MEMBER_REMOVED', { hubId: targetHubId, userId: `bot_${appId}` });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId });
        }

        return reply.send({ success: true, appId });
    };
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
    Object.assign(__engineCtx, { getColonyAppsHandler, installColonyAppHandler, uninstallColonyAppHandler, updateColonyAppPermissionsHandler, deleteHubHandler });
}

module.exports = { registerChunk016 };
