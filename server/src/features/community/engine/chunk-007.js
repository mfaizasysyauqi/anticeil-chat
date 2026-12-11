"use strict";
const { registerMessageMediaAttachments, enrichMessagesWithRetention } = require("../../media/retention.service");
const { loadColonySafetyContext, evaluateColonySafetyContent, verifyChannelAccess } = require(".././moderation.service");
const { persistCoreStoreKv, listThreadsKv, createThreadKv, listThreadMessagesKv, appendThreadMessageKv } = require(".././kv-parity.service");

function registerChunk007(app, __engineCtx) {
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
        const modCtx = buildModerationCtx(ds);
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
const getThreadMessagesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { threadId } = req.params;
        const ds = await __engineCtx.getDb();
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        if (ds && __engineCtx.dbReady) {
            try {
                const thRows = await ds.query('SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1', [threadId]);
                if (thRows?.[0]?.channel_id) {
                    const acc = await verifyChannelAccess(buildModerationCtx(ds), callerId, thRows[0].channel_id);
                    if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
                }
            } catch {}
        }
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_thread_messages WHERE thread_id = $1 ORDER BY created_at ASC', [threadId]);
                const mapped = (rows || []).map(r => ({
                    id: r.id,
                    threadId: r.thread_id,
                    channelId: r.channel_id,
                    senderId: r.sender_id,
                    senderName: r.sender_name,
                    senderAvatar: r.sender_avatar,
                    senderRole: r.sender_role || 'member',
                    content: r.content,
                    attachments: typeof r.attachments === 'string' ? JSON.parse(r.attachments || '[]') : (r.attachments || []),
                    reactions: typeof r.reactions === 'string' ? JSON.parse(r.reactions || '{}') : (r.reactions || {}),
                    superReactions: typeof r.super_reactions === 'string' ? JSON.parse(r.super_reactions || '{}') : (r.super_reactions || {}),
                    createdAt: r.created_at
                }));
                return enrichMessagesWithRetention(mapped);
            } catch (e) {}
        }
        return enrichMessagesWithRetention(await listThreadMessagesKv(threadId));
    };
const sendThreadMessageHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const callerId = __engineCtx.requireAuth(req, reply);
        if (!callerId) return;
        const { threadId } = req.params;
        const { channelId, content, senderName = 'User', senderAvatar = null, senderRole = 'member', attachments = [] } = req.body || {};
        const id = `msg_th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const senderId = callerId;
        const now = new Date().toISOString();
        const ds = await __engineCtx.getDb();
        let resolvedChannelId = channelId;
        if (!resolvedChannelId && ds && __engineCtx.dbReady) {
            try {
                const thRows = await ds.query('SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1', [threadId]);
                resolvedChannelId = thRows?.[0]?.channel_id || resolvedChannelId;
            } catch {}
        }
        if (resolvedChannelId) {
            const acc = await verifyChannelAccess(buildModerationCtx(ds), senderId, resolvedChannelId);
            if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
        }
        const modCtx = buildModerationCtx(ds);
        const safetyCtx = await loadColonySafetyContext(modCtx, { channelId });
        const resolvedHubId = safetyCtx.hubId || null;
        if (resolvedHubId) {
            const realRole = (safetyCtx.hubRow?.owner_id === senderId || safetyCtx.hubRow?.ownerId === senderId)
                ? 'owner'
                : (__engineCtx.memoryHubMembers?.[resolvedHubId]?.[senderId] || senderRole || 'member');
            const safetyCheck = await evaluateColonySafetyContent(modCtx, {
                hubId: resolvedHubId,
                channelId,
                senderId,
                senderName,
                senderRole: realRole,
                content: content || '',
                attachments,
            });
            if (!safetyCheck.allowed) {
                return reply.status(safetyCheck.status).send({
                    error: safetyCheck.error,
                    rule: safetyCheck.rule,
                    message: safetyCheck.message,
                });
            }
        }
        const msg = {
            id,
            threadId,
            channelId,
            senderId,
            senderName,
            senderAvatar,
            senderRole,
            content: content || '',
            attachments,
            reactions: {},
            replyTo: (req.body && req.body.replyTo) || null,
            createdAt: now
        };
        msg.attachments = await registerMessageMediaAttachments({
            channelId: channelId || '',
            hubId: resolvedHubId,
            messageId: id,
            senderId,
            attachments,
        });
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_thread_messages (id, thread_id, channel_id, sender_id, sender_name, sender_avatar, sender_role, content, attachments, reactions, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
                    [id, threadId, channelId || '', senderId, senderName, senderAvatar, senderRole, msg.content, JSON.stringify(msg.attachments), JSON.stringify({}), now]
                );
                await ds.query(
                    'UPDATE anticeil_community_threads SET message_count = message_count + 1, last_message_at = $1, updated_at = $1 WHERE id = $2',
                    [now, threadId]
                );
            } catch (e) {}
        }
        await appendThreadMessageKv(threadId, msg, channelId);
        if (app.io) {
            app.io.emit('COMMUNITY_THREAD_MESSAGE_CREATED', msg);
        }
        return msg;
    };
const deleteChannelHandler = async (req, reply) => {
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
        if (ds && __engineCtx.dbReady) {
            try {
                const platformId = await __engineCtx.resolvePlatformId(req, ds);
                await ds.query('DELETE FROM anticeil_community_messages WHERE channel_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_assignments WHERE channel_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_calendar_events WHERE channel_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_channels WHERE id = $1 AND (platform_id = $2 OR platform_id IS NULL)', [id, platformId]);
            } catch (e) {}
        }
        const memIdx = __engineCtx.memoryChannels.findIndex(c => c.id === id);
        if (memIdx >= 0) __engineCtx.memoryChannels.splice(memIdx, 1);
        delete __engineCtx.memoryMessages[id];
        await persistCoreStoreKv('channels', __engineCtx.memoryChannels);
        await persistCoreStoreKv('messages', __engineCtx.memoryMessages);

        if (chMeta.hubId && chMeta.hubId !== 'anticeil') {
            await __engineCtx.auditAction(req, ds, chMeta.hubId, 'CHANNEL_DELETED', `#${chMeta.channelName || id}`, { _targetId: id });
        }
        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_DELETED', { id });
        }
        return { success: true, id };
    };
const buildPolicyCtx = (ds) => ({
        ds,
        dbReady: __engineCtx.dbReady,
        resolveEquivalentUserIds: __engineCtx.resolveEquivalentUserIds,
        memoryHubMembers: __engineCtx.memoryHubMembers,
        memoryHubs: __engineCtx.memoryHubs,
        memoryChannels: __engineCtx.memoryChannels,
        memoryMessages: __engineCtx.memoryMessages,
    });
const buildModerationCtx = (ds) => ({
        ds,
        dbReady: __engineCtx.dbReady,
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
    Object.assign(__engineCtx, { deleteChannelPermissionHandler, getThreadsHandler, createThreadHandler, getThreadMessagesHandler, sendThreadMessageHandler, deleteChannelHandler, buildPolicyCtx, buildModerationCtx });
}

module.exports = { registerChunk007 };
