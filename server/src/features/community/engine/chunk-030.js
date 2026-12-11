"use strict";
const crypto = require("crypto");
const { env } = require("../../../config/env");
const { getActiveMemberTimeout, verifyChannelAccess } = require(".././moderation.service");

function registerChunk030(app, __engineCtx) {
for (const prefix of __engineCtx.routePrefixes) {
        // Zero-Quota YouTube Search & Trending
        app.get(`${prefix}/youtube/search`, __engineCtx.getYouTubeSearchHandler);

        // Channels
        app.get(`${prefix}/channels`, __engineCtx.getChannelsHandler);
        app.post(`${prefix}/channels`, __engineCtx.createChannelHandler);
        app.put(`${prefix}/channels/:id`, __engineCtx.updateChannelHandler);
        app.delete(`${prefix}/channels/:id`, __engineCtx.deleteChannelHandler);
        app.post(`${prefix}/channels/:channelId/livekit-token`, async (req, reply) => {
            const callerId = __engineCtx.getReqUserId(req);
            if (!callerId || callerId === 'default-user') {
                return reply.status(401).send({ ok: false, message: 'Authentication required' });
            }
            const url = (process.env.LIVEKIT_URL || '').trim();
            const apiKey = (process.env.LIVEKIT_API_KEY || '').trim();
            const apiSecret = (process.env.LIVEKIT_API_SECRET || '').trim();
            if (!url || !apiKey || !apiSecret) {
                return reply.send({ configured: false, url: '', token: '', roomName: '' });
            }
            const jwtLib = require('jsonwebtoken');
            const { channelId } = req.params || {};
            const body = req.body || {};
            const dsLk = await __engineCtx.getDb();
            const modCtxLk = __engineCtx.buildModerationCtx(dsLk);
            const access = await verifyChannelAccess(modCtxLk, callerId, channelId, { allowPublicAnticeil: false });
            if (!access.ok) {
                return reply.status(access.status || 403).send({
                    ok: false,
                    error: access.error || 'CHANNEL_ACCESS_DENIED',
                    message: access.message || 'Anda tidak memiliki akses ke saluran suara ini.',
                });
            }
            const identity = callerId;
            const userName = String(body.userName || 'Anticeil Member').slice(0, 64);
            const isStageAudience = body.channelType === 'stage' && body.isSpeaker === false;
            const activeVoiceTimeout = access.hubId
                ? await getActiveMemberTimeout(modCtxLk, access.hubId, identity)
                : null;
            const roomName = `colony_${channelId}`;
            const now = Math.floor(Date.now() / 1000);
            const token = jwtLib.sign(
                {
                    iss: apiKey,
                    sub: identity,
                    nbf: now - 5,
                    exp: now + 6 * 3600,
                    name: userName,
                    metadata: JSON.stringify({ userId: identity, userName, userAvatar: body.userAvatar }),
                    video: {
                        roomJoin: true,
                        room: roomName,
                        canPublish: !isStageAudience && !activeVoiceTimeout,
                        canSubscribe: true,
                        canPublishData: !activeVoiceTimeout,
                    },
                },
                apiSecret,
                { algorithm: 'HS256' }
            );
            return reply.send({ configured: true, url, token, roomName, timedOutUntil: activeVoiceTimeout?.until || null });
        });
        app.get(`${prefix}/channels/:channelId/permissions`, __engineCtx.getChannelPermissionsHandler);
        app.put(`${prefix}/channels/:channelId/permissions/:targetId`, __engineCtx.updateChannelPermissionHandler);
        app.delete(`${prefix}/channels/:channelId/permissions/:targetId`, __engineCtx.deleteChannelPermissionHandler);

        // Threads (For Forum Channels)
        app.get(`${prefix}/channels/:channelId/threads`, __engineCtx.getThreadsHandler);
        app.post(`${prefix}/channels/:channelId/threads`, __engineCtx.createThreadHandler);
        app.get(`${prefix}/threads/:threadId/messages`, __engineCtx.getThreadMessagesHandler);
        app.post(`${prefix}/threads/:threadId/messages`, __engineCtx.sendThreadMessageHandler);

        // Messages
        app.get(`${prefix}/channels/:channelId/messages`, __engineCtx.getMessagesHandler);
        app.post(`${prefix}/channels/:channelId/messages`, __engineCtx.createMessageHandler);
        app.delete(`${prefix}/channels/:channelId/messages`, __engineCtx.clearDmHistoryHandler);
        app.post(`${prefix}/channels/:channelId/read`, __engineCtx.markChannelReadHandler);
        app.get(`${prefix}/unread-counts`, __engineCtx.getUnreadCountsHandler);
        app.delete(`${prefix}/messages/:id`, __engineCtx.deleteMessageHandler);
        app.post(`${prefix}/messages/:id/reactions`, __engineCtx.toggleReactionHandler);

        // Channel & Colony Notifications & Pins
        app.get(`${prefix}/channels/:channelId/notifications`, __engineCtx.getChannelNotificationsHandler);
        app.put(`${prefix}/channels/:channelId/notifications`, __engineCtx.updateChannelNotificationsHandler);
        app.get(`${prefix}/colonies/:hubId/notifications`, __engineCtx.getColonyNotificationsHandler);
        app.put(`${prefix}/colonies/:hubId/notifications`, __engineCtx.updateColonyNotificationsHandler);
        app.get(`${prefix}/hubs/:hubId/notifications`, __engineCtx.getColonyNotificationsHandler);
        app.put(`${prefix}/hubs/:hubId/notifications`, __engineCtx.updateColonyNotificationsHandler);
        app.get(`${prefix}/channels/:channelId/pins`, __engineCtx.getPinsHandler);
        app.post(`${prefix}/channels/:channelId/pins`, __engineCtx.togglePinHandler);
        app.delete(`${prefix}/channels/:channelId/pins/:messageId`, __engineCtx.togglePinHandler);
        app.post(`${prefix}/messages/:id/pin`, __engineCtx.togglePinHandler);
        app.post(`${prefix}/messages/:id/claim-gift`, __engineCtx.claimGiftHandler);

        // Members & User Search
        app.get(`${prefix}/members`, __engineCtx.getMembersHandler);
        app.get(`${prefix}/users/search`, __engineCtx.searchUsersHandler);

        // Hub Stickers, Emojis, & Sounds
        app.get(`${prefix}/hubs/:hubId/stickers`, __engineCtx.getHubStickersHandler);
        app.post(`${prefix}/hubs/:hubId/stickers`, __engineCtx.createHubStickerHandler);
        app.put(`${prefix}/hubs/:hubId/stickers/:stickerId`, __engineCtx.updateHubStickerHandler);
        app.delete(`${prefix}/hubs/:hubId/stickers/:stickerId`, __engineCtx.deleteHubStickerHandler);
        app.get(`${prefix}/emojis/usable`, __engineCtx.getUsableEmojisHandler);
        app.get(`${prefix}/colonies/emojis/usable`, __engineCtx.getUsableEmojisHandler);
        app.get(`${prefix}/users/me/emojis`, __engineCtx.getUsableEmojisHandler);
        app.get(`${prefix}/hubs/:hubId/emojis`, __engineCtx.getHubEmojisHandler);
        app.post(`${prefix}/hubs/:hubId/emojis`, __engineCtx.createHubEmojiHandler);
        app.put(`${prefix}/hubs/:hubId/emojis/:emojiId`, __engineCtx.updateHubEmojiHandler);
        app.delete(`${prefix}/hubs/:hubId/emojis/:emojiId`, __engineCtx.deleteHubEmojiHandler);
        app.get(`${prefix}/hubs/:hubId/sounds`, __engineCtx.getHubSoundsHandler);
        app.post(`${prefix}/hubs/:hubId/sounds`, __engineCtx.createHubSoundHandler);
        app.put(`${prefix}/hubs/:hubId/sounds/:soundId`, __engineCtx.updateHubSoundHandler);
        app.delete(`${prefix}/hubs/:hubId/sounds/:soundId`, __engineCtx.deleteHubSoundHandler);
        app.post(`${prefix}/hubs/:hubId/sounds/:soundId/play`, __engineCtx.playHubSoundHandler);
        app.post(`${prefix}/hubs/:hubId/soundboard/play`, __engineCtx.playHubSoundHandler);

        // GIFs Live Search & Trending
        app.get(`${prefix}/gifs/search`, __engineCtx.searchGifsHandler);
        app.get(`${prefix}/gifs/trending`, __engineCtx.searchGifsHandler);

        // Hubs (Servers) & Server Features
        app.get(`${prefix}/hubs`, __engineCtx.getHubsHandler);
        app.post(`${prefix}/hubs`, __engineCtx.createHubHandler);
        app.put(`${prefix}/hubs/:id`, __engineCtx.updateHubHandler);
        app.delete(`${prefix}/hubs/:id`, __engineCtx.deleteHubHandler);
        app.post(`${prefix}/hubs/:id/leave`, __engineCtx.leaveHubHandler);
        app.post(`${prefix}/hubs/:id/boost`, __engineCtx.boostHubHandler);
        app.get(`${prefix}/hubs/:id/boosts/status`, __engineCtx.getHubBoostStatusHandler);

        // Hub Members, Roles, Invites, Bans, Audit Log, Stats
        app.put(`${prefix}/hubs/:hubId/members/:userId/role`, __engineCtx.updateMemberRoleHandler);
        app.delete(`${prefix}/hubs/:hubId/members/:userId`, __engineCtx.kickMemberHandler);
        app.get(`${prefix}/hubs/:hubId/roles`, __engineCtx.getRolesHandler);
        app.post(`${prefix}/hubs/:hubId/roles`, __engineCtx.createRoleHandler);
        app.put(`${prefix}/hubs/:hubId/roles/:roleId`, __engineCtx.updateRoleHandler);
        app.delete(`${prefix}/hubs/:hubId/roles/:roleId`, __engineCtx.deleteRoleHandler);
        app.get(`${prefix}/invites/:code`, __engineCtx.resolveInviteHandler);
        app.get(`${prefix}/hubs/:hubId/invites`, __engineCtx.getInvitesHandler);
        app.post(`${prefix}/hubs/:hubId/invites`, __engineCtx.createInviteHandler);
        app.post(`${prefix}/hubs/:hubId/invites/primary/regenerate`, __engineCtx.regeneratePrimaryInviteHandler);
        app.delete(`${prefix}/hubs/:hubId/invites/:inviteId`, __engineCtx.deleteInviteHandler);
        app.get(`${prefix}/hubs/:hubId/bans`, __engineCtx.getBansHandler);
        app.post(`${prefix}/hubs/:hubId/bans`, __engineCtx.createBanHandler);
        app.delete(`${prefix}/hubs/:hubId/bans/:userId`, __engineCtx.deleteBanHandler);
        app.get(`${prefix}/hubs/:hubId/audit-log`, __engineCtx.getAuditLogHandler);
        app.get(`${prefix}/hubs/:hubId/audit-logs`, __engineCtx.getAuditLogHandler);
        app.get(`${prefix}/hubs/:hubId/stats`, __engineCtx.getStatsHandler);
        app.get(`${prefix}/hubs/:hubId/insights`, __engineCtx.getInsightsHandler);

        // Friends & Requests
        app.get(`${prefix}/friends`, __engineCtx.getFriendsHandler);
        app.get(`${prefix}/friends/requests`, __engineCtx.getFriendRequestsHandler);
        app.post(`${prefix}/friends/request`, __engineCtx.sendFriendRequestHandler);
        app.post(`${prefix}/friends/request/:id/accept`, __engineCtx.acceptFriendRequestHandler);
        app.post(`${prefix}/friends/request/:id/ignore`, __engineCtx.ignoreFriendRequestHandler);
        app.delete(`${prefix}/friends/:friendId`, __engineCtx.deleteFriendHandler);
        app.get(`${prefix}/users/blocked`, __engineCtx.getBlockedUsersHandler);
        app.post(`${prefix}/users/block`, __engineCtx.blockUserHandler);
        app.delete(`${prefix}/users/block/:targetUserId`, __engineCtx.unblockUserHandler);

        // Server Invitations (Fullstack database pending server invites)
        app.get(`${prefix}/server-invitations`, __engineCtx.getServerInvitationsHandler);
        app.post(`${prefix}/hubs/:hubId/invite-user`, __engineCtx.inviteUserToHubHandler);
        app.post(`${prefix}/server-invitations/:id/accept`, __engineCtx.acceptServerInvitationHandler);
        app.post(`${prefix}/server-invitations/:id/reject`, __engineCtx.rejectServerInvitationHandler);

        // Message Requests
        app.get(`${prefix}/message-requests`, __engineCtx.getMessageRequestsHandler);
        app.post(`${prefix}/message-requests`, __engineCtx.createMessageRequestHandler);
        app.post(`${prefix}/message-requests/:id/accept`, __engineCtx.acceptMessageRequestHandler);
        app.post(`${prefix}/message-requests/:id/ignore`, __engineCtx.ignoreMessageRequestHandler);
        app.post(`${prefix}/message-requests/:id/spam`, __engineCtx.spamMessageRequestHandler);

        // ── 100% Unified Colony API Endpoints ─────────────────────────────────
        app.get(`${prefix}/colonies`, __engineCtx.getHubsHandler);
        app.post(`${prefix}/colonies`, __engineCtx.createHubHandler);
        app.post(`${prefix}/colonies/join`, __engineCtx.joinColonyHandler);
        app.post(`${prefix}/colonies/reset-all`, __engineCtx.resetAllColoniesHandler);
        app.get(`${prefix}/colonies/:hubId/members`, __engineCtx.getColonyMembersHandler);
        app.put(`${prefix}/colonies/:id`, __engineCtx.updateHubHandler);
        app.delete(`${prefix}/colonies/:id`, __engineCtx.deleteHubHandler);
        app.post(`${prefix}/colonies/:id/leave`, __engineCtx.leaveHubHandler);
        app.post(`${prefix}/colonies/:id/boost`, __engineCtx.boostHubHandler);
        app.post(`${prefix}/colonies/:id/engagement/test-system-message`, __engineCtx.testEngagementSystemMessageHandler);
        app.post(`${prefix}/hubs/:id/engagement/test-system-message`, __engineCtx.testEngagementSystemMessageHandler);
        app.get(`${prefix}/colonies/:id/boosts/status`, __engineCtx.getHubBoostStatusHandler);
        app.get(`${prefix}/colonies/:hubId/stickers`, __engineCtx.getHubStickersHandler);
        app.post(`${prefix}/colonies/:hubId/stickers`, __engineCtx.createHubStickerHandler);
        app.put(`${prefix}/colonies/:hubId/stickers/:stickerId`, __engineCtx.updateHubStickerHandler);
        app.delete(`${prefix}/colonies/:hubId/stickers/:stickerId`, __engineCtx.deleteHubStickerHandler);
        app.get(`${prefix}/colonies/:hubId/emojis`, __engineCtx.getHubEmojisHandler);
        app.post(`${prefix}/colonies/:hubId/emojis`, __engineCtx.createHubEmojiHandler);
        app.put(`${prefix}/colonies/:hubId/emojis/:emojiId`, __engineCtx.updateHubEmojiHandler);
        app.delete(`${prefix}/colonies/:hubId/emojis/:emojiId`, __engineCtx.deleteHubEmojiHandler);
        app.get(`${prefix}/colonies/:hubId/sounds`, __engineCtx.getHubSoundsHandler);
        app.post(`${prefix}/colonies/:hubId/sounds`, __engineCtx.createHubSoundHandler);
        app.put(`${prefix}/colonies/:hubId/sounds/:soundId`, __engineCtx.updateHubSoundHandler);
        app.delete(`${prefix}/colonies/:hubId/sounds/:soundId`, __engineCtx.deleteHubSoundHandler);
        app.post(`${prefix}/colonies/:hubId/sounds/:soundId/play`, __engineCtx.playHubSoundHandler);
        app.post(`${prefix}/colonies/:hubId/soundboard/play`, __engineCtx.playHubSoundHandler);
        app.put(`${prefix}/colonies/:hubId/members/:userId/role`, __engineCtx.updateMemberRoleHandler);
        app.delete(`${prefix}/colonies/:hubId/members/:userId`, __engineCtx.kickMemberHandler);
        app.get(`${prefix}/colonies/:hubId/timeouts`, __engineCtx.getTimeoutsHandler);
        app.post(`${prefix}/colonies/:hubId/members/:userId/timeout`, __engineCtx.timeoutMemberHandler);
        app.delete(`${prefix}/colonies/:hubId/members/:userId/timeout`, __engineCtx.removeTimeoutHandler);
        app.get(`${prefix}/colonies/:hubId/roles`, __engineCtx.getRolesHandler);
        app.post(`${prefix}/colonies/:hubId/roles`, __engineCtx.createRoleHandler);
        app.put(`${prefix}/colonies/:hubId/roles/:roleId`, __engineCtx.updateRoleHandler);
        app.delete(`${prefix}/colonies/:hubId/roles/:roleId`, __engineCtx.deleteRoleHandler);
        app.get(`${prefix}/colonies/:hubId/invites`, __engineCtx.getInvitesHandler);
        app.post(`${prefix}/colonies/:hubId/invites`, __engineCtx.createInviteHandler);
        app.post(`${prefix}/colonies/:hubId/invites/primary/regenerate`, __engineCtx.regeneratePrimaryInviteHandler);
        app.delete(`${prefix}/colonies/:hubId/invites/:inviteId`, __engineCtx.deleteInviteHandler);
        app.get(`${prefix}/colonies/:hubId/bans`, __engineCtx.getBansHandler);
        app.post(`${prefix}/colonies/:hubId/bans`, __engineCtx.createBanHandler);
        app.delete(`${prefix}/colonies/:hubId/bans/:userId`, __engineCtx.deleteBanHandler);
        app.get(`${prefix}/colonies/:hubId/audit-log`, __engineCtx.getAuditLogHandler);
        app.get(`${prefix}/colonies/:hubId/audit-logs`, __engineCtx.getAuditLogHandler);
        app.get(`${prefix}/colonies/:hubId/stats`, __engineCtx.getStatsHandler);
        app.get(`${prefix}/colonies/:hubId/insights`, __engineCtx.getInsightsHandler);
        app.get(`${prefix}/colonies/discover`, __engineCtx.getDiscoverColoniesHandler);
        app.get(`${prefix}/hubs/discover`, __engineCtx.getDiscoverColoniesHandler);
        app.get(`${prefix}/colonies/:colonyId/webhooks`, __engineCtx.getColonyWebhooksHandler);
        app.post(`${prefix}/colonies/:colonyId/webhooks`, __engineCtx.createColonyWebhookHandler);
        app.put(`${prefix}/colonies/:colonyId/webhooks/:webhookId`, __engineCtx.updateColonyWebhookHandler);
        app.post(`${prefix}/colonies/:colonyId/webhooks/:webhookId/regenerate-token`, __engineCtx.regenerateWebhookTokenHandler);
        app.delete(`${prefix}/colonies/:colonyId/webhooks/:webhookId`, __engineCtx.deleteColonyWebhookHandler);
        app.get(`${prefix}/hubs/:colonyId/webhooks`, __engineCtx.getColonyWebhooksHandler);
        app.post(`${prefix}/hubs/:colonyId/webhooks`, __engineCtx.createColonyWebhookHandler);
        app.put(`${prefix}/hubs/:colonyId/webhooks/:webhookId`, __engineCtx.updateColonyWebhookHandler);
        app.post(`${prefix}/hubs/:colonyId/webhooks/:webhookId/regenerate-token`, __engineCtx.regenerateWebhookTokenHandler);
        app.delete(`${prefix}/hubs/:colonyId/webhooks/:webhookId`, __engineCtx.deleteColonyWebhookHandler);
        app.put(`${prefix}/colonies/:hubId/integrations/:provider`, __engineCtx.putCreatorIntegrationHandler);
        app.post(`${prefix}/colonies/:hubId/integrations/:provider/sync`, __engineCtx.syncCreatorIntegrationHandler);
        app.post(`${prefix}/colonies/:hubId/integrations/:provider/announce-test`, __engineCtx.announceCreatorLiveTestHandler);
        app.delete(`${prefix}/colonies/:hubId/integrations/:provider`, __engineCtx.deleteCreatorIntegrationHandler);
        app.put(`${prefix}/hubs/:hubId/integrations/:provider`, __engineCtx.putCreatorIntegrationHandler);
        app.post(`${prefix}/hubs/:hubId/integrations/:provider/sync`, __engineCtx.syncCreatorIntegrationHandler);
        app.post(`${prefix}/hubs/:hubId/integrations/:provider/announce-test`, __engineCtx.announceCreatorLiveTestHandler);
        app.delete(`${prefix}/hubs/:hubId/integrations/:provider`, __engineCtx.deleteCreatorIntegrationHandler);
        app.get(`${prefix}/colonies/:hubId/onboarding`, __engineCtx.getHubOnboardingHandler);
        app.put(`${prefix}/colonies/:hubId/onboarding`, __engineCtx.updateHubOnboardingHandler);
        app.post(`${prefix}/colonies/:hubId/onboarding/complete`, __engineCtx.completeHubOnboardingHandler);
        app.get(`${prefix}/hubs/:hubId/onboarding`, __engineCtx.getHubOnboardingHandler);
        app.put(`${prefix}/hubs/:hubId/onboarding`, __engineCtx.updateHubOnboardingHandler);
        app.post(`${prefix}/hubs/:hubId/onboarding/complete`, __engineCtx.completeHubOnboardingHandler);
        app.get(`${prefix}/templates/:code`, __engineCtx.getTemplateHandler);
        app.post(`${prefix}/templates/:code/use`, __engineCtx.useTemplateHandler);
        app.post(`${prefix}/colonies/:hubId/template`, __engineCtx.createOrSyncTemplateHandler);
        app.delete(`${prefix}/colonies/:hubId/template`, __engineCtx.deleteTemplateHandler);
        app.post(`${prefix}/hubs/:hubId/template`, __engineCtx.createOrSyncTemplateHandler);
        app.delete(`${prefix}/hubs/:hubId/template`, __engineCtx.deleteTemplateHandler);
        app.get(`${prefix}/colonies/:hubId/safety`, __engineCtx.getHubSafetyHandler);
        app.put(`${prefix}/colonies/:hubId/safety`, __engineCtx.updateHubSafetyHandler);
        app.post(`${prefix}/colonies/:hubId/safety/test`, __engineCtx.testAutoModHandler);
        app.get(`${prefix}/colonies/:hubId/safety/incidents`, __engineCtx.getHubSafetyIncidentsHandler);
        app.get(`${prefix}/hubs/:hubId/safety`, __engineCtx.getHubSafetyHandler);
        app.put(`${prefix}/hubs/:hubId/safety`, __engineCtx.updateHubSafetyHandler);
        app.post(`${prefix}/hubs/:hubId/safety/test`, __engineCtx.testAutoModHandler);
        app.get(`${prefix}/hubs/:hubId/safety/incidents`, __engineCtx.getHubSafetyIncidentsHandler);
        app.get(`${prefix}/colonies/:hubId/tag`, __engineCtx.getHubTagHandler);
        app.put(`${prefix}/colonies/:hubId/tag`, __engineCtx.updateHubTagHandler);
        app.get(`${prefix}/hubs/:hubId/tag`, __engineCtx.getHubTagHandler);
        app.put(`${prefix}/hubs/:hubId/tag`, __engineCtx.updateHubTagHandler);
        app.get(`${prefix}/colonies/:hubId/access`, __engineCtx.getHubAccessHandler);
        app.put(`${prefix}/colonies/:hubId/access`, __engineCtx.updateHubAccessHandler);
        app.get(`${prefix}/hubs/:hubId/access`, __engineCtx.getHubAccessHandler);
        app.put(`${prefix}/hubs/:hubId/access`, __engineCtx.updateHubAccessHandler);
        app.get(`${prefix}/colonies/:hubId/applications`, __engineCtx.getHubApplicationsHandler);
        app.post(`${prefix}/colonies/:hubId/applications`, __engineCtx.createHubApplicationHandler);
        app.post(`${prefix}/colonies/:hubId/applications/:appId/approve`, __engineCtx.approveHubApplicationHandler);
        app.post(`${prefix}/colonies/:hubId/applications/:appId/reject`, __engineCtx.rejectHubApplicationHandler);
        app.get(`${prefix}/hubs/:hubId/applications`, __engineCtx.getHubApplicationsHandler);
        app.post(`${prefix}/hubs/:hubId/applications`, __engineCtx.createHubApplicationHandler);
        app.post(`${prefix}/hubs/:hubId/applications/:appId/approve`, __engineCtx.approveHubApplicationHandler);
        app.post(`${prefix}/hubs/:hubId/applications/:appId/reject`, __engineCtx.rejectHubApplicationHandler);
        app.get(`${prefix}/colony-invitations`, __engineCtx.getServerInvitationsHandler);
        app.post(`${prefix}/colonies/:hubId/invite-user`, __engineCtx.inviteUserToHubHandler);
        app.post(`${prefix}/colony-invitations/:id/accept`, __engineCtx.acceptServerInvitationHandler);
        app.post(`${prefix}/colony-invitations/:id/reject`, __engineCtx.rejectServerInvitationHandler);

        // Colony Apps & Bot Ecosystem
        app.get(`${prefix}/colonies/:hubId/apps`, __engineCtx.getColonyAppsHandler);
        app.post(`${prefix}/colonies/:hubId/apps/:appId/install`, __engineCtx.installColonyAppHandler);
        app.delete(`${prefix}/colonies/:hubId/apps/:appId`, __engineCtx.uninstallColonyAppHandler);
        app.put(`${prefix}/colonies/:hubId/apps/:appId/permissions`, __engineCtx.updateColonyAppPermissionsHandler);
        app.get(`${prefix}/hubs/:hubId/apps`, __engineCtx.getColonyAppsHandler);
        app.post(`${prefix}/hubs/:hubId/apps/:appId/install`, __engineCtx.installColonyAppHandler);
        app.delete(`${prefix}/hubs/:hubId/apps/:appId`, __engineCtx.uninstallColonyAppHandler);
        app.put(`${prefix}/hubs/:hubId/apps/:appId/permissions`, __engineCtx.updateColonyAppPermissionsHandler);

        // Notifications
        app.get(`${prefix}/notifications`, __engineCtx.getNotificationsHandler);
        app.put(`${prefix}/notifications/:id/read`, __engineCtx.markNotificationReadHandler);
        app.put(`${prefix}/notifications/read-all`, __engineCtx.markAllNotificationsReadHandler);
        app.post(`${prefix}/notifications`, __engineCtx.createNotificationHandler);
        app.post(`${prefix}/notifications/activity`, __engineCtx.emitNotificationActivityHandler);

        // Calendar Events
        app.get(`${prefix}/calendar/events`, __engineCtx.getCalendarEventsHandler);
        app.post(`${prefix}/calendar/events`, __engineCtx.createCalendarEventHandler);
        app.put(`${prefix}/calendar/events/:id`, __engineCtx.updateCalendarEventHandler);
        app.delete(`${prefix}/calendar/events/:id`, __engineCtx.deleteCalendarEventHandler);

        // Assignments (Kanban tasks)
        app.get(`${prefix}/assignments`, __engineCtx.getAssignmentsHandler);
        app.post(`${prefix}/assignments`, __engineCtx.createAssignmentHandler);
        app.put(`${prefix}/assignments/:id`, __engineCtx.updateAssignmentHandler);
        app.delete(`${prefix}/assignments/:id`, __engineCtx.deleteAssignmentHandler);

        // Call Logs
        app.get(`${prefix}/calls/logs`, __engineCtx.getCallLogsHandler);
        app.post(`${prefix}/calls/logs`, __engineCtx.createCallLogHandler);
        app.delete(`${prefix}/calls/logs/:id`, __engineCtx.deleteCallLogHandler);

        // Voice/Video Call Room Info
        app.get(`${prefix}/channels/:channelId/call`, async (req, reply) => {
            const { channelId } = req.params;
            const room = __engineCtx.activeCallRooms[channelId] || [];
            return {
                channelId,
                active: room.length > 0,
                participantCount: room.length,
                participants: room.map(p => ({
                    userId: p.userId,
                    userName: p.userName,
                    userAvatar: p.userAvatar,
                    hasVideo: p.hasVideo,
                    hasAudio: p.hasAudio,
                    isScreenSharing: p.isScreenSharing
                }))
            };
        });

        // Bot Webhook Ingestion
        app.get(`${prefix}/webhook`, __engineCtx.webhookDocHandler);
        app.post(`${prefix}/webhook`, __engineCtx.botWebhookHandler);
        app.post(`${prefix}/bot/message`, __engineCtx.botWebhookHandler);
        app.post(`${prefix}/bot`, __engineCtx.botWebhookHandler);

        // Shop Endpoints (Fullstack Database & Cosmetics)
        app.get(`${prefix}/shop/items`, __engineCtx.getShopItemsHandler);
        app.post(`${prefix}/shop/items`, __engineCtx.createShopItemHandler);
        app.delete(`${prefix}/shop/items/:itemId`, __engineCtx.deleteShopItemHandler);
        app.get(`${prefix}/shop/featured`, __engineCtx.getShopFeaturedHandler);
        app.post(`${prefix}/shop/featured`, __engineCtx.updateShopFeaturedHandler);
        app.get(`${prefix}/shop/balance`, __engineCtx.getShopBalanceHandler);
        app.post(`${prefix}/shop/topup`, __engineCtx.topupShopBalanceHandler);
        app.post(`${prefix}/shop/purchase`, __engineCtx.purchaseShopItemHandler);
        app.get(`${prefix}/shop/inventory`, __engineCtx.getShopInventoryHandler);
        app.get(`${prefix}/shop/wishlist`, __engineCtx.getShopWishlistHandler);
        app.post(`${prefix}/shop/wishlist/:itemId`, __engineCtx.toggleShopWishlistHandler);
        app.post(`${prefix}/shop/equip`, __engineCtx.equipShopItemHandler);

        // Colony Categories
        app.get(`${prefix}/colony/categories`, __engineCtx.getColonyCategoriesHandler);
        app.post(`${prefix}/colony/categories`, __engineCtx.createColonyCategoryHandler);
        app.put(`${prefix}/colony/categories/:id`, __engineCtx.updateColonyCategoryHandler);
        app.delete(`${prefix}/colony/categories/:id`, __engineCtx.deleteColonyCategoryHandler);
        app.get(`${prefix}/categories`, __engineCtx.getColonyCategoriesHandler);
        app.post(`${prefix}/categories`, __engineCtx.createColonyCategoryHandler);
        app.put(`${prefix}/categories/:id`, __engineCtx.updateColonyCategoryHandler);
        app.delete(`${prefix}/categories/:id`, __engineCtx.deleteColonyCategoryHandler);

        // Community Apps
        app.get(`${prefix}/apps`, __engineCtx.getCommunityAppsHandler);
        app.post(`${prefix}/apps`, __engineCtx.createCommunityAppHandler);
        app.put(`${prefix}/apps/:id`, __engineCtx.updateCommunityAppHandler);
        app.delete(`${prefix}/apps/:id`, __engineCtx.deleteCommunityAppHandler);

        // Quests
        app.get(`${prefix}/quests`, __engineCtx.getQuestsHandler);
        app.post(`${prefix}/quests`, __engineCtx.createQuestHandler);
        app.put(`${prefix}/quests/:id`, __engineCtx.updateQuestHandler);
        app.delete(`${prefix}/quests/:id`, __engineCtx.deleteQuestHandler);
        app.post(`${prefix}/quests/accept`, __engineCtx.acceptQuestHandler);
        app.post(`${prefix}/quests/progress`, __engineCtx.progressQuestHandler);
        app.post(`${prefix}/quests/claim`, __engineCtx.claimQuestHandler);
        app.get(`${prefix}/quests/claimed`, __engineCtx.getClaimedQuestsHandler);
    }
const decodeBase32Secret = (base32) => {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        const cleaned = String(base32 || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
        let bits = '';
        for (const ch of cleaned) {
            const val = alphabet.indexOf(ch);
            if (val >= 0) bits += val.toString(2).padStart(5, '0');
        }
        const bytes = [];
        for (let i = 0; i + 8 <= bits.length; i += 8) {
            bytes.push(parseInt(bits.slice(i, i + 8), 2));
        }
        return Buffer.from(bytes);
    };
const generateBase32Secret = (length = 16) => {
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
        const rnd = crypto.randomBytes(length);
        let secret = '';
        for (let i = 0; i < length; i++) {
            secret += alphabet[rnd[i] % alphabet.length];
        }
        return secret;
    };
const verifyTotpCode = (secret, rawCode, windowSteps = 1) => {
        const code = String(rawCode || '').replace(/\s+/g, '');
        if (!/^\d{6}$/.test(code) || !secret) return false;
        const key = decodeBase32Secret(secret);
        if (key.length < 4) return false;
        const step = Math.floor(Date.now() / 30_000);
        for (let offset = -windowSteps; offset <= windowSteps; offset++) {
            const counter = Buffer.alloc(8);
            counter.writeBigUInt64BE(BigInt(step + offset));
            const digest = crypto.createHmac('sha1', key).update(counter).digest();
            const dynOffset = digest[digest.length - 1] & 0x0f;
            const binCode =
                ((digest[dynOffset] & 0x7f) << 24) |
                ((digest[dynOffset + 1] & 0xff) << 16) |
                ((digest[dynOffset + 2] & 0xff) << 8) |
                (digest[dynOffset + 3] & 0xff);
            const expected = String(binCode % 1_000_000).padStart(6, '0');
            if (crypto.timingSafeEqual(Buffer.from(code), Buffer.from(expected))) {
                return true;
            }
        }
        return false;
    };
    Object.assign(__engineCtx, { generateBase32Secret, verifyTotpCode });
}

module.exports = { registerChunk030 };
