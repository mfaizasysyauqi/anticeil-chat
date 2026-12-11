"use strict";
const { clampUserSettingsWithFamilySafeguards } = require("../../family/family.service");
const { syncPrivacyAndPermissions, loadUserFullSettings } = require("../../users/permissions.service");
const { getUserBadgesSummary } = require("../../badges/badges.service");

function registerChunk046(app, __engineCtx) {
const updateUserSettingsHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const authUserId = __engineCtx.requireAuth(req, reply);
        if (!authUserId) return;
        const requestedId = req.params?.userId;
        if (requestedId && requestedId !== 'me' && requestedId !== '@me' && requestedId !== authUserId) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses pengaturan pengguna lain ditolak.' });
        }
        const currentUserId = authUserId;
        const incomingSettings = req.body || {};
        let existing = {};
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (rows && rows[0] && rows[0].settings) {
                    existing = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
                }
                const merged = await clampUserSettingsWithFamilySafeguards(
                    currentUserId,
                    __engineCtx.normalizeVoiceVideoSettings(
                        syncPrivacyAndPermissions(__engineCtx.mergeUserSettingsObject(__engineCtx.mergeUserSettingsObject(__engineCtx.DEFAULT_USER_SETTINGS, existing), incomingSettings), incomingSettings),
                        incomingSettings
                    )
                );
                await ds.query(`
                    INSERT INTO anticeil_user_settings (user_id, settings, updated_at)
                    VALUES ($1, $2::jsonb, NOW())
                    ON CONFLICT (user_id) DO UPDATE SET
                        settings = $2::jsonb,
                        updated_at = NOW()
                `, [currentUserId, JSON.stringify(merged)]);
            } catch (e) {}
        }
        const kvExisting = await __engineCtx.kvGet(`user_settings_kv_${currentUserId}`, {});
        const mergedKv = await clampUserSettingsWithFamilySafeguards(
            currentUserId,
            __engineCtx.normalizeVoiceVideoSettings(
                syncPrivacyAndPermissions(__engineCtx.mergeUserSettingsObject(__engineCtx.mergeUserSettingsObject(__engineCtx.DEFAULT_USER_SETTINGS, kvExisting), incomingSettings), incomingSettings),
                incomingSettings
            )
        );
        await __engineCtx.kvSet(`user_settings_kv_${currentUserId}`, mergedKv);
        return __engineCtx.getUserSettingsHandler(req, reply);
    };
const getUserPresenceHandler = async (req, reply) => {
        const currentUserId = __engineCtx.getReqUserId(req) || 'me';
        const requestedId = req.params?.userId;
        const targetId = (requestedId && requestedId !== 'me' && requestedId !== '@me') ? requestedId : currentUserId;
        return reply.send({
            userId: targetId,
            status: __engineCtx.resolvePublicPresenceStatus(targetId, currentUserId),
            updatedAt: __engineCtx.userPresenceMap[targetId]?.updatedAt || null,
        });
    };
const updateUserPresenceHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const currentUserId = __engineCtx.getReqUserId(req);
        if (!currentUserId || currentUserId === 'default-user' || currentUserId === 'me') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan untuk memperbarui status kehadiran.' });
        }
        const body = req.body || {};
        const nextStatus = body.status || body.presence || 'online';
        const res = await __engineCtx.setUserPresenceStatus(ds, currentUserId, nextStatus, body.customText);
        return reply.send({ success: true, ...res });
    };
const sanitizeExportRecord = (item) => {
        if (!item || typeof item !== 'object') return item;
        if (Array.isArray(item)) return item.map(sanitizeExportRecord);
        const clone = {};
        for (const [k, v] of Object.entries(item)) {
            if (/token|password|secret|hash|key/i.test(k) && !/user_id|id|keybind|hotkey|name|title/i.test(k)) {
                continue;
            }
            clone[k] = v;
        }
        return clone;
    };
const getUserDataExportHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Silakan login terlebih dahulu untuk mengekspor paket data pribadi.' });
        }

        const safeQuery = async (sql, params) => {
            if (!ds || !__engineCtx.dbReady) return [];
            try {
                const rows = await ds.query(sql, params);
                return Array.isArray(rows) ? rows : [];
            } catch {
                return [];
            }
        };

        const eqIds = ds && __engineCtx.dbReady ? await __engineCtx.resolveEquivalentUserIds(ds, userId).catch(() => [userId]) : [userId];
        const [
            fullSettings,
            profilePayload,
            accountRows,
            memberRows,
            friendRows,
            friendReqRows,
            msgReqRows,
            blockedRows,
            authoredMsgRows,
            notifRows,
            subRows,
            txRows,
            giftRows,
            kvBlocked,
            kvSessions,
            kvAuthApps,
            kvRegisteredGames,
            kvOverlayReports,
            badgesSummary,
        ] = await Promise.all([
            loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), userId),
            __engineCtx.loadUserProfilePayload(ds, userId, userId),
            safeQuery(
                `SELECT u.id, u.status, u.created, ui.email, ui."firstName", ui."lastName", ui."imageUrl"
                 FROM "user" u
                 LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                 WHERE u.id = ANY($1) LIMIT 1`,
                [eqIds]
            ),
            safeQuery(
                `SELECT m.hub_id, m.role, m.joined_at, h.name AS colony_name, h.visibility, h.is_public
                 FROM anticeil_community_members m
                 LEFT JOIN anticeil_community_hubs h ON h.id = m.hub_id
                 WHERE m.user_id = ANY($1)
                 ORDER BY m.joined_at DESC`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, user_id, friend_id, friend_name, status, created_at
                 FROM anticeil_friends
                 WHERE user_id = ANY($1) OR friend_id = ANY($1)
                 ORDER BY created_at DESC`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, sender_id, receiver_id, note, status, created_at
                 FROM anticeil_friend_requests
                 WHERE sender_id = ANY($1) OR receiver_id = ANY($1)
                 ORDER BY created_at DESC LIMIT 500`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, receiver_id, sender_id, sender_name, initial_message, is_spam, mutual_servers, created_at
                 FROM anticeil_message_requests
                 WHERE sender_id = ANY($1) OR receiver_id = ANY($1)
                 ORDER BY created_at DESC LIMIT 500`,
                [eqIds]
            ),
            safeQuery(
                `SELECT user_id, blocked_user_id, created_at
                 FROM anticeil_blocked_users
                 WHERE user_id = ANY($1)`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, channel_id, sender_id, sender_name, content, attachments, created_at
                 FROM anticeil_community_messages
                 WHERE sender_id = ANY($1)
                 ORDER BY created_at DESC LIMIT 5000`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, type, title, summary, actor_id, actor_name, colony_id, channel_id, is_read, created_at
                 FROM anticeil_notifications
                 WHERE user_id = ANY($1)
                 ORDER BY created_at DESC LIMIT 1000`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end, created_at
                 FROM anticeil_user_subscriptions
                 WHERE user_id = ANY($1)
                 ORDER BY created_at DESC`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, item_type, item_name, amount_idr, status, created_at
                 FROM anticeil_billing_transactions
                 WHERE user_id = ANY($1)
                 ORDER BY created_at DESC LIMIT 500`,
                [eqIds]
            ),
            safeQuery(
                `SELECT id, tier, status, claimer_id, created_at, claimed_at
                 FROM anticeil_gifts
                 WHERE sender_id = ANY($1) OR claimer_id = ANY($1)
                 ORDER BY created_at DESC LIMIT 200`,
                [eqIds]
            ),
            __engineCtx.kvGet(`anticeil_blocked_users_${userId}`, []).catch(() => []),
            __engineCtx.kvGet(`user_sessions_${userId}`, []).catch(() => []),
            __engineCtx.kvGet(`user_authorized_apps_${userId}`, []).catch(() => []),
            __engineCtx.kvGet(`registered_games_${userId}`, []).catch(() => []),
            __engineCtx.kvGet(`overlay_reports_${userId}`, []).catch(() => []),
            getUserBadgesSummary(userId).catch(() => null),
        ]);

        const memoryMsgs = [];
        if (authoredMsgRows.length === 0) {
            for (const [chId, list] of Object.entries(__engineCtx.memoryMessages || {})) {
                for (const m of Array.isArray(list) ? list : []) {
                    if (m && eqIds.includes(m.senderId)) {
                        memoryMsgs.push({
                            id: m.id,
                            channelId: chId,
                            content: m.content,
                            attachments: m.attachments || [],
                            createdAt: m.createdAt,
                        });
                    }
                }
            }
        }

        const accRow = accountRows[0] || null;
        const exportPackage = {
            schemaVersion: '1.0',
            exportedAt: new Date().toISOString(),
            platform: 'Anticeil',
            userId,
            account: accRow ? {
                id: accRow.id,
                email: accRow.email || null,
                firstName: accRow.firstName || null,
                lastName: accRow.lastName || null,
                imageUrl: accRow.imageUrl || null,
                status: accRow.status || 'ACTIVE',
                createdAt: accRow.created || null,
                presence: __engineCtx.resolvePublicPresenceStatus(userId, userId),
            } : {
                id: userId,
                presence: __engineCtx.resolvePublicPresenceStatus(userId, userId),
            },
            profile: sanitizeExportRecord(profilePayload),
            settings: {
                privacy: fullSettings.privacy,
                permissions: fullSettings.permissions,
                activityPrivacy: fullSettings.activityPrivacy,
                raw: sanitizeExportRecord(fullSettings.raw),
            },
            colonies: memberRows,
            social: {
                friends: friendRows,
                friendRequests: friendReqRows,
                messageRequests: msgReqRows,
                blockedUsers: blockedRows.length > 0 ? blockedRows : kvBlocked,
            },
            messages: authoredMsgRows.length > 0 ? authoredMsgRows : memoryMsgs,
            notifications: notifRows,
            activityAndBadges: {
                badgesSummary: sanitizeExportRecord(badgesSummary),
                liveActivity: sanitizeExportRecord(profilePayload?.currentActivity || null),
                registeredGames: sanitizeExportRecord(kvRegisteredGames),
                overlayReports: sanitizeExportRecord(kvOverlayReports),
            },
            connectionsAndApps: {
                profileConnections: sanitizeExportRecord(profilePayload?.connections || []),
                authorizedApps: sanitizeExportRecord(kvAuthApps),
            },
            sessions: sanitizeExportRecord(kvSessions),
            billing: {
                subscriptions: sanitizeExportRecord(subRows),
                transactions: sanitizeExportRecord(txRows),
                gifts: sanitizeExportRecord(giftRows),
            },
        };

        const dateTag = new Date().toISOString().slice(0, 10);
        reply.header('Content-Type', 'application/json; charset=utf-8');
        reply.header('Content-Disposition', `attachment; filename="anticeil-data-package-${userId}-${dateTag}.json"`);
        return reply.send(exportPackage);
    };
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
        app.put(`${prefix}/users/me/settings`, updateUserSettingsHandler);
        app.patch(`${prefix}/users/me/settings`, updateUserSettingsHandler);
        app.get(`${prefix}/users/@me/settings`, __engineCtx.getUserSettingsHandler);
        app.put(`${prefix}/users/@me/settings`, updateUserSettingsHandler);
        app.patch(`${prefix}/users/@me/settings`, updateUserSettingsHandler);
        app.get(`${prefix}/users/:userId/settings`, __engineCtx.getUserSettingsHandler);
        app.get(`${prefix}/users/me/data-export`, getUserDataExportHandler);
        app.get(`${prefix}/users/@me/data-export`, getUserDataExportHandler);
        app.get(`${prefix}/users/me/presence`, getUserPresenceHandler);
        app.put(`${prefix}/users/me/presence`, updateUserPresenceHandler);
        app.post(`${prefix}/users/me/presence`, updateUserPresenceHandler);
        app.get(`${prefix}/users/@me/presence`, getUserPresenceHandler);
        app.put(`${prefix}/users/@me/presence`, updateUserPresenceHandler);
        app.get(`${prefix}/users/:userId/presence`, getUserPresenceHandler);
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
}

module.exports = { registerChunk046 };
