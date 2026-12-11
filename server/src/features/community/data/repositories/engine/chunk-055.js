"use strict";


function registerChunk055(app, __engineCtx) {
const getDisplayNameStylesHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const styles = {};
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query(`
                    SELECT DISTINCT ON (COALESCE(u.id, p.user_id))
                        COALESCE(u.id, p.user_id) AS user_id,
                        p.widgets->>'displayNameStyle' AS style
                    FROM anticeil_user_profiles p
                    LEFT JOIN "user" u ON (u.id = p.user_id OR u."identityId" = p.user_id)
                    WHERE p.widgets ? 'displayNameStyle'
                      AND COALESCE(p.widgets->>'displayNameStyle', 'default') <> 'default'
                    ORDER BY COALESCE(u.id, p.user_id)
                `);
                for (const r of rows || []) {
                    if (r.user_id && r.style) styles[r.user_id] = r.style;
                }
            } catch (e) {
                console.error('Error loading display name styles:', e);
            }
        }
        return reply.send({ styles });
    };
for (const prefix of ['/v1', '/api/v1']) {
        app.get(`${prefix}/users/display-name-styles`, getDisplayNameStylesHandler);
        app.get(`${prefix}/users/me/settings`, __engineCtx.getUserSettingsHandler);
        app.put(`${prefix}/users/me/settings`, __engineCtx.updateUserSettingsHandler);
        app.patch(`${prefix}/users/me/settings`, __engineCtx.updateUserSettingsHandler);
        app.get(`${prefix}/users/@me/settings`, __engineCtx.getUserSettingsHandler);
        app.put(`${prefix}/users/@me/settings`, __engineCtx.updateUserSettingsHandler);
        app.patch(`${prefix}/users/@me/settings`, __engineCtx.updateUserSettingsHandler);
        app.get(`${prefix}/users/:userId/settings`, __engineCtx.getUserSettingsHandler);
        app.get(`${prefix}/users/me/data-export`, __engineCtx.getUserDataExportHandler);
        app.get(`${prefix}/users/@me/data-export`, __engineCtx.getUserDataExportHandler);
        app.get(`${prefix}/users/me/presence`, __engineCtx.getUserPresenceHandler);
        app.put(`${prefix}/users/me/presence`, __engineCtx.updateUserPresenceHandler);
        app.post(`${prefix}/users/me/presence`, __engineCtx.updateUserPresenceHandler);
        app.get(`${prefix}/users/@me/presence`, __engineCtx.getUserPresenceHandler);
        app.put(`${prefix}/users/@me/presence`, __engineCtx.updateUserPresenceHandler);
        app.get(`${prefix}/users/:userId/presence`, __engineCtx.getUserPresenceHandler);
    }
app.get('/v1/colonies/:hubId/roles', __engineCtx.getRolesHandler);
app.post('/v1/colonies/:hubId/roles', __engineCtx.createRoleHandler);
app.put('/v1/colonies/:hubId/roles/:roleId', __engineCtx.updateRoleHandler);
app.delete('/v1/colonies/:hubId/roles/:roleId', __engineCtx.deleteRoleHandler);
app.put('/v1/colonies/:hubId/members/:userId/role', __engineCtx.updateMemberRoleHandler);
app.get('/v1/colonies/:id/boosts/status', __engineCtx.getHubBoostStatusHandler);
app.get('/v1/colonies/:hubId/emojis', __engineCtx.getHubEmojisHandler);
app.post('/v1/colonies/:hubId/emojis', __engineCtx.createHubEmojiHandler);
app.put('/v1/colonies/:hubId/emojis/:emojiId', __engineCtx.updateHubEmojiHandler);
app.delete('/v1/colonies/:hubId/emojis/:emojiId', __engineCtx.deleteHubEmojiHandler);
app.get('/v1/colonies/:hubId/stickers', __engineCtx.getHubStickersHandler);
app.post('/v1/colonies/:hubId/stickers', __engineCtx.createHubStickerHandler);
app.put('/v1/colonies/:hubId/stickers/:stickerId', __engineCtx.updateHubStickerHandler);
app.delete('/v1/colonies/:hubId/stickers/:stickerId', __engineCtx.deleteHubStickerHandler);
app.get('/v1/colonies/:hubId/sounds', __engineCtx.getHubSoundsHandler);
app.post('/v1/colonies/:hubId/sounds', __engineCtx.createHubSoundHandler);
app.put('/v1/colonies/:hubId/sounds/:soundId', __engineCtx.updateHubSoundHandler);
app.delete('/v1/colonies/:hubId/sounds/:soundId', __engineCtx.deleteHubSoundHandler);
app.post('/v1/colonies/:hubId/sounds/:soundId/play', __engineCtx.playHubSoundHandler);
app.post('/v1/colonies/:hubId/soundboard/play', __engineCtx.playHubSoundHandler);
app.delete('/v1/colonies/:hubId/members/:userId', __engineCtx.kickMemberHandler);
app.get('/v1/colonies/:hubId/bans', __engineCtx.getBansHandler);
app.post('/v1/colonies/:hubId/bans', __engineCtx.createBanHandler);
app.delete('/v1/colonies/:hubId/bans/:userId', __engineCtx.deleteBanHandler);
app.get('/v1/colonies/:hubId/timeouts', __engineCtx.getTimeoutsHandler);
app.post('/v1/colonies/:hubId/members/:userId/timeout', __engineCtx.timeoutMemberHandler);
app.delete('/v1/colonies/:hubId/members/:userId/timeout', __engineCtx.removeTimeoutHandler);
app.get('/v1/colonies/:hubId/audit-logs', __engineCtx.getAuditLogHandler);
app.get('/v1/colonies/:hubId/audit-log', __engineCtx.getAuditLogHandler);
app.get('/v1/colonies/:hubId/notifications', __engineCtx.getColonyNotificationsHandler);
app.put('/v1/colonies/:hubId/notifications', __engineCtx.updateColonyNotificationsHandler);
app.get('/v1/hubs/:hubId/notifications', __engineCtx.getColonyNotificationsHandler);
app.put('/v1/hubs/:hubId/notifications', __engineCtx.updateColonyNotificationsHandler);
app.get('/v1/notifications', __engineCtx.getNotificationsHandler);
app.put('/v1/notifications/:id/read', __engineCtx.markNotificationReadHandler);
app.put('/v1/notifications/read-all', __engineCtx.markAllNotificationsReadHandler);
app.post('/v1/notifications', __engineCtx.createNotificationHandler);
app.post('/v1/notifications/activity', __engineCtx.emitNotificationActivityHandler);
app.get('/v1/channels/:channelId/permissions', __engineCtx.getChannelPermissionsHandler);
app.put('/v1/channels/:channelId/permissions/:targetId', __engineCtx.updateChannelPermissionHandler);
app.delete('/v1/channels/:channelId/permissions/:targetId', __engineCtx.deleteChannelPermissionHandler);
app.get('/v1/colonies/:hubId/onboarding', __engineCtx.getHubOnboardingHandler);
app.put('/v1/colonies/:hubId/onboarding', __engineCtx.updateHubOnboardingHandler);
app.post('/v1/colonies/:hubId/onboarding/complete', __engineCtx.completeHubOnboardingHandler);
app.get('/v1/hubs/:hubId/onboarding', __engineCtx.getHubOnboardingHandler);
app.put('/v1/hubs/:hubId/onboarding', __engineCtx.updateHubOnboardingHandler);
app.post('/v1/hubs/:hubId/onboarding/complete', __engineCtx.completeHubOnboardingHandler);
app.get('/v1/channels/:channelId/pins', __engineCtx.getPinsHandler);
app.post('/v1/channels/:channelId/pins', __engineCtx.togglePinHandler);
app.post('/v1/channels/:channelId/pins/:messageId', __engineCtx.togglePinHandler);
app.delete('/v1/channels/:channelId/pins/:messageId', __engineCtx.togglePinHandler);
app.post('/v1/messages/:id/pin', __engineCtx.togglePinHandler);
app.get('/v1/colonies/discover', __engineCtx.getDiscoverColoniesHandler);
app.get('/v1/hubs/discover', __engineCtx.getDiscoverColoniesHandler);
app.get('/v1/invites/:code', __engineCtx.resolveInviteHandler);
app.get('/v1/colonies/invites/:code', __engineCtx.resolveInviteHandler);
app.post('/v1/colonies/:hubId/invites/primary/regenerate', __engineCtx.regeneratePrimaryInviteHandler);
app.post('/v1/colonies/join', __engineCtx.joinColonyHandler);
app.post('/v1/colonies/reset-all', __engineCtx.resetAllColoniesHandler);
app.get('/v1/colonies/:hubId/members', __engineCtx.getColonyMembersHandler);
app.post('/v1/colonies/:hubId/template', __engineCtx.createOrSyncTemplateHandler);
app.delete('/v1/colonies/:hubId/template', __engineCtx.deleteTemplateHandler);
app.post('/v1/hubs/:hubId/template', __engineCtx.createOrSyncTemplateHandler);
app.delete('/v1/hubs/:hubId/template', __engineCtx.deleteTemplateHandler);
app.get('/v1/colonies/:hubId/insights', __engineCtx.getInsightsHandler);
app.get('/v1/hubs/:hubId/insights', __engineCtx.getInsightsHandler);
app.get('/v1/colonies/:hubId/stats', __engineCtx.getStatsHandler);
app.get('/v1/hubs/:hubId/stats', __engineCtx.getStatsHandler);
app.get('/v1/colonies/:hubId/safety', __engineCtx.getHubSafetyHandler);
app.put('/v1/colonies/:hubId/safety', __engineCtx.updateHubSafetyHandler);
app.get('/v1/hubs/:hubId/safety', __engineCtx.getHubSafetyHandler);
app.put('/v1/hubs/:hubId/safety', __engineCtx.updateHubSafetyHandler);
app.get('/v1/colonies/:hubId/tag', __engineCtx.getHubTagHandler);
app.put('/v1/colonies/:hubId/tag', __engineCtx.updateHubTagHandler);
app.get('/v1/hubs/:hubId/tag', __engineCtx.getHubTagHandler);
app.put('/v1/hubs/:hubId/tag', __engineCtx.updateHubTagHandler);
app.get('/v1/colonies/:hubId/access', __engineCtx.getHubAccessHandler);
app.put('/v1/colonies/:hubId/access', __engineCtx.updateHubAccessHandler);
app.get('/v1/hubs/:hubId/access', __engineCtx.getHubAccessHandler);
app.put('/v1/hubs/:hubId/access', __engineCtx.updateHubAccessHandler);
app.get('/v1/colonies/:hubId/applications', __engineCtx.getHubApplicationsHandler);
app.post('/v1/colonies/:hubId/applications', __engineCtx.createHubApplicationHandler);
app.post('/v1/colonies/:hubId/applications/:appId/approve', __engineCtx.approveHubApplicationHandler);
app.post('/v1/colonies/:hubId/applications/:appId/reject', __engineCtx.rejectHubApplicationHandler);
app.get('/v1/hubs/:hubId/applications', __engineCtx.getHubApplicationsHandler);
app.post('/v1/hubs/:hubId/applications', __engineCtx.createHubApplicationHandler);
app.post('/v1/hubs/:hubId/applications/:appId/approve', __engineCtx.approveHubApplicationHandler);
app.post('/v1/hubs/:hubId/applications/:appId/reject', __engineCtx.rejectHubApplicationHandler);
const schedInterval = setInterval(async () => {
        try {
            const ds = await __engineCtx.getDb();
            if (!ds || !__engineCtx.dbReady) return;
            const nowIso = new Date().toISOString();
            const dueEvents = await ds.query(
                "SELECT * FROM anticeil_calendar_events WHERE status = 'scheduled' AND start_time <= $1 ORDER BY start_time ASC LIMIT 10",
                [nowIso]
            );
            if (!dueEvents || dueEvents.length === 0) return;

            for (const ev of dueEvents) {
                const channelId = ev.channel_id;
                if (!channelId) {
                    await ds.query("UPDATE anticeil_calendar_events SET status = 'cancelled' WHERE id = $1", [ev.id]);
                    continue;
                }
                const msgId = `msg-sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                const senderId = ev.user_id || 'system-scheduler';
                const senderName = 'Jadwal Pesan (Scheduler)';
                const senderEmail = 'scheduler@anticeil.com';
                const content = ev.description || ev.title;
                const now = new Date().toISOString();

                await ds.query(
                    `INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                    [msgId, channelId, senderId, senderName, senderEmail, null, 'bot', content, '[]', '{}', now, now]
                );

                await ds.query("UPDATE anticeil_calendar_events SET status = 'sent' WHERE id = $1", [ev.id]);

                const schedMsg = {
                    id: msgId,
                    channelId,
                    senderId,
                    senderName,
                    senderEmail,
                    senderAvatar: null,
                    senderRole: 'bot',
                    content,
                    createdAt: now,
                    attachments: [],
                    reactions: {},
                    replyTo: null,
                    isPinned: false,
                    pinnedAt: null,
                    pinnedBy: null
                };
                if (!__engineCtx.memoryMessages[channelId]) __engineCtx.memoryMessages[channelId] = [];
                __engineCtx.memoryMessages[channelId].push(schedMsg);

                if (app.io) {
                    app.io.emit('COMMUNITY_CHAT_MESSAGE', schedMsg);
                }
            }
        } catch (schedErr) {}
    }, 15000);
function getIOServer() {
        if (app && app.io) return app.io;
        return null;
    }
    Object.assign(__engineCtx, { schedInterval, getIOServer });
}

module.exports = { registerChunk055 };
