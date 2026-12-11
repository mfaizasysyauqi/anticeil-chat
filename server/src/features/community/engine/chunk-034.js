"use strict";
const { listCollectionKv, upsertCollectionKv, deleteCollectionKv } = require(".././kv-parity.service");

function registerChunk034(app, __engineCtx) {
const getCalendarEventsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                try {
                    await ds.query(`
                        DELETE FROM anticeil_calendar_events
                        WHERE (channel_id IS NOT NULL AND channel_id != '' AND channel_id NOT IN (SELECT id FROM anticeil_community_channels))
                           OR (hub_id IS NOT NULL AND hub_id != '' AND hub_id != 'anticeil' AND hub_id NOT IN (SELECT id FROM anticeil_community_hubs))
                    `);
                } catch (purgeErr) {}

                const rows = await ds.query(
                    `SELECT DISTINCT e.* FROM anticeil_calendar_events e
                     LEFT JOIN anticeil_community_members m ON m.hub_id = e.hub_id AND m.user_id = $1
                     WHERE e.user_id = $1 OR e.hub_id = 'anticeil' OR m.user_id = $1
                     ORDER BY e.start_time ASC`,
                    [userId]
                );
                return reply.send(rows.map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    hubName: r.hub_name,
                    channelId: r.channel_id,
                    channelName: r.channel_name,
                    title: r.title,
                    description: r.description,
                    type: r.type,
                    startTime: r.start_time,
                    endTime: r.end_time,
                    status: r.status,
                    createdAt: r.created_at
                })));
            } catch (e) {}
        }
        const kvAll = await listCollectionKv('colony_calendar_kv');
        return reply.send((Array.isArray(kvAll) ? kvAll : []).filter(e => e.userId === userId || e.hubId === 'anticeil'));
    };
const createCalendarEventHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { title, description = '', hubId = 'anticeil', hubName = 'Anticeil', channelId, channelName, type = 'meeting', startTime, endTime } = req.body || {};
        if (!title || !startTime) return reply.status(400).send({ message: 'Title and startTime required' });
        if (channelId) {
            const acc = await __engineCtx.requireChannelMembership(req, reply, channelId);
            if (!acc) return;
        }
        const id = `cal_ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await __engineCtx.getDb();
        const event = {
            id,
            userId,
            hubId,
            hubName,
            channelId,
            channelName,
            title,
            description,
            type,
            startTime,
            endTime: endTime || null,
            status: 'scheduled',
            createdAt: new Date().toISOString()
        };
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_calendar_events (id, user_id, hub_id, hub_name, channel_id, channel_name, title, description, type, start_time, end_time, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
                    [id, userId, hubId, hubName, channelId || null, channelName || null, title, description, type, startTime, endTime || null, 'scheduled']
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_calendar_kv', event);
        return reply.send(event);
    };
const updateCalendarEventHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const { title, description, type, startTime, endTime, status, channelId, channelName, hubId, hubName } = req.body || {};
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(`
                    UPDATE anticeil_calendar_events
                    SET title = COALESCE($1, title),
                        description = COALESCE($2, description),
                        type = COALESCE($3, type),
                        start_time = COALESCE($4, start_time),
                        end_time = COALESCE($5, end_time),
                        status = COALESCE($6, status),
                        channel_id = COALESCE($7, channel_id),
                        channel_name = COALESCE($8, channel_name),
                        hub_id = COALESCE($9, hub_id),
                        hub_name = COALESCE($10, hub_name)
                    WHERE id = $11 AND user_id = $12
                `, [title || null, description || null, type || null, startTime || null, endTime || null, status || null, channelId || null, channelName || null, hubId || null, hubName || null, id, userId]);
            } catch (e) {}
        }
        await upsertCollectionKv('colony_calendar_kv', { id, ...(title ? { title } : {}), ...(description !== undefined ? { description } : {}), ...(type ? { type } : {}), ...(startTime ? { startTime } : {}), ...(endTime !== undefined ? { endTime } : {}), ...(status ? { status } : {}), ...(channelId ? { channelId } : {}), ...(channelName ? { channelName } : {}), ...(hubId ? { hubId } : {}), ...(hubName ? { hubName } : {}) });
        return reply.send({ success: true, id });
    };
const deleteCalendarEventHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_calendar_events WHERE id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_calendar_kv', id);
        return reply.send({ success: true, id });
    };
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
    Object.assign(__engineCtx, { getCalendarEventsHandler, createCalendarEventHandler, updateCalendarEventHandler, deleteCalendarEventHandler, getAssignmentsHandler, createAssignmentHandler, updateAssignmentHandler, deleteAssignmentHandler, getCallLogsHandler });
}

module.exports = { registerChunk034 };
