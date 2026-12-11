"use strict";
const { loadUserFullSettings, kvGetMessageRequests, kvSaveMessageRequests } = require("../../../../users/data/repositories/permissions.service");
const { dispatchUserNotifications, listUserNotifications, markUserNotificationRead, markAllUserNotificationsRead, emitFriendActivityNotifications, resolveActorIdentity } = require("../notifications-audit.service");
const { listCollectionKv, upsertCollectionKv } = require("../kv-parity.service");

function registerChunk039(app, __engineCtx) {
const ignoreMessageRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_message_requests WHERE id = $1', [id]);
            } catch (e) {}
        }
        const kvReqs = await kvGetMessageRequests();
        if (kvReqs.some(r => r.id === id)) {
            await kvSaveMessageRequests(kvReqs.filter(r => r.id !== id));
        }
        return reply.send({ success: true, id });
    };
const spamMessageRequestHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const ds = await __engineCtx.getDb();
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('UPDATE anticeil_message_requests SET is_spam = TRUE WHERE id = $1', [id]);
            } catch (e) {}
        }
        const kvReqs = await kvGetMessageRequests();
        if (kvReqs.some(r => r.id === id)) {
            await kvSaveMessageRequests(kvReqs.map(r => (r.id === id ? { ...r, isSpam: true } : r)));
        }
        return reply.send({ success: true, id });
    };
const getNotificationsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const ds = await __engineCtx.getDb();
        const eqIds = await __engineCtx.resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        const items = await listUserNotifications(ds, __engineCtx.dbReady, userId, eqIds);
        return reply.send(items);
    };
const markNotificationReadHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { id } = req.params;
        const userId = __engineCtx.getReqUserId(req);
        const ds = await __engineCtx.getDb();
        const eqIds = await __engineCtx.resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        return reply.send(await markUserNotificationRead(ds, __engineCtx.dbReady, app, userId, id, eqIds));
    };
const markAllNotificationsReadHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const userId = __engineCtx.getReqUserId(req);
        const ds = await __engineCtx.getDb();
        const eqIds = await __engineCtx.resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        return reply.send(await markAllUserNotificationsRead(ds, __engineCtx.dbReady, app, userId, eqIds));
    };
const createNotificationHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const body = req.body || {};
        const ds = await __engineCtx.getDb();
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady: __engineCtx.dbReady,
            getDbUserProfile: __engineCtx.getDbUserProfile,
            getReqUserId: __engineCtx.getReqUserId,
            fallbackName: body.actorName || 'Anggota',
        });
        const targets = Array.isArray(body.targetUserIds) && body.targetUserIds.length > 0
            ? body.targetUserIds
            : body.userId && body.userId !== 'all'
                ? [body.userId]
                : [];
        if (targets.length === 0) {
            return reply.status(400).send({ error: 'RECIPIENTS_REQUIRED', message: 'Daftar penerima notifikasi wajib diisi.' });
        }
        const created = await dispatchUserNotifications({
            ds,
            dbReady: __engineCtx.dbReady,
            app,
            recipientIds: targets,
            actorId: body.actorId || actor.actorId,
            actorName: body.actorName || actor.actorName,
            actorUsername: body.actorUsername,
            actorAvatar: body.actorAvatar || actor.actorAvatar,
            type: body.type || 'mention',
            title: body.title || 'Notifikasi Baru',
            summary: body.summary || '',
            channelId: body.channelId || null,
            channelName: body.channelName || 'general',
            colonyId: body.colonyId || body.hubId || null,
            hubName: body.hubName || null,
            messageId: body.messageId || null,
            isMention: (body.type || 'mention') === 'mention' || Boolean(body.isMention),
            isEveryone: Boolean(body.isEveryone),
            isRoleMention: Boolean(body.isRoleMention),
            messageOwnerId: body.messageOwnerId || null,
        });
        return reply.send({ success: true, id: created[0]?.id || null, createdCount: created.length, items: created });
    };
const emitNotificationActivityHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const body = req.body || {};
        const actor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
        const actorId = actor.actorId || __engineCtx.getReqUserId(req);
        if (!actorId || actorId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized' });
        }

        const activityType = body.activityType;
        let recipientIds = Array.isArray(body.recipientIds) ? body.recipientIds : [];
        let title = body.title || 'Aktivitas Teman';
        let summary = body.summary || '';
        const colonyId = body.colonyId || body.hubId || null;
        let hubName = body.hubName || null;

        const { activityPrivacy } = await loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), actorId);
        if (activityPrivacy.shareMyActivity === false) {
            return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'shareMyActivity_disabled' });
        }

        if (activityType === 'stream_started' && colonyId) {
            if (activityPrivacy.shareWhenStreaming === false) {
                return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'shareWhenStreaming_disabled' });
            }
            const explicitColonySetting = activityPrivacy.colonyPrivacyMap?.[colonyId];
            if (explicitColonySetting === false || (activityPrivacy.shareServerScope === 'none' && explicitColonySetting !== true)) {
                return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'colony_activity_disabled' });
            }
            hubName = hubName || await __engineCtx.resolveHubDisplayName(ds, colonyId);
            if (recipientIds.length === 0) {
                const membersSet = new Set();
                const scope = activityPrivacy.shareServerScope || 'all';
                const maxMembers = scope === 'small' ? 200 : Number.MAX_SAFE_INTEGER;
                if (ds && __engineCtx.dbReady) {
                    try {
                        const rows = await ds.query(
                            scope === 'small'
                                ? 'SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 205'
                                : 'SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 500',
                            [colonyId]
                        );
                        if (rows && rows.length > 0 && (explicitColonySetting === true || rows.length <= maxMembers)) {
                            for (const r of rows) membersSet.add(r.user_id);
                        }
                    } catch {}
                }
                const memObj = __engineCtx.memoryHubMembers[colonyId] || {};
                const memKeys = Object.keys(memObj);
                if (memKeys.length > 0 && (explicitColonySetting === true || memKeys.length <= maxMembers)) {
                    for (const k of memKeys) membersSet.add(k);
                }
                const friends = await __engineCtx.resolveAcceptedFriendIds(ds, actorId);
                for (const f of friends) membersSet.add(f);
                recipientIds = Array.from(membersSet);
            }
            title = body.title || `Siaran Langsung di ${hubName}`;
            summary = body.summary || `${actor.actorName} mulai berbagi layar di #${body.channelName || 'Voice'}`;
        } else if (activityType === 'friend_online' || activityType === 'friend_profile_update' || activityType === 'friend_anniversary') {
            if (activityType === 'friend_online' && activityPrivacy.shareWhenOnline === false) {
                return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'shareWhenOnline_disabled' });
            }
            if (recipientIds.length === 0) {
                recipientIds = await __engineCtx.resolveAcceptedFriendIds(ds, actorId);
            }
            if (activityType === 'friend_online') {
                title = body.title || `${actor.actorName} Online`;
                summary = body.summary || `Teman Anda ${actor.actorName} baru saja online.`;
            } else if (activityType === 'friend_profile_update') {
                title = body.title || `Pembaruan Profil ${actor.actorName}`;
                summary = body.summary || `${actor.actorName} baru saja memperbarui profilnya.`;
            } else {
                title = body.title || `Hari Jadi Pertemanan`;
                summary = body.summary || `Anda dan ${actor.actorName} merayakan hari jadi pertemanan!`;
            }
        } else {
            return reply.status(400).send({ error: 'INVALID_ACTIVITY_TYPE' });
        }

        const dispatched = await emitFriendActivityNotifications({
            ds,
            dbReady: __engineCtx.dbReady,
            app,
            actorId,
            actorName: actor.actorName,
            actorAvatar: actor.actorAvatar,
            activityType,
            title,
            summary,
            colonyId,
            hubName,
            channelId: body.channelId || null,
            channelName: body.channelName || null,
            recipientIds,
            bypassCooldown: Boolean(body.bypassCooldown),
        });
        return reply.send({ success: true, dispatchedCount: dispatched.length, items: dispatched });
    };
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
    Object.assign(__engineCtx, { ignoreMessageRequestHandler, spamMessageRequestHandler, getNotificationsHandler, markNotificationReadHandler, markAllNotificationsReadHandler, createNotificationHandler, emitNotificationActivityHandler, getCalendarEventsHandler, createCalendarEventHandler });
}

module.exports = { registerChunk039 };
