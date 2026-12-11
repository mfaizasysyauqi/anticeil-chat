"use strict";
const { enrichMessagesWithRetention } = require("../../../../media/data/repositories/retention.service");
const { loadUserPermissions } = require("../../../../users/data/repositories/permissions.service");
const { persistCoreStoreKv } = require("../kv-parity.service");

function registerChunk011(app, __engineCtx) {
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
const getMessagesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const access = await __engineCtx.requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const reqUserId = access.userId;
        const ds = await __engineCtx.getDb();
        const ua = String(req.headers?.['user-agent'] || '');
        const isIosClient = /iPhone|iPad|iPod/i.test(ua) || String(req.headers?.['x-anticeil-platform'] || '').toLowerCase() === 'ios';
        if (isIosClient && reqUserId && reqUserId !== 'default-user' && !String(channelId).startsWith('dm-') && !String(channelId).startsWith('gdm-')) {
            let targetHubId = null;
            let isAgeRestrictedHub = false;
            const memCh = __engineCtx.memoryChannels.find(c => c.id === channelId);
            targetHubId = memCh?.hubId || memCh?.colonyId || null;
            if (!targetHubId && ds && __engineCtx.dbReady) {
                try {
                    const chRows = await ds.query('SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1', [channelId]);
                    if (chRows?.[0]?.hub_id) targetHubId = chRows[0].hub_id;
                } catch {}
            }
            if (targetHubId && targetHubId !== 'anticeil') {
                const memHub = __engineCtx.memoryHubs.find(h => h.id === targetHubId);
                if (memHub?.accessSettings?.ageRestricted || memHub?.ageRestricted) {
                    isAgeRestrictedHub = true;
                } else if (ds && __engineCtx.dbReady) {
                    try {
                        const hubRows = await ds.query('SELECT access_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                        if (hubRows?.[0]?.access_settings) {
                            const acc = typeof hubRows[0].access_settings === 'string' ? JSON.parse(hubRows[0].access_settings) : hubRows[0].access_settings;
                            if (acc?.ageRestricted) isAgeRestrictedHub = true;
                        }
                    } catch {}
                }
            }
            if (isAgeRestrictedHub) {
                const viewerPerms = await loadUserPermissions(buildPolicyCtx(ds), reqUserId);
                if (!viewerPerms.allowAgeRestrictedIos) {
                    return reply.status(403).send({
                        error: 'AGE_RESTRICTED_IOS_BLOCKED',
                        message: 'Akses ke colony terbatas usia (18+) di perangkat iOS dinonaktifkan di pengaturan Izin Pesan Anda.',
                    });
                }
            }
        }
        const before = String(req.query?.before || '').trim();
        const limitRaw = Number(req.query?.limit);
        const limit = Number.isFinite(limitRaw) ? Math.min(200, Math.max(20, Math.floor(limitRaw))) : 200;
        if (ds && __engineCtx.dbReady) {
            try {
                let clearedAfter = null;
                if (String(channelId).startsWith('dm-') && reqUserId && reqUserId !== 'default-user') {
                    const clr = await ds.query(
                        'SELECT MAX(cleared_at) AS cleared_at FROM anticeil_dm_clears WHERE channel_id = $1 AND user_id = $2',
                        [channelId, reqUserId]
                    );
                    if (clr && clr[0] && clr[0].cleared_at) {
                        clearedAfter = clr[0].cleared_at;
                    }
                }
                const hasUser = Boolean(reqUserId && reqUserId !== 'default-user');
                const whereParts = ['m.channel_id = $1'];
                const params = [channelId];
                if (clearedAfter) {
                    params.push(clearedAfter);
                    whereParts.push(`m.created_at > $${params.length}`);
                }
                if (before) {
                    params.push(before);
                    whereParts.push(`m.created_at < $${params.length}`);
                }
                if (hasUser) {
                    params.push(reqUserId);
                    whereParts.push(`NOT EXISTS (SELECT 1 FROM anticeil_message_hides mh WHERE mh.message_id = m.id AND mh.user_id = $${params.length})`);
                }
                params.push(limit);
                const rows = await ds.query(
                    `SELECT * FROM (
                        SELECT m.* FROM anticeil_community_messages m
                        WHERE ${whereParts.join(' AND ')}
                        ORDER BY m.created_at DESC
                        LIMIT $${params.length}
                     ) sub ORDER BY sub.created_at ASC`,
                    params
                );
                const mapped = (rows || []).map(r => ({
                    id: r.id,
                    channelId: r.channel_id,
                    senderId: r.sender_id,
                    senderName: r.sender_name,
                    senderEmail: r.sender_email,
                    senderAvatar: r.sender_avatar || null,
                    senderRole: r.sender_role || 'member',
                    content: r.content,
                    createdAt: (r.created_at instanceof Date) ? r.created_at.toISOString() : String(r.created_at),
                    attachments: typeof r.attachments === 'string' ? JSON.parse(r.attachments || '[]') : (r.attachments || []),
                    reactions: typeof r.reactions === 'string' ? JSON.parse(r.reactions || '{}') : (r.reactions || {}),
                    superReactions: typeof r.super_reactions === 'string' ? JSON.parse(r.super_reactions || '{}') : (r.super_reactions || {}),
                    isPinned: Boolean(r.is_pinned),
                    pinnedAt: r.pinned_at ? ((r.pinned_at instanceof Date) ? r.pinned_at.toISOString() : String(r.pinned_at)) : null,
                    pinnedBy: r.pinned_by || null,
                    replyTo: typeof r.reply_to === 'string' ? JSON.parse(r.reply_to || 'null') : (r.reply_to || null),
                    crosspostSource: typeof r.crosspost_source === 'string' ? JSON.parse(r.crosspost_source || 'null') : (r.crosspost_source || null)
                }));
                return enrichMessagesWithRetention(mapped);
            } catch (e) {}
        }
        let mem = __engineCtx.memoryMessages[channelId] || [];
        if (before) {
            const cutoff = new Date(before).getTime();
            if (Number.isFinite(cutoff)) mem = mem.filter(m => new Date(m.createdAt).getTime() < cutoff);
        }
        return mem.slice(-limit);
    };
const messageRateLimitMap = {};
const messageLastContentMap = {};
    Object.assign(__engineCtx, { deleteChannelHandler, buildPolicyCtx, buildModerationCtx, getMessagesHandler, messageRateLimitMap });
}

module.exports = { registerChunk011 };
