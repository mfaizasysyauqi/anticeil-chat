"use strict";
const { loadColonySafetyContext, evaluateColonySafetyContent } = require(".././moderation.service");
const { persistCoreStoreKv, listThreadsKv, createThreadKv } = require(".././kv-parity.service");

function registerChunk005(app, __engineCtx) {
const updateChannelHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        const chMeta = await __engineCtx.resolveChannelMeta(ds, id);
        if (chMeta?.hubId) {
            const perm = await __engineCtx.requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = __engineCtx.requireAuth(req, reply);
            if (!uid) return;
        }
        const body = req.body || {};
        const {
            name,
            description,
            type,
            isPrivate,
            permissionOverwrites,
            categoryId,
            categoryName,
            slowmode,
            contentVisibility,
            isAnnouncement,
            defaultAutoArchiveDuration,
            userLimit,
            bitrate,
            avatar,
            iconUrl,
        } = body;
        const jsonOverwrites = permissionOverwrites !== undefined ? JSON.stringify(permissionOverwrites) : null;
        const hasAvatarUpdate = avatar !== undefined || iconUrl !== undefined;
        const resolvedAvatar = hasAvatarUpdate ? (avatar ?? iconUrl ?? '') : null;
        const categoryProvided = Object.prototype.hasOwnProperty.call(body, 'categoryId') || Object.prototype.hasOwnProperty.call(body, 'categoryName');
        const resolvedUserLimit = userLimit !== undefined
            ? (__engineCtx.clampChannelUserLimit(type || 'voice', Number(userLimit)) ?? 0)
            : null;
        let updatedChannel = null;
        if (ds && __engineCtx.dbReady) {
            try {
                const platformId = await __engineCtx.resolvePlatformId(req, ds);
                const res = await ds.query(
                    `UPDATE anticeil_community_channels SET
                        name = COALESCE($1, name),
                        description = COALESCE($2, description),
                        type = COALESCE($3, type),
                        is_private = COALESCE($4, is_private),
                        permission_overwrites = COALESCE($5, permission_overwrites),
                        category_id = CASE WHEN $8::boolean THEN $9 ELSE category_id END,
                        category_name = CASE WHEN $8::boolean THEN $10 ELSE category_name END,
                        slowmode = COALESCE($11, slowmode),
                        content_visibility = COALESCE($12, content_visibility),
                        is_announcement = COALESCE($13, is_announcement),
                        default_auto_archive_duration = COALESCE($14, default_auto_archive_duration),
                        user_limit = COALESCE($15, user_limit),
                        bitrate = COALESCE($16, bitrate),
                        avatar_url = CASE WHEN $17::boolean THEN NULLIF($18::text, '') ELSE avatar_url END,
                        updated_at = NOW()
                     WHERE id = $6 AND (platform_id = $7 OR platform_id IS NULL) RETURNING *`,
                    [
                        name ?? null,
                        description !== undefined ? description : null,
                        type ?? null,
                        typeof isPrivate === 'boolean' ? isPrivate : null,
                        jsonOverwrites,
                        id,
                        platformId,
                        categoryProvided,
                        categoryId || null,
                        categoryName || null,
                        typeof slowmode === 'number' ? slowmode : null,
                        contentVisibility || null,
                        typeof isAnnouncement === 'boolean' ? isAnnouncement : null,
                        typeof defaultAutoArchiveDuration === 'number' ? defaultAutoArchiveDuration : null,
                        resolvedUserLimit,
                        typeof bitrate === 'number' ? bitrate : null,
                        hasAvatarUpdate,
                        resolvedAvatar,
                    ]
                );
                if (res && res[0]) {
                    updatedChannel = __engineCtx.formatChannelRow(res[0]);
                }
            } catch (e) {}
        }
        const memIdx = __engineCtx.memoryChannels.findIndex(c => c.id === id);
        if (memIdx >= 0) {
            if (name) __engineCtx.memoryChannels[memIdx].name = name;
            if (description !== undefined) __engineCtx.memoryChannels[memIdx].description = description;
            if (type) __engineCtx.memoryChannels[memIdx].type = type;
            if (isPrivate !== undefined) __engineCtx.memoryChannels[memIdx].isPrivate = isPrivate;
            if (permissionOverwrites !== undefined) __engineCtx.memoryChannels[memIdx].permissionOverwrites = permissionOverwrites;
            if (categoryProvided) {
                __engineCtx.memoryChannels[memIdx].categoryId = categoryId || undefined;
                __engineCtx.memoryChannels[memIdx].categoryName = categoryName || undefined;
            }
            if (typeof slowmode === 'number') __engineCtx.memoryChannels[memIdx].slowmode = slowmode;
            if (contentVisibility) __engineCtx.memoryChannels[memIdx].contentVisibility = contentVisibility;
            if (typeof isAnnouncement === 'boolean') __engineCtx.memoryChannels[memIdx].isAnnouncement = isAnnouncement;
            if (typeof defaultAutoArchiveDuration === 'number') __engineCtx.memoryChannels[memIdx].defaultAutoArchiveDuration = defaultAutoArchiveDuration;
            if (resolvedUserLimit !== null) __engineCtx.memoryChannels[memIdx].userLimit = resolvedUserLimit;
            if (typeof bitrate === 'number') __engineCtx.memoryChannels[memIdx].bitrate = bitrate;
            if (hasAvatarUpdate) {
                __engineCtx.memoryChannels[memIdx].avatar = resolvedAvatar || undefined;
                __engineCtx.memoryChannels[memIdx].iconUrl = resolvedAvatar || undefined;
            }
            if (!updatedChannel) {
                updatedChannel = __engineCtx.formatChannelRow(__engineCtx.memoryChannels[memIdx]);
            }
        }
        if (!updatedChannel) {
            updatedChannel = __engineCtx.formatChannelRow({
                id,
                name: name || 'channel',
                description: description || '',
                category: 'CHANNELS',
                hub_id: 'anticeil',
                type: type || 'text',
                is_private: Boolean(isPrivate),
                is_direct_message: false,
                category_id: categoryId || undefined,
                category_name: categoryName || undefined,
                slowmode: typeof slowmode === 'number' ? slowmode : 0,
                content_visibility: contentVisibility || 'default',
                is_announcement: Boolean(isAnnouncement || type === 'announcement'),
                default_auto_archive_duration: typeof defaultAutoArchiveDuration === 'number' ? defaultAutoArchiveDuration : 1440,
                user_limit: resolvedUserLimit ?? undefined,
                bitrate: typeof bitrate === 'number' ? bitrate : undefined,
                avatar_url: resolvedAvatar || undefined,
                permission_overwrites: permissionOverwrites || [],
            });
        }
        const chHubId = updatedChannel?.hubId || 'anticeil';
        if (updatedChannel && chHubId !== 'anticeil') {
            await __engineCtx.auditAction(req, ds, chHubId, 'CHANNEL_UPDATED', `#${updatedChannel.name || id}`, {
                _targetId: id,
                ...(name ? { name } : {}),
                ...(description !== undefined ? { description } : {}),
                ...(typeof isPrivate === 'boolean' ? { isPrivate } : {}),
                ...(typeof slowmode === 'number' ? { slowmode } : {}),
            });
        }
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        if (app.io && updatedChannel) {
            app.io.emit('COMMUNITY_CHANNEL_UPDATED', updatedChannel);
        }
        return updatedChannel;
    };
const getChannelPermissionsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const access = await __engineCtx.requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT permission_overwrites FROM anticeil_community_channels WHERE id = $1', [channelId]);
                if (rows && rows[0] && rows[0].permission_overwrites) {
                    const parsed = typeof rows[0].permission_overwrites === 'string'
                        ? JSON.parse(rows[0].permission_overwrites)
                        : rows[0].permission_overwrites;
                    return Array.isArray(parsed) ? parsed : [];
                }
            } catch (e) {}
        }
        const mem = __engineCtx.memoryChannels.find(c => c.id === channelId);
        return mem?.permissionOverwrites || [];
    };
const updateChannelPermissionHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId, targetId } = req.params;
        const { type = 'role', name = targetId, allow = [], deny = [] } = req.body || {};
        const ds = await __engineCtx.getDb();
        const chMeta = await __engineCtx.resolveChannelMeta(ds, channelId);
        if (chMeta?.hubId) {
            const perm = await __engineCtx.requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = __engineCtx.requireAuth(req, reply);
            if (!uid) return;
        }
        const overwriteItem = {
            id: targetId,
            type,
            name,
            allow: Array.isArray(allow) ? allow : [],
            deny: Array.isArray(deny) ? deny : []
        };
        let hubId = 'anticeil';
        let chName = channelId;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1', [channelId]);
                if (rows && rows[0]) {
                    hubId = rows[0].hub_id || 'anticeil';
                    chName = rows[0].name || channelId;
                    let currentOverwrites = [];
                    if (rows[0].permission_overwrites) {
                        try {
                            currentOverwrites = typeof rows[0].permission_overwrites === 'string'
                                ? JSON.parse(rows[0].permission_overwrites)
                                : rows[0].permission_overwrites;
                        } catch {}
                    }
                    if (!Array.isArray(currentOverwrites)) currentOverwrites = [];
                    const nextOverwrites = [
                        ...currentOverwrites.filter(o => o.id !== targetId),
                        overwriteItem
                    ];
                    await ds.query(
                        'UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2',
                        [JSON.stringify(nextOverwrites), channelId]
                    );
                }
            } catch (e) {}
        }

        const mem = __engineCtx.memoryChannels.find(c => c.id === channelId);
        if (mem) {
            if (!Array.isArray(mem.permissionOverwrites)) mem.permissionOverwrites = [];
            mem.permissionOverwrites = [
                ...mem.permissionOverwrites.filter(o => o.id !== targetId),
                overwriteItem
            ];
            hubId = mem.hubId || hubId;
            chName = mem.name || chName;
        }

        await __engineCtx.auditAction(req, ds, hubId, 'CHANNEL_PERMISSION_UPDATE', `#${chName}`, {
            _targetId: targetId,
            targetId,
            type,
            allowCount: allow.length,
            denyCount: deny.length
        });

        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_PERMISSIONS_UPDATED', {
                channelId,
                overwrite: overwriteItem
            });
        }

        return overwriteItem;
    };
const deleteChannelPermissionHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId, targetId } = req.params;
        const ds = await __engineCtx.getDb();
        const chMeta = await __engineCtx.resolveChannelMeta(ds, channelId);
        if (chMeta?.hubId) {
            const perm = await __engineCtx.requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = __engineCtx.requireAuth(req, reply);
            if (!uid) return;
        }
        let hubId = 'anticeil';
        let chName = channelId;

        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1', [channelId]);
                if (rows && rows[0]) {
                    hubId = rows[0].hub_id || 'anticeil';
                    chName = rows[0].name || channelId;
                    let currentOverwrites = [];
                    if (rows[0].permission_overwrites) {
                        try {
                            currentOverwrites = typeof rows[0].permission_overwrites === 'string'
                                ? JSON.parse(rows[0].permission_overwrites)
                                : rows[0].permission_overwrites;
                        } catch {}
                    }
                    if (Array.isArray(currentOverwrites)) {
                        const nextOverwrites = currentOverwrites.filter(o => o.id !== targetId);
                        await ds.query(
                            'UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2',
                            [JSON.stringify(nextOverwrites), channelId]
                        );
                    }
                }
            } catch (e) {}
        }

        const mem = __engineCtx.memoryChannels.find(c => c.id === channelId);
        if (mem && Array.isArray(mem.permissionOverwrites)) {
            mem.permissionOverwrites = mem.permissionOverwrites.filter(o => o.id !== targetId);
            hubId = mem.hubId || hubId;
            chName = mem.name || chName;
        }

        await __engineCtx.auditAction(req, ds, hubId, 'CHANNEL_PERMISSION_DELETE', `#${chName}`, {
            _targetId: targetId,
            targetId
        });

        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_PERMISSIONS_UPDATED', {
                channelId,
                deletedTargetId: targetId
            });
        }

        return { success: true, channelId, targetId };
    };
const getThreadsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const access = await __engineCtx.requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const search = req.query?.search;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                let query = 'SELECT * FROM anticeil_community_threads WHERE channel_id = $1';
                const params = [channelId];
                if (search) {
                    query += ' AND LOWER(name) LIKE $2';
                    params.push(`%${search.toLowerCase()}%`);
                }
                query += ' ORDER BY last_message_at DESC';
                const rows = await ds.query(query, params);
                return (rows || []).map(r => ({
                    id: r.id,
                    channelId: r.channel_id,
                    name: r.name,
                    creatorId: r.creator_id,
                    creatorName: r.creator_name,
                    creatorAvatar: r.creator_avatar,
                    messageCount: Number(r.message_count) || 0,
                    lastMessageAt: r.last_message_at,
                    createdAt: r.created_at
                }));
            } catch (e) {}
        }
        return listThreadsKv(channelId, search);
    };
const createThreadHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const access = await __engineCtx.requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const { name, creatorName = 'User', creatorAvatar = null, initialMessage = '' } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Thread name is required' });
        const id = `thread_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await __engineCtx.getDb();
        const creatorId = access.userId;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const threadCtx = await loadColonySafetyContext(modCtx, { channelId });
        if (threadCtx.hubId) {
            const creatorRole = (threadCtx.hubRow?.owner_id === creatorId || threadCtx.hubRow?.ownerId === creatorId)
                ? 'owner'
                : (__engineCtx.memoryHubMembers?.[threadCtx.hubId]?.[creatorId] || 'member');
            const safetyCheck = await evaluateColonySafetyContent(modCtx, {
                hubId: threadCtx.hubId,
                channelId,
                senderId: creatorId,
                senderName: creatorName,
                senderRole: creatorRole,
                content: `${name} ${initialMessage || ''}`.trim(),
            });
            if (!safetyCheck.allowed) {
                return reply.status(safetyCheck.status).send({
                    error: safetyCheck.error,
                    rule: safetyCheck.rule,
                    message: safetyCheck.message,
                });
            }
        }
        const now = new Date().toISOString();
        const thread = {
            id,
            channelId,
            name: name.trim(),
            creatorId,
            creatorName,
            creatorAvatar,
            messageCount: initialMessage ? 1 : 0,
            lastMessageAt: now,
            createdAt: now
        };
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_threads (id, channel_id, name, creator_id, creator_name, creator_avatar, message_count, last_message_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
                    [id, channelId, thread.name, creatorId, creatorName, creatorAvatar, thread.messageCount, now, now, now]
                );
                if (initialMessage) {
                    const msgId = `msg_th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                    await ds.query(
                        'INSERT INTO anticeil_community_thread_messages (id, thread_id, channel_id, sender_id, sender_name, sender_avatar, content, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
                        [msgId, id, channelId, creatorId, creatorName, creatorAvatar, initialMessage, now]
                    );
                }
            } catch (e) {}
        }
        await createThreadKv(channelId, thread, initialMessage);
        if (app.io) {
            app.io.emit('COMMUNITY_THREAD_CREATED', thread);
        }
        return thread;
    };
    Object.assign(__engineCtx, { updateChannelHandler, getChannelPermissionsHandler, updateChannelPermissionHandler, deleteChannelPermissionHandler, getThreadsHandler, createThreadHandler });
}

module.exports = { registerChunk005 };
