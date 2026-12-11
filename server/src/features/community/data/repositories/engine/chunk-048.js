"use strict";
const { env } = require("../../../../../core/config/env");
const { getActiveMemberTimeout, verifyChannelAccess } = require("../moderation.service");

function registerChunk048(app, __engineCtx) {
function registerPrefixedRoutesA(prefix) {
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
    }
    Object.assign(__engineCtx, { registerPrefixedRoutesA });
}

module.exports = { registerChunk048 };
