"use strict";
const { listColonyWebhooks, listMyWebhooks, createColonyWebhook, updateColonyWebhook, regenerateWebhookToken, deleteColonyWebhook } = require(".././integrations.service");
const { listCollectionKv, upsertCollectionKv, deleteCollectionKv } = require(".././kv-parity.service");

function registerChunk025(app, __engineCtx) {
const getAssignmentsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { channelId, hubId } = req.query || {};
        const ds = await __engineCtx.getDb();
        if (channelId) {
            const acc = await __engineCtx.requireChannelMembership(req, reply, channelId);
            if (!acc) return;
        }
        if (ds && __engineCtx.dbReady) {
            try {
                // Auto purge orphaned assignments where channel or colony was deleted
                try {
                    await ds.query(`
                        DELETE FROM anticeil_assignments
                        WHERE (channel_id IS NOT NULL AND channel_id != '' AND channel_id NOT IN (SELECT id FROM anticeil_community_channels))
                           OR (hub_id IS NOT NULL AND hub_id != '' AND hub_id != 'anticeil' AND hub_id NOT IN (SELECT id FROM anticeil_community_hubs))
                    `);
                } catch (purgeErr) {}

                let query = 'SELECT * FROM anticeil_assignments';
                let params = [];
                if (channelId) {
                    query += ' WHERE channel_id = $1 ORDER BY created_at DESC';
                    params = [channelId];
                } else if (hubId) {
                    query += ' WHERE hub_id = $1 ORDER BY created_at DESC';
                    params = [hubId];
                } else {
                    query += ' WHERE (user_id = $1 OR user_id = $2) ORDER BY created_at DESC';
                    params = [userId, 'all'];
                }
                const rows = await ds.query(query, params);
                return reply.send(rows.map(r => ({
                    id: r.id,
                    title: r.title,
                    description: r.description,
                    columnId: r.column_id,
                    channelId: r.channel_id,
                    channelName: r.channel_name,
                    hubId: r.hub_id,
                    hubName: r.hub_name,
                    assigneeId: r.assignee_id || r.user_id,
                    assigneeName: r.assignee_name || 'Member',
                    assigneeAvatar: r.assignee_avatar || null,
                    priority: r.priority,
                    dueDate: r.due_date,
                    tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || []),
                    completedAt: r.completed_at,
                    createdAt: r.created_at
                })));
            } catch (e) {}
        }
        const kvItems = await listCollectionKv('colony_assignments_kv');
        const filtered = kvItems.filter(a => {
            if (channelId) return a.channelId === channelId;
            if (hubId) return a.hubId === hubId;
            return a.assigneeId === userId || a.userId === userId;
        });
        return reply.send(filtered);
    };
const createAssignmentHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const {
            id: reqId,
            title,
            description = '',
            columnId = 'todo',
            channelId = 'kanban-dev',
            channelName = 'tugas-tim',
            hubId = 'anticeil',
            hubName = 'Anticeil Official',
            assigneeId,
            assigneeName,
            assigneeAvatar,
            priority = 'medium',
            dueDate,
            tags = []
        } = req.body || {};
        if (!title) return reply.status(400).send({ message: 'Title is required' });
        const id = reqId || `assign_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await __engineCtx.getDb();
        const tagsJson = JSON.stringify(tags);
        const now = new Date().toISOString();
        const finalAssigneeId = assigneeId || userId;
        const finalAssigneeName = assigneeName || 'Member';
        const finalAssigneeAvatar = assigneeAvatar || null;
        const assignment = {
            id,
            title,
            description,
            columnId,
            channelId,
            channelName,
            hubId,
            hubName,
            assigneeId: finalAssigneeId,
            assigneeName: finalAssigneeName,
            assigneeAvatar: finalAssigneeAvatar,
            priority,
            dueDate,
            tags,
            createdAt: now
        };
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_assignments (id, user_id, title, description, column_id, channel_id, channel_name, hub_id, hub_name, assignee_id, assignee_name, assignee_avatar, priority, due_date, tags, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)',
                    [id, userId, title, description, columnId, channelId, channelName, hubId, hubName, finalAssigneeId, finalAssigneeName, finalAssigneeAvatar, priority, dueDate || null, tagsJson, now, now]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_assignments_kv', { ...assignment, userId });
        return reply.send(assignment);
    };
const updateAssignmentHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const { columnId, title, description, priority, dueDate, isCompleted, completedAt: reqCompletedAt } = req.body || {};
        const ds = await __engineCtx.getDb();
        const completedAt = reqCompletedAt !== undefined ? reqCompletedAt : (isCompleted || columnId === 'done' ? new Date().toISOString() : null);
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_assignments SET column_id = COALESCE($1, column_id), title = COALESCE($2, title), description = COALESCE($3, description), priority = COALESCE($4, priority), due_date = COALESCE($5, due_date), completed_at = $6, updated_at = NOW() WHERE id = $7 AND (user_id = $8 OR assignee_id = $8)',
                    [columnId || null, title || null, description || null, priority || null, dueDate || null, completedAt, id, userId]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_assignments_kv', { id, ...(columnId ? { columnId } : {}), ...(title ? { title } : {}), ...(description !== undefined ? { description } : {}), ...(priority ? { priority } : {}), ...(dueDate !== undefined ? { dueDate } : {}), completedAt });
        return reply.send({ success: true, id, columnId, completedAt });
    };
const deleteAssignmentHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_assignments WHERE id = $1 AND (user_id = $2 OR assignee_id = $2)', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_assignments_kv', id);
        return reply.send({ success: true, id });
    };
const getCallLogsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_call_logs WHERE user_id = $1 OR peer_id = $1 ORDER BY timestamp DESC LIMIT 50',
                    [userId]
                );
                const items = [];
                for (const r of rows) {
                    let avatar = r.peer_avatar;
                    if ((!avatar || avatar.includes('logo.')) && r.peer_id) {
                        const u = await __engineCtx.getDbUserProfile(ds, r.peer_id);
                        if (u && u.avatar && !u.avatar.includes('logo.')) {
                            avatar = u.avatar;
                        }
                    }
                    items.push({
                        id: r.id,
                        peerId: r.peer_id,
                        peerName: r.peer_name,
                        peerAvatar: avatar,
                        type: r.type,
                        isVideo: r.is_video,
                        duration: r.duration,
                        timestamp: r.timestamp,
                        colonyId: r.colony_id || null,
                        hubName: r.hub_name || null,
                        hubIcon: r.hub_icon || null,
                        isDm: r.is_dm !== false,
                    });
                }
                return reply.send(items);
            } catch (e) {}
        }
        const kvLogs = await listCollectionKv('colony_call_logs_kv');
        return reply.send((Array.isArray(kvLogs) ? kvLogs : []).filter(l => l.userId === userId || l.peerId === userId).slice(0, 50));
    };
const createCallLogHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const {
            peerId,
            peerName,
            peerAvatar = null,
            type = 'outgoing',
            isVideo = false,
            duration = null,
            colonyId = null,
            hubName = null,
            hubIcon = null,
            isDm = true,
        } = req.body || {};
        const id = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await __engineCtx.getDb();
        const now = new Date().toISOString();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_call_logs (id, user_id, peer_id, peer_name, peer_avatar, type, is_video, duration, timestamp, created_at, colony_id, hub_name, hub_icon, is_dm) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)',
                    [id, userId, peerId, peerName, peerAvatar, type, isVideo, duration, now, now, colonyId, hubName, hubIcon, isDm]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_call_logs_kv', { id, userId, peerId, peerName, peerAvatar, type, isVideo, duration, timestamp: now, createdAt: now, colonyId, hubName, hubIcon, isDm });
        return reply.send({ success: true, id });
    };
const deleteCallLogHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_call_logs WHERE id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_call_logs_kv', id);
        return reply.send({ success: true, id });
    };
const ytScrapeCache = new Map();
const getYouTubeSearchHandler = async (req, reply) => {
        const query = (req.query?.q || '').trim();
        const category = (req.query?.category || '').trim();
        const page = Math.max(1, parseInt(req.query?.page || '1', 10) || 1);
        const cacheKey = `${query ? `q:${query.toLowerCase()}` : `cat:${category || 'trending'}`}:p:${page}`;

        const cached = ytScrapeCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < 1000 * 60 * 30) {
            return reply.send({ items: cached.items, page, hasMore: cached.items.length > 0 });
        }

        const DISCOVERY_QUERIES = [
            'trending music videos',
            'popular gaming highlights',
            'lofi hip hop beats live',
            'indonesian trending music',
            'tech review documentary',
            'anime ost live concert',
            'street food travel vlog',
            'acoustic chill playlist',
        ];
        const SEARCH_PAGE_SUFFIXES = ['', 'official', 'live', 'mix', 'full', 'highlights'];

        let effectiveQuery = query;
        if (!effectiveQuery && page > 1) {
            effectiveQuery = DISCOVERY_QUERIES[(page - 2) % DISCOVERY_QUERIES.length];
        } else if (effectiveQuery && page > 1) {
            const suffix = SEARCH_PAGE_SUFFIXES[(page - 1) % SEARCH_PAGE_SUFFIXES.length];
            if (suffix) effectiveQuery = `${effectiveQuery} ${suffix}`;
        }

        try {
            const searchUrl = effectiveQuery
                ? `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}`
                : `https://www.youtube.com/feed/trending`;

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6500);

            const res = await fetch(searchUrl, {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                }
            });
            clearTimeout(timeoutId);

            if (!res.ok) {
                return reply.send({ items: cached ? cached.items : [] });
            }

            const html = await res.text();
            const match = html.match(/ytInitialData\s*=\s*({.+?});<\/script>/);
            if (!match) {
                return reply.send({ items: cached ? cached.items : [] });
            }

            const json = JSON.parse(match[1]);
            const items = [];

            // 1. Search Results extraction
            const searchContents = json.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
            if (Array.isArray(searchContents)) {
                for (const section of searchContents) {
                    const itemSection = section.itemSectionRenderer?.contents;
                    if (Array.isArray(itemSection)) {
                        for (const item of itemSection) {
                            const v = item.videoRenderer;
                            if (v && v.videoId) {
                                items.push({
                                    id: v.videoId,
                                    title: v.title?.runs?.[0]?.text || 'YouTube Video',
                                    channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
                                    duration: v.lengthText?.simpleText || '',
                                    views: v.viewCountText?.simpleText || '',
                                    uploadedAt: v.publishedTimeText?.simpleText || '',
                                    thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
                                });
                            }
                        }
                    }
                }
            }

            // 2. Trending / Feed extraction
            if (items.length === 0) {
                const tabs = json.contents?.twoColumnBrowseResultsRenderer?.tabs;
                if (Array.isArray(tabs)) {
                    for (const tab of tabs) {
                        const tabContents = tab.tabRenderer?.content?.sectionListRenderer?.contents;
                        if (Array.isArray(tabContents)) {
                            for (const sec of tabContents) {
                                const subItems = sec.itemSectionRenderer?.contents?.[0]?.shelfRenderer?.content?.expandedShelfContentsRenderer?.items;
                                if (Array.isArray(subItems)) {
                                    for (const it of subItems) {
                                        const v = it.videoRenderer;
                                        if (v && v.videoId) {
                                            items.push({
                                                id: v.videoId,
                                                title: v.title?.runs?.[0]?.text || 'YouTube Video',
                                                channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
                                                duration: v.lengthText?.simpleText || '',
                                                views: v.viewCountText?.simpleText || '',
                                                uploadedAt: v.publishedTimeText?.simpleText || '',
                                                thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
                                            });
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            const limitedItems = items.slice(0, 16);
            if (limitedItems.length > 0) {
                ytScrapeCache.set(cacheKey, { timestamp: Date.now(), items: limitedItems });
            }
            return reply.send({ items: limitedItems, page, hasMore: limitedItems.length > 0 && page < 10 });
        } catch (err) {
            const fallbackItems = cached ? cached.items : [];
            return reply.send({ items: fallbackItems, page, hasMore: false });
        }
    };
const getColonyWebhooksHandler = async (req, reply) => {
        const colonyId = req.params?.colonyId;
        if (!colonyId) return reply.status(400).send({ error: 'colonyId is required' });
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        return reply.send(await listColonyWebhooks(colonyId));
    };
const createColonyWebhookHandler = async (req, reply) => {
        const colonyId = req.params?.colonyId;
        const { name, channelId, avatarUrl } = req.body || {};
        if (!colonyId || !channelId) {
            return reply.status(400).send({ error: 'colonyId and channelId are required' });
        }
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const currentUserId = perm.callerId;
        const created = await createColonyWebhook({
            colonyId,
            channelId,
            name,
            avatarUrl,
            userId: currentUserId,
            actorName: req.principal?.name || 'Admin',
        });
        return reply.send(created);
    };
const updateColonyWebhookHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const body = req.body || {};
        const updated = await updateColonyWebhook({
            colonyId,
            webhookId,
            updates: {
                name: body.name,
                channelId: body.channelId,
                avatarUrl: body.avatarUrl,
                enabled: body.enabled,
            },
            actorName: req.principal?.name || 'Admin',
        });
        if (!updated) return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
        return reply.send(updated);
    };
const regenerateWebhookTokenHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const updated = await regenerateWebhookToken({
            colonyId,
            webhookId,
            actorName: req.principal?.name || 'Admin',
        });
        if (!updated) return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
        return reply.send(updated);
    };
const deleteColonyWebhookHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        if (!webhookId) return reply.status(400).send({ success: false, error: 'webhookId is required' });
        const perm = await __engineCtx.requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        return reply.send(await deleteColonyWebhook({
            colonyId,
            webhookId,
            actorName: req.principal?.name || 'Admin',
        }));
    };
const getMyColonyWebhooksHandler = async (req, reply) => {
        const currentUserId = __engineCtx.requireAuth(req, reply);
        if (!currentUserId) return;
        return reply.send(await listMyWebhooks(currentUserId));
    };
    Object.assign(__engineCtx, { getAssignmentsHandler, createAssignmentHandler, updateAssignmentHandler, deleteAssignmentHandler, getCallLogsHandler, createCallLogHandler, deleteCallLogHandler, getYouTubeSearchHandler, getColonyWebhooksHandler, createColonyWebhookHandler, updateColonyWebhookHandler, regenerateWebhookTokenHandler, deleteColonyWebhookHandler, getMyColonyWebhooksHandler });
}

module.exports = { registerChunk025 };
