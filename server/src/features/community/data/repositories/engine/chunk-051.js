"use strict";


function registerChunk051(app, __engineCtx) {
for (const dp of __engineCtx.directPrefixes) {
        app.get(`${dp}/v1/colony/categories`, __engineCtx.getColonyCategoriesHandler);
        app.post(`${dp}/v1/colony/categories`, __engineCtx.createColonyCategoryHandler);
        app.put(`${dp}/v1/colony/categories/:id`, __engineCtx.updateColonyCategoryHandler);
        app.delete(`${dp}/v1/colony/categories/:id`, __engineCtx.deleteColonyCategoryHandler);

        app.get(`${dp}/v1/community/apps`, __engineCtx.getCommunityAppsHandler);
        app.post(`${dp}/v1/community/apps`, __engineCtx.createCommunityAppHandler);
        app.put(`${dp}/v1/community/apps/:id`, __engineCtx.updateCommunityAppHandler);
        app.delete(`${dp}/v1/community/apps/:id`, __engineCtx.deleteCommunityAppHandler);
        app.get(`${dp}/v1/community/my-webhooks`, __engineCtx.getMyColonyWebhooksHandler);
        app.get(`${dp}/v1/webhooks/mine`, __engineCtx.getMyColonyWebhooksHandler);
        app.get(`${dp}/v1/community/users/:targetUserId/mutual-colonies`, __engineCtx.getMutualColoniesHandler);
        app.get(`${dp}/v1/community/friends/pinned`, __engineCtx.getPinnedFriendsHandler);
        app.post(`${dp}/v1/community/friends/:friendId/pin`, __engineCtx.togglePinFriendHandler);

        app.get(`${dp}/v1/community/chat-prefs`, __engineCtx.getChatPrefsHandler);
        app.put(`${dp}/v1/community/chat-prefs/action`, __engineCtx.updateChatPrefsActionHandler);
        app.post(`${dp}/v1/community/chat-lists`, __engineCtx.createChatListHandler);
        app.put(`${dp}/v1/community/chat-lists/:listId`, __engineCtx.updateChatListHandler);
        app.delete(`${dp}/v1/community/chat-lists/:listId`, __engineCtx.deleteChatListHandler);

        app.get(`${dp}/v1/community/connectors`, __engineCtx.getConnectorsHandler);
        app.post(`${dp}/v1/community/connectors`, __engineCtx.createConnectorHandler);
        app.put(`${dp}/v1/community/connectors/:id`, __engineCtx.updateConnectorHandler);
        app.delete(`${dp}/v1/community/connectors/:id`, __engineCtx.deleteConnectorHandler);

        app.get(`${dp}/v1/community/connections`, __engineCtx.getConnectorsHandler);
        app.post(`${dp}/v1/community/connections`, __engineCtx.createConnectorHandler);
        app.put(`${dp}/v1/community/connections/:id`, __engineCtx.updateConnectorHandler);
        app.delete(`${dp}/v1/community/connections/:id`, __engineCtx.deleteConnectorHandler);

        app.get(`${dp}/v1/ai-command-center/sessions`, __engineCtx.getAiSessionsHandler);
        app.post(`${dp}/v1/ai-command-center/sessions`, __engineCtx.createAiSessionHandler);
        app.patch(`${dp}/v1/ai-command-center/sessions/:id`, __engineCtx.updateAiSessionHandler);
        app.put(`${dp}/v1/ai-command-center/sessions/:id/messages`, __engineCtx.updateAiSessionMessagesHandler);
        app.patch(`${dp}/v1/ai-command-center/sessions/:id/pin`, __engineCtx.pinAiSessionHandler);
        app.delete(`${dp}/v1/ai-command-center/sessions/:id`, __engineCtx.deleteAiSessionHandler);
        app.delete(`${dp}/v1/ai-command-center/sessions/:id/messages`, __engineCtx.deleteAiSessionMessagesHandler);

        app.get(`${dp}/v1/atlas-agent/sessions`, __engineCtx.getAiSessionsHandler);
        app.post(`${dp}/v1/atlas-agent/sessions`, __engineCtx.createAiSessionHandler);
        app.patch(`${dp}/v1/atlas-agent/sessions/:id`, __engineCtx.updateAiSessionHandler);
        app.put(`${dp}/v1/atlas-agent/sessions/:id/messages`, __engineCtx.updateAiSessionMessagesHandler);
        app.patch(`${dp}/v1/atlas-agent/sessions/:id/pin`, __engineCtx.pinAiSessionHandler);
        app.delete(`${dp}/v1/atlas-agent/sessions/:id`, __engineCtx.deleteAiSessionHandler);
        app.delete(`${dp}/v1/atlas-agent/sessions/:id/messages`, __engineCtx.deleteAiSessionMessagesHandler);

        app.post(`${dp}/v1/colony/sso/auto-join`, __engineCtx.ssoAutoJoinHandler);

        app.get(`${dp}/v1/community/activities/catalog`, __engineCtx.getActivitiesCatalogHandler);
        app.get(`${dp}/v1/community/activities/catalog/:id`, __engineCtx.getActivityCatalogByIdHandler);
        app.get(`${dp}/v1/community/og-page`, __engineCtx.ogPageHandler);
        app.post(`${dp}/v1/community/activities/catalog`, __engineCtx.createActivityCatalogHandler);
        app.put(`${dp}/v1/community/activities/catalog/:id`, __engineCtx.updateActivityCatalogHandler);
        app.delete(`${dp}/v1/community/activities/catalog/:id`, __engineCtx.deleteActivityCatalogHandler);

        app.get(`${dp}/v1/community/quests`, __engineCtx.getQuestsHandler);
        app.post(`${dp}/v1/community/quests`, __engineCtx.createQuestHandler);
        app.put(`${dp}/v1/community/quests/:id`, __engineCtx.updateQuestHandler);
        app.delete(`${dp}/v1/community/quests/:id`, __engineCtx.deleteQuestHandler);
        app.post(`${dp}/v1/community/quests/accept`, __engineCtx.acceptQuestHandler);
        app.post(`${dp}/v1/community/quests/progress`, __engineCtx.progressQuestHandler);
        app.post(`${dp}/v1/community/quests/claim`, __engineCtx.claimQuestHandler);
        app.get(`${dp}/v1/community/quests/claimed`, __engineCtx.getClaimedQuestsHandler);

        app.get(`${dp}/v1/users/me/sessions`, __engineCtx.getUserSessionsHandler);
        app.delete(`${dp}/v1/users/me/sessions/:id`, __engineCtx.deleteUserSessionHandler);
        app.post(`${dp}/v1/users/me/sessions/revoke-others`, __engineCtx.revokeOtherSessionsHandler);
        app.get(`${dp}/v1/users/me/2fa/status`, __engineCtx.getTwoFactorStatusHandler);
        app.post(`${dp}/v1/users/me/2fa/setup`, __engineCtx.setupTwoFactorHandler);
        app.post(`${dp}/v1/users/me/2fa/enable`, __engineCtx.enableTwoFactorHandler);
        app.post(`${dp}/v1/users/me/2fa/disable`, __engineCtx.disableTwoFactorHandler);
        app.get(`${dp}/v1/users/me/2fa/backup-codes`, __engineCtx.getBackupCodesHandler);
        app.post(`${dp}/v1/users/me/2fa/backup-codes/regenerate`, __engineCtx.regenerateBackupCodesHandler);
    }
const buildNormalizedProfilePayload = (r, widgets, fallbackAvatar, identity = null) => {
        const rawProfileAvatar = r?.avatar_url;
        const finalAvatar = (rawProfileAvatar && !String(rawProfileAvatar).includes('logo.'))
            ? rawProfileAvatar
            : fallbackAvatar || null;
        return {
            ...(identity?.name ? { displayName: identity.name } : {}),
            ...(identity?.username ? { username: identity.username } : {}),
            bio: r?.bio !== null && r?.bio !== undefined ? r.bio : '',
            pronouns: r?.pronouns !== null && r?.pronouns !== undefined ? r.pronouns : '',
            bannerColor: r?.banner_color || '#5c4d44',
            bannerUrl: r?.banner_url || null,
            avatarUrl: finalAvatar,
            avatarDecoration: widgets?.avatarDecoration || 'none',
            statusThought: r?.status_thought !== null && r?.status_thought !== undefined ? r.status_thought : '',
            customStatus: widgets?.customStatus || undefined,
            phoneNumber: widgets?.phoneNumber || '',
            widgets: widgets || {},
            nameplate: widgets?.nameplate || 'none',
            profileFrame: widgets?.profileFrame || 'none',
            profileEffect: widgets?.profileEffect || 'none',
            theme: widgets?.profileTheme || widgets?.theme || 'teal',
            displayNameStyle: widgets?.displayNameStyle || 'default',
            createdAt: r?.created_at || null,
        };
    };
const persistUserProfileToDbAndKv = async (ds, currentUserId, fields) => {
        const {
            displayName, name,
            bio, pronouns, bannerColor, bannerUrl, avatarUrl, statusThought,
            customStatus, phoneNumber, widgets, nameplate, profileFrame, profileEffect,
            avatarDecoration, theme, displayNameStyle,
        } = fields || {};

        const displayNameProvided = displayName !== undefined || name !== undefined;
        const resolvedDisplayName = displayName !== undefined ? displayName : name;

        const bannerProvided = bannerUrl !== undefined;
        const avatarProvided = avatarUrl !== undefined;
        const bioProvided = bio !== undefined;
        const pronounsProvided = pronouns !== undefined;
        const bannerColorProvided = bannerColor !== undefined;
        const statusThoughtProvided = statusThought !== undefined;
        const customStatusProvided = customStatus !== undefined;
        const phoneProvided = phoneNumber !== undefined;
        const styleProvided = Boolean(
            nameplate !== undefined ||
            profileFrame !== undefined ||
            profileEffect !== undefined ||
            avatarDecoration !== undefined ||
            theme !== undefined ||
            displayNameStyle !== undefined ||
            customStatusProvided
        );

        let existingWidgets = {};
        if (ds && (widgets === undefined || phoneProvided || styleProvided)) {
            try {
                const exRows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (exRows?.[0]?.widgets) {
                    existingWidgets = typeof exRows[0].widgets === 'string' ? JSON.parse(exRows[0].widgets) : exRows[0].widgets;
                }
            } catch {}
        }
        const kvOldProfile = await __engineCtx.kvGet(`user_profile_kv_${currentUserId}`, null);
        if (kvOldProfile?.widgets && Object.keys(existingWidgets).length === 0) {
            existingWidgets = kvOldProfile.widgets;
        }

        const mergedWidgets = typeof widgets === 'object' && widgets !== null
            ? { ...existingWidgets, ...widgets }
            : { ...existingWidgets };
        if (phoneProvided) mergedWidgets.phoneNumber = String(phoneNumber || '').trim();
        if (customStatusProvided) mergedWidgets.customStatus = customStatus;
        if (nameplate !== undefined) mergedWidgets.nameplate = nameplate;
        if (profileFrame !== undefined) mergedWidgets.profileFrame = profileFrame;
        if (profileEffect !== undefined) mergedWidgets.profileEffect = profileEffect;
        if (avatarDecoration !== undefined) mergedWidgets.avatarDecoration = avatarDecoration;
        if (theme !== undefined) mergedWidgets.profileTheme = theme;
        if (displayNameStyle !== undefined) mergedWidgets.displayNameStyle = displayNameStyle;
        if (Array.isArray(mergedWidgets.wishlist)) {
            await __engineCtx.kvSet(`community_shop_wishlist_${currentUserId}`, mergedWidgets.wishlist);
        }
        const widgetsProvided = widgets !== undefined || phoneProvided || styleProvided;

        let dbSaved = false;
        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(`
                    INSERT INTO anticeil_user_profiles (user_id, bio, pronouns, banner_color, banner_url, avatar_url, status_thought, widgets, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
                    ON CONFLICT (user_id) DO UPDATE SET
                        bio = CASE WHEN $11 = true THEN $2 ELSE anticeil_user_profiles.bio END,
                        pronouns = CASE WHEN $12 = true THEN $3 ELSE anticeil_user_profiles.pronouns END,
                        banner_color = CASE WHEN $13 = true THEN $4 ELSE anticeil_user_profiles.banner_color END,
                        banner_url = CASE WHEN $9 = true THEN $5 ELSE anticeil_user_profiles.banner_url END,
                        avatar_url = CASE WHEN $10 = true THEN $6 ELSE anticeil_user_profiles.avatar_url END,
                        status_thought = CASE WHEN $14 = true THEN $7 ELSE anticeil_user_profiles.status_thought END,
                        widgets = CASE WHEN $15 = true AND $8::jsonb IS NOT NULL THEN $8::jsonb ELSE anticeil_user_profiles.widgets END,
                        updated_at = NOW()
                `, [
                    currentUserId,
                    bio !== undefined ? bio : '',
                    pronouns !== undefined ? pronouns : '',
                    bannerColor || '#5c4d44',
                    bannerUrl || null,
                    avatarUrl || null,
                    statusThought !== undefined ? statusThought : '',
                    JSON.stringify(mergedWidgets),
                    bannerProvided,
                    avatarProvided,
                    bioProvided,
                    pronounsProvided,
                    bannerColorProvided,
                    statusThoughtProvided,
                    widgetsProvided
                ]);
                dbSaved = true;

                if (avatarUrl && currentUserId !== 'me') {
                    try {
                        await ds.query(`
                            UPDATE "user_identity"
                            SET "imageUrl" = $1
                            WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2 LIMIT 1)
                        `, [avatarUrl, currentUserId]);
                    } catch (e) {}
                }
            } catch (e) {}
        }

        const base = (kvOldProfile && typeof kvOldProfile === 'object') ? kvOldProfile : {
            bio: '', pronouns: '', bannerColor: '#5c4d44', bannerUrl: null, avatarUrl: null, statusThought: '', phoneNumber: '',
            widgets: { showActivity: true, showConnections: true }, nameplate: 'none', profileFrame: 'none', profileEffect: 'none', avatarDecoration: 'none', theme: 'teal', displayNameStyle: 'default'
        };
        const updatedKvProfile = {
            ...base,
            ...(displayNameProvided ? { displayName: resolvedDisplayName } : {}),
            ...(bioProvided ? { bio } : {}),
            ...(pronounsProvided ? { pronouns } : {}),
            ...(bannerColorProvided ? { bannerColor } : {}),
            ...(bannerProvided ? { bannerUrl } : {}),
            ...(avatarProvided ? { avatarUrl } : {}),
            ...(statusThoughtProvided ? { statusThought } : {}),
            ...(customStatusProvided ? { customStatus } : {}),
            widgets: mergedWidgets,
            phoneNumber: mergedWidgets.phoneNumber || '',
            nameplate: mergedWidgets.nameplate || 'none',
            profileFrame: mergedWidgets.profileFrame || 'none',
            profileEffect: mergedWidgets.profileEffect || 'none',
            avatarDecoration: mergedWidgets.avatarDecoration || 'none',
            theme: mergedWidgets.profileTheme || mergedWidgets.theme || 'teal',
            displayNameStyle: mergedWidgets.displayNameStyle || 'default',
        };
        await __engineCtx.kvSet(`user_profile_kv_${currentUserId}`, updatedKvProfile);
        return __engineCtx.loadUserProfilePayload(ds, currentUserId);
    };
function sanitizePublicConnections(rawList) {
        return (Array.isArray(rawList) ? rawList : [])
            .filter(Boolean)
            .map((c) => ({
                id: c.id || null,
                platformId: c.platformId || 'custom',
                platformName: c.platformName || c.platformId || 'App',
                icon: c.icon || null,
                accountName: c.accountName || null,
                displayName: c.displayName || c.accountName || null,
                profileUrl: c.profileUrl || null,
                avatarUrl: c.avatarUrl || null,
                verified: Boolean(c.verified),
                displayOnProfile: c.displayOnProfile !== false,
                displayStatus: c.displayStatus !== false,
                connectedAt: c.connectedAt || null,
            }));
    }
    Object.assign(__engineCtx, { buildNormalizedProfilePayload, persistUserProfileToDbAndKv, sanitizePublicConnections });
}

module.exports = { registerChunk051 };
