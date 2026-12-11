"use strict";
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk018(app, __engineCtx) {
const createHubHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
        const { name, description = '', color = 'bg-indigo-600', icon = 'code', iconUrl = null, tags = [], emojis = [] } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Nama server wajib diisi' });

        const id = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const initials = (name || 'SV').slice(0, 2).toUpperCase();
        const inviteCode = await __engineCtx.generateUniqueInviteCode(ds);
        const isPublic = req.body?.isPublic !== undefined ? Boolean(req.body.isPublic) : (req.body?.visibility === 'public');
        const hub = {
            id,
            name,
            description,
            iconType: icon || 'code',
            initials,
            inviteCode,
            color,
            iconUrl,
            role: 'owner',
            ownerId: userId,
            isPublic,
            visibility: isPublic ? 'public' : 'private',
            tags: tags.length ? tags : ['komunitas'],
            emojis: emojis.length ? emojis : [{ id: '1', name: 'rocket', char: '≡ƒÜÇ' }],
            boostsCount: 0,
            boostTier: 0,
            platformId
        };

        const defaultChannelId = `ch-${Date.now().toString(36)}-general`;
        const defaultChannel = {
            id: defaultChannelId,
            name: 'general',
            description: `Saluran obrolan umum untuk server ${name}`,
            category: 'CHANNELS',
            hubId: id,
            type: 'text',
            isDirectMessage: false,
            platformId
        };
        const initialEngagement = __engineCtx.normalizeEngagementSettings({
            ...req.body?.engagementSettings,
            systemChannelId: req.body?.engagementSettings?.systemChannelId || defaultChannelId,
        });
        hub.engagementSettings = initialEngagement;
        const defaultVoiceId = `ch-${Date.now().toString(36)}-voice`;
        const defaultVoiceChannel = {
            id: defaultVoiceId,
            name: 'General',
            description: `Saluran suara & video untuk server ${name}`,
            category: 'CHANNELS',
            hubId: id,
            type: 'voice',
            isDirectMessage: false,
            platformId
        };

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, icon_url, invite_code, color, tags, emojis, boosts_count, boost_tier, platform_id, owner_id, is_public, visibility, engagement_settings) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)',
                    [hub.id, hub.name, hub.description, hub.iconType, hub.initials, hub.iconUrl, hub.inviteCode, hub.color, JSON.stringify(hub.tags), JSON.stringify(hub.emojis), 0, 0, platformId, userId, isPublic, hub.visibility, JSON.stringify(initialEngagement)]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                    [defaultChannel.id, defaultChannel.name, defaultChannel.description, defaultChannel.category, defaultChannel.hubId, false, platformId, 'text', false]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                    [defaultVoiceChannel.id, defaultVoiceChannel.name, defaultVoiceChannel.description, defaultVoiceChannel.category, defaultVoiceChannel.hubId, false, platformId, 'voice', false]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING',
                    [`${id}_${userId}`, id, userId, 'owner', 'Pemilik', platformId]
                );
            } catch (e) {
                console.error('[createHubHandler] Error inserting hub & member:', e);
            }
        }
        __engineCtx.memoryHubs.push(hub);
        if (!__engineCtx.memoryHubMembers[id]) __engineCtx.memoryHubMembers[id] = {};
        if (userId && userId !== 'default-user') {
            __engineCtx.memoryHubMembers[id][userId] = 'owner';
        }
        __engineCtx.memoryChannels.push(defaultChannel, defaultVoiceChannel);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        await __engineCtx.dispatchColonySystemMessage(ds, {
            hub,
            kind: 'tips',
            actorId: userId,
            actorName: hub.name,
            explicitChannelId: defaultChannel.id,
        }).catch(() => {});
        await __engineCtx.auditAction(req, ds, id, 'HUB_CREATED', name, { _targetId: id });
        if (app.io && isPublic) {
            app.io.emit('COMMUNITY_COLONY_DISCOVER_UPDATED', { colony: hub });
        }
        return reply.status(201).send({
            ...hub,
            defaultChannel
        });
    };
    Object.assign(__engineCtx, { createHubHandler });
}

module.exports = { registerChunk018 };
