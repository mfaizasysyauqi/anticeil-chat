"use strict";
const { persistCoreStoreKv, getTemplateKv, upsertTemplateKv, deleteTemplateKv } = require(".././kv-parity.service");

function registerChunk017(app, __engineCtx) {
const createOrSyncTemplateHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, colonyId } = req.params;
        const targetHubId = hubId || colonyId;
        const body = req.body || {};
        const templateName = body.name || 'Server Template';
        const templateDesc = body.description || '';
        const code = body.code || `tpl-${targetHubId.substring(0, 6)}`;
        const creatorName = req.principal?.name || 'Admin';

        let blueprint = { channels: [], categories: [], roles: [] };

        if (ds && __engineCtx.dbReady) {
            try {
                const channels = await ds.query(
                    'SELECT id, name, description, category, type FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC',
                    [targetHubId]
                );
                const roles = await ds.query(
                    'SELECT id, name, color, permissions, position FROM anticeil_community_roles WHERE hub_id = $1 ORDER BY position ASC',
                    [targetHubId]
                );
                blueprint = {
                    name: templateName,
                    description: templateDesc,
                    channels: (channels || []).map(c => ({
                        name: c.name,
                        description: c.description || '',
                        category: c.category || 'CHANNELS',
                        type: c.type || 'text'
                    })),
                    roles: (roles || []).map(r => ({
                        name: r.name,
                        color: r.color,
                        permissions: typeof r.permissions === 'string' ? JSON.parse(r.permissions || '[]') : r.permissions,
                        position: r.position
                    }))
                };

                const templateSettings = {
                    name: templateName,
                    description: templateDesc,
                    code,
                    lastSyncedAt: new Date().toISOString()
                };

                await ds.query(
                    `INSERT INTO anticeil_colony_templates (code, hub_id, name, description, creator_name, blueprint, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
                     ON CONFLICT (code) DO UPDATE SET
                        name = EXCLUDED.name,
                        description = EXCLUDED.description,
                        blueprint = EXCLUDED.blueprint,
                        updated_at = NOW()`,
                    [code, targetHubId, templateName, templateDesc, creatorName, JSON.stringify(blueprint)]
                );

                await ds.query(
                    'UPDATE anticeil_community_hubs SET template_settings = $1, updated_at = NOW() WHERE id = $2',
                    [JSON.stringify(templateSettings), targetHubId]
                );

                await __engineCtx.auditAction(req, ds, targetHubId, 'TEMPLATE_SYNC', templateName, { code });

                return reply.send({
                    success: true,
                    code,
                    templateSettings,
                    blueprint
                });
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error syncing template');
            }
        }

        const hubMem = __engineCtx.memoryHubs.find(h => h.id === targetHubId);
        const chMem = __engineCtx.memoryChannels.filter(c => (c.hubId === targetHubId || c.colonyId === targetHubId) && !c.isDirectMessage);
        const roleMem = __engineCtx.memoryRoles[targetHubId] || [];
        blueprint = {
            name: templateName,
            description: templateDesc,
            channels: chMem.map(c => ({ name: c.name, description: c.description || '', category: c.category || 'CHANNELS', type: c.type || 'text' })),
            roles: roleMem.map(r => ({ name: r.name, color: r.color || '#6366f1', permissions: r.permissions || [], position: r.position || 0 }))
        };
        const templateSettings = { name: templateName, description: templateDesc, code, lastSyncedAt: new Date().toISOString() };
        await upsertTemplateKv({ code, hubId: targetHubId, name: templateName, description: templateDesc, creatorName, usageCount: 0, blueprint, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        if (hubMem) {
            hubMem.templateSettings = templateSettings;
            await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        }
        await __engineCtx.auditAction(req, ds, targetHubId, 'TEMPLATE_SYNC', templateName, { code });
        return reply.send({ success: true, code, templateSettings, blueprint });
    };
const deleteTemplateHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, colonyId } = req.params;
        const targetHubId = hubId || colonyId;

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_colony_templates WHERE hub_id = $1', [targetHubId]);
                await ds.query("UPDATE anticeil_community_hubs SET template_settings = '{}', updated_at = NOW() WHERE id = $1", [targetHubId]);
                await __engineCtx.auditAction(req, ds, targetHubId, 'TEMPLATE_DELETE', await __engineCtx.resolveHubDisplayName(ds, targetHubId), { _targetId: targetHubId });
                return reply.send({ success: true });
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error deleting template');
            }
        }
        await deleteTemplateKv(targetHubId);
        const hubMem = __engineCtx.memoryHubs.find(h => h.id === targetHubId);
        if (hubMem) {
            hubMem.templateSettings = {};
            await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        }
        await __engineCtx.auditAction(req, ds, targetHubId, 'TEMPLATE_DELETE', targetHubId, { _targetId: targetHubId });
        return reply.send({ success: true });
    };
const useTemplateHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { code } = req.params;
        const body = req.body || {};
        const newServerName = body.name || 'Server Baru';
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        const creatorId = req.principal?.id || 'admin';

        if (ds && __engineCtx.dbReady) {
            try {
                const tRows = await ds.query('SELECT * FROM anticeil_colony_templates WHERE code = $1 LIMIT 1', [code]);
                if (!tRows || tRows.length === 0) {
                    return reply.status(404).send({ message: 'Template tidak ditemukan' });
                }
                const tpl = tRows[0];
                const blueprint = typeof tpl.blueprint === 'string' ? JSON.parse(tpl.blueprint) : tpl.blueprint;

                // Create new hub
                const newHubId = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                const initials = (newServerName || 'SV').slice(0, 2).toUpperCase();
                const inviteCode = await __engineCtx.generateUniqueInviteCode(ds);

                await ds.query(
                    `INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, invite_code, color, tags, emojis, boosts_count, boost_tier, platform_id)
                     VALUES ($1, $2, $3, 'code', $4, $5, 'bg-emerald-600', '["komunitas","template"]', '[]', 0, 0, $6)`,
                    [newHubId, newServerName, tpl.description || '', initials, inviteCode, platformId]
                );

                // Add creator as owner member
                await ds.query(
                    `INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id)
                     VALUES ($1, $2, $3, 'owner', 'Pemilik', $4)`,
                    [`mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, newHubId, creatorId, platformId]
                );

                // Create blueprint channels
                const createdChannels = [];
                const bChannels = blueprint.channels && blueprint.channels.length > 0 ? blueprint.channels : [{ name: 'general', category: 'CHANNELS', type: 'text' }];

                for (let i = 0; i < bChannels.length; i++) {
                    const ch = bChannels[i];
                    const chId = `ch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
                    await ds.query(
                        `INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, type, platform_id)
                         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)`,
                        [chId, ch.name, ch.description || '', ch.category || 'CHANNELS', newHubId, ch.type || 'text', platformId]
                    );
                    createdChannels.push({
                        id: chId,
                        name: ch.name,
                        description: ch.description || '',
                        category: ch.category || 'CHANNELS',
                        hubId: newHubId,
                        type: ch.type || 'text'
                    });
                }

                // Increment usage count
                await ds.query('UPDATE anticeil_colony_templates SET usage_count = usage_count + 1 WHERE code = $1', [code]);

                const newHub = {
                    id: newHubId,
                    name: newServerName,
                    description: tpl.description || '',
                    initials,
                    inviteCode,
                    color: 'bg-emerald-600',
                    role: 'owner',
                    channels: createdChannels
                };

                if (app.io) {
                    app.io.emit('COMMUNITY_HUB_CREATED', newHub);
                }

                return reply.status(201).send(newHub);
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error instantiating server from template');
            }
        }

        const kvTpl = await getTemplateKv(code, false);
        if (!kvTpl) {
            return reply.status(404).send({ message: 'Template tidak ditemukan' });
        }
        const newHubId = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const initials = (newServerName || 'SV').slice(0, 2).toUpperCase();
        const inviteCode = await __engineCtx.generateUniqueInviteCode(ds);
        const bp = kvTpl.blueprint || { channels: [] };
        const createdChannels = (bp.channels && bp.channels.length > 0 ? bp.channels : [{ name: 'general', category: 'CHANNELS', type: 'text' }]).map((ch, i) => ({
            id: `ch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
            name: ch.name,
            description: ch.description || '',
            category: ch.category || 'CHANNELS',
            hubId: newHubId,
            colonyId: newHubId,
            type: ch.type || 'text',
            isDirectMessage: false,
        }));
        const newHub = {
            id: newHubId,
            name: newServerName,
            description: kvTpl.description || '',
            initials,
            inviteCode,
            color: 'bg-emerald-600',
            ownerId: creatorId,
            role: 'owner',
            channels: createdChannels,
        };
        __engineCtx.memoryHubs.push(newHub);
        __engineCtx.memoryChannels.push(...createdChannels);
        if (!__engineCtx.memoryHubMembers[newHubId]) __engineCtx.memoryHubMembers[newHubId] = {};
        __engineCtx.memoryHubMembers[newHubId][creatorId] = 'owner';
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        await upsertTemplateKv({ ...kvTpl, usageCount: Number(kvTpl.usageCount || 0) + 1 });
        if (app.io) app.io.emit('COMMUNITY_HUB_CREATED', newHub);
        return reply.status(201).send(newHub);
    };
    Object.assign(__engineCtx, { createOrSyncTemplateHandler, deleteTemplateHandler, useTemplateHandler });
}

module.exports = { registerChunk017 };
