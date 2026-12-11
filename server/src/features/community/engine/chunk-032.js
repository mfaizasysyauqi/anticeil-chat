"use strict";
const { resolveActorIdentity, queryColonyAuditLogs } = require(".././notifications-audit.service");
const { listActiveHubTimeouts, setMemberTimeoutInHub, assertColonyModerationPermission, deleteUserMessagesInHub } = require(".././moderation.service");
const { persistCoreStoreKv, buildRealOfflineStatsAndInsights } = require(".././kv-parity.service");

function registerChunk032(app, __engineCtx) {
const getBansHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_bans WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                if (rows) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        userId: r.user_id,
                        userName: r.user_name || 'Pengguna',
                        userEmail: r.user_email || '',
                        reason: r.reason || '',
                        bannedByName: r.banned_by_name || 'Admin',
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        return __engineCtx.memoryBans[hubId] || [];
    };
const createBanHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const { userId, userName, userEmail, reason = 'Melanggar aturan komunitas', deleteMessageDays = 0 } = req.body || {};
        if (!userId) return reply.status(400).send({ message: 'User ID is required' });
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        const banActor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
        const targetDisplay = userName || await __engineCtx.resolveMemberDisplayName(ds, userId);
        const id = `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const cleanDeleteDays = Math.max(0, Math.min(7, Number(deleteMessageDays || 0)));
        const newBan = {
            id,
            hubId,
            userId,
            userName: targetDisplay,
            userEmail: userEmail || '',
            reason,
            bannedByName: banActor.actorName,
            deleteMessageDays: cleanDeleteDays,
            createdAt: new Date().toISOString()
        };

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_bans (id, hub_id, user_id, user_name, user_email, reason, banned_by_name, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (hub_id, user_id) DO UPDATE SET reason = $6',
                    [id, hubId, userId, newBan.userName, newBan.userEmail, reason, newBan.bannedByName, newBan.createdAt]
                );
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [hubId, userId]);
            } catch (e) {}
        }
        if (!__engineCtx.memoryBans[hubId]) __engineCtx.memoryBans[hubId] = [];
        __engineCtx.memoryBans[hubId] = [newBan, ...__engineCtx.memoryBans[hubId].filter(b => b.userId !== userId)];
        if (__engineCtx.memoryHubMembers[hubId]) {
            delete __engineCtx.memoryHubMembers[hubId][userId];
            await persistCoreStoreKv('members', __engineCtx.memoryHubMembers);
        }
        await persistCoreStoreKv('bans', __engineCtx.memoryBans);

        const deletedMessagesCount = cleanDeleteDays > 0
            ? await deleteUserMessagesInHub(modCtx, { hubId, userId, deleteMessageDays: cleanDeleteDays })
            : 0;

        await __engineCtx.auditAction(req, ds, hubId, 'MEMBER_BAN', newBan.userName, {
            _targetId: userId,
            reason,
            deleteMessageDays: cleanDeleteDays,
            deletedMessagesCount,
        });
        if (app.io) app.io.emit('COMMUNITY_USER_BANNED', { hubId, userId });
        return reply.status(201).send({ ...newBan, deletedMessagesCount });
    };
const deleteBanHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_bans WHERE hub_id = $1 AND (user_id = $2 OR id = $2)', [hubId, userId]);
            } catch (e) {}
        }
        if (__engineCtx.memoryBans[hubId]) {
            __engineCtx.memoryBans[hubId] = __engineCtx.memoryBans[hubId].filter(b => b.userId !== userId && b.id !== userId);
            await persistCoreStoreKv('bans', __engineCtx.memoryBans);
        }
        await __engineCtx.auditAction(req, ds, hubId, 'MEMBER_UNBAN', await __engineCtx.resolveMemberDisplayName(ds, userId), { _targetId: userId });
        if (app.io) app.io.emit('COMMUNITY_USER_UNBANNED', { hubId, userId });
        return { success: true, userId };
    };
const getTimeoutsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'timeout_members');
        if (!perm) return;
        return listActiveHubTimeouts(__engineCtx.buildModerationCtx(ds), hubId);
    };
const timeoutMemberHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const { durationSeconds = 300, reason = '' } = req.body || {};
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'timeout_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const actor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
        const targetName = await __engineCtx.resolveMemberDisplayName(ds, userId);
        const timeout = await setMemberTimeoutInHub(modCtx, {
            hubId,
            userId,
            durationSeconds: durationSeconds === null ? 0 : Number(durationSeconds),
            reason: String(reason || ''),
            moderatorId: perm.callerId,
            moderatorName: actor.actorName,
            targetName,
        });
        return { success: true, hubId, userId, timeout };
    };
const removeTimeoutHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId, userId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'timeout_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const actor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
        const targetName = await __engineCtx.resolveMemberDisplayName(ds, userId);
        await setMemberTimeoutInHub(modCtx, {
            hubId,
            userId,
            durationSeconds: 0,
            moderatorId: perm.callerId,
            moderatorName: actor.actorName,
            targetName,
        });
        return { success: true, hubId, userId, timeout: null };
    };
const getAuditLogHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        const modCtx = __engineCtx.buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'view_audit_log');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const { userId, action, q, limit = 50, offset = 0, paginated } = req.query || {};
        const { items, total } = await queryColonyAuditLogs({
            ds,
            dbReady: __engineCtx.dbReady,
            memoryAuditLog: __engineCtx.memoryAuditLog,
            memoryHubs: __engineCtx.memoryHubs,
            hubId,
            userId: userId ? String(userId) : undefined,
            action: action ? String(action) : undefined,
            q: q ? String(q) : undefined,
            limit: Number(limit) || 50,
            offset: Number(offset) || 0,
        });
        if (reply && typeof reply.header === 'function') {
            reply.header('X-Total-Count', String(total));
        }
        if (String(paginated) === 'true') {
            return { items, total, hasMore: Number(offset || 0) + items.length < total };
        }
        return items;
    };
const getStatsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { hubId } = req.params;
        if (hubId && hubId !== 'anticeil') {
            const perm = await __engineCtx.requireHubPerm(req, reply, hubId, 'view_audit_log');
            if (!perm) return;
        }
        let totalMessages = 0;
        let totalChannels = 0;
        let totalMembers = 0;
        let totalBots = 0;
        let botMessages = 0;
        const channelActivity = [];

        if (ds && __engineCtx.dbReady) {
            try {
                const chRows = await ds.query('SELECT id, name FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)', [hubId]);
                totalChannels = chRows ? chRows.length : 0;
                const mRows = await ds.query('SELECT COUNT(DISTINCT user_id)::int AS cnt FROM anticeil_community_members WHERE hub_id = $1', [hubId]);
                totalMembers = Number(mRows?.[0]?.cnt || 0);
                const appRows = await ds.query('SELECT COUNT(*)::int AS cnt FROM anticeil_colony_apps WHERE hub_id = $1 AND enabled = true', [hubId]).catch(() => [{ cnt: 0 }]);
                totalBots = Number(appRows?.[0]?.cnt || 0);
                if (chRows && chRows.length > 0) {
                    const chIds = chRows.map(c => c.id);
                    const msgCounts = await ds.query('SELECT channel_id, sender_role, count(*)::int as count FROM anticeil_community_messages WHERE channel_id = ANY($1) GROUP BY channel_id, sender_role', [chIds]);
                    const map = {};
                    for (const m of (msgCounts || [])) {
                        const cnt = Number(m.count || 0);
                        totalMessages += cnt;
                        if (m.sender_role === 'bot') botMessages += cnt;
                        map[m.channel_id] = (map[m.channel_id] || 0) + cnt;
                    }
                    for (const ch of chRows) {
                        channelActivity.push({
                            channelId: ch.id,
                            channelName: ch.name,
                            messageCount: map[ch.id] || 0
                        });
                    }
                }
                channelActivity.sort((a, b) => b.messageCount - a.messageCount);
                return {
                    totalMessages,
                    totalChannels,
                    totalMembers,
                    totalBots,
                    botMessages,
                    channelActivity
                };
            } catch (e) {}
        }

        const offline = buildRealOfflineStatsAndInsights({
            hubId,
            days: 14,
            memoryChannels: __engineCtx.memoryChannels,
            memoryMessages: __engineCtx.memoryMessages,
            memoryHubMembers: __engineCtx.memoryHubMembers,
            memoryHubs: __engineCtx.memoryHubs,
        });
        return {
            ...offline.stats,
            channelActivity: offline.insights.channelBreakdown.map(c => ({
                channelId: c.channelId,
                channelName: c.channelName,
                messageCount: c.messageCount,
            })),
        };
    };
    Object.assign(__engineCtx, { getBansHandler, createBanHandler, deleteBanHandler, getTimeoutsHandler, timeoutMemberHandler, removeTimeoutHandler, getAuditLogHandler, getStatsHandler });
}

module.exports = { registerChunk032 };
