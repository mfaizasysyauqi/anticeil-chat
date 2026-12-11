"use strict";
const crypto = require("crypto");

function registerChunk049(app, __engineCtx) {
function registerPrefixedRoutesB(prefix) {app.post(`${prefix}/colonies/:hubId/invites/primary/regenerate`, __engineCtx.regeneratePrimaryInviteHandler);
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
for (const prefix of __engineCtx.routePrefixes) {
        __engineCtx.registerPrefixedRoutesA(prefix);
        registerPrefixedRoutesB(prefix);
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
const generateSecureBackupCodes = (count = 8) => {
        const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        return Array.from({ length: count }, () => {
            const bytes = crypto.randomBytes(8);
            let a = '';
            let b = '';
            for (let i = 0; i < 4; i++) a += charset[bytes[i] % charset.length];
            for (let i = 4; i < 8; i++) b += charset[bytes[i] % charset.length];
            return `${a}-${b}`;
        });
    };
const parseClientSessionMeta = (req) => {
        const ua = String(req.headers?.['user-agent'] || '');
        const os = /Windows/i.test(ua)
            ? 'Windows'
            : /Macintosh|Mac OS/i.test(ua)
            ? 'macOS'
            : /iPhone|iPad/i.test(ua)
            ? 'iOS'
            : /Android/i.test(ua)
            ? 'Android'
            : /Linux/i.test(ua)
            ? 'Linux'
            : 'Web Client';
        const browser = /Edg\//i.test(ua)
            ? 'Microsoft Edge'
            : /Firefox\//i.test(ua)
            ? 'Firefox'
            : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
            ? 'Safari'
            : /Chrome\//i.test(ua)
            ? 'Chrome'
            : 'Anticeil Client';
        const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
        const ipAddress = forwarded || req.ip || '127.0.0.1';
        return {
            deviceName: `${browser} on ${os}`,
            deviceType: /iPhone|iPad|Android|Mobile/i.test(ua) ? 'mobile' : 'desktop',
            platform: os.toLowerCase().includes('win') ? 'windows' : os.toLowerCase().includes('mac') ? 'macos' : os.toLowerCase().includes('ios') ? 'ios' : os.toLowerCase().includes('android') ? 'android' : os.toLowerCase().includes('linux') ? 'linux' : 'browser',
            browser,
            os,
            ipAddress,
        };
    };
const getUserSessionsHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const key = `user_sessions_${userId}`;
        const existing = await __engineCtx.kvGet(key, []);
        const list = Array.isArray(existing) ? [...existing] : [];
        const meta = parseClientSessionMeta(req);
        const nowIso = new Date().toISOString();
        const currentIdx = list.findIndex((s) => s && s.isCurrent);
        const currentEntry = {
            id: currentIdx >= 0 ? list[currentIdx].id : `sess_${crypto.randomBytes(6).toString('hex')}`,
            ...meta,
            location: meta.ipAddress === '127.0.0.1' || meta.ipAddress === '::1' ? 'Local Network' : `IP ${meta.ipAddress}`,
            lastActive: 'Aktif Sekarang',
            isCurrent: true,
            createdAt: currentIdx >= 0 ? list[currentIdx].createdAt : nowIso,
            updatedAt: nowIso,
        };
        const updated = [currentEntry, ...list.filter((_, idx) => idx !== currentIdx).map((s) => ({ ...s, isCurrent: false }))];
        await __engineCtx.kvSet(key, updated);
        return reply.send(updated);
    };
    Object.assign(__engineCtx, { generateBase32Secret, verifyTotpCode, generateSecureBackupCodes, getUserSessionsHandler });
}

module.exports = { registerChunk049 };
