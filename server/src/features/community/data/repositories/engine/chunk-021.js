"use strict";
const { syncMediaPauseStates } = require("../../../../media/data/repositories/retention.service");
const { loadUserFullSettings } = require("../../../../users/data/repositories/permissions.service");
const { maybeSyncExpiredBoostsThrottled } = require("../boost-reset.service");
const { persistCoreStoreKv, getTemplateKv, upsertTemplateKv, deleteTemplateKv } = require("../kv-parity.service");

function registerChunk021(app, __engineCtx) {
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
    Object.assign(__engineCtx, { getDiscoverColoniesHandler, getTemplateHandler, createOrSyncTemplateHandler, deleteTemplateHandler });
}

module.exports = { registerChunk021 };
