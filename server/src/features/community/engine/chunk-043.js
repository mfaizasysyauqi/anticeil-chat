"use strict";
const { normalizeCreatorChannel, verifyCreatorChannelPublic } = require(".././integrations.service");

function registerChunk043(app, __engineCtx) {
const createConnectorHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ message: 'Silakan masuk terlebih dahulu.' });
        }
        const body = req.body || {};
        const platformId = String(body.platformId || body.provider || '').trim().toLowerCase();
        if (!platformId) {
            return reply.status(400).send({ message: 'Platform wajib diisi.' });
        }
        let verifiedConn = null;
        if (platformId === 'github') {
            const oauthConn = await __engineCtx.kvGet(`github_connector_${userId}`, null);
            if (!oauthConn || !oauthConn.accessToken) {
                return reply.status(401).send({
                    error: 'GITHUB_OAUTH_REQUIRED',
                    message: 'Hubungkan GitHub melalui GitHub OAuth terlebih dahulu.',
                });
            }
            const ghRes = await fetch('https://api.github.com/user', {
                headers: {
                    Authorization: `Bearer ${oauthConn.accessToken}`,
                    'User-Agent': 'anticeil-chat-api',
                    Accept: 'application/vnd.github+json',
                },
            });
            if (!ghRes.ok) {
                return reply.status(401).send({
                    error: 'GITHUB_OAUTH_EXPIRED',
                    message: 'Sesi GitHub OAuth tidak valid atau kadaluarsa. Silakan hubungkan ulang via OAuth.',
                });
            }
            const gh = await ghRes.json();
            verifiedConn = {
                platformId: 'github',
                platformName: 'GitHub',
                icon: 'github',
                accountName: gh.login,
                displayName: gh.name || gh.login,
                profileUrl: gh.html_url || `https://github.com/${gh.login}`,
                avatarUrl: gh.avatar_url || null,
                bio: gh.bio || null,
                publicRepos: typeof gh.public_repos === 'number' ? gh.public_repos : undefined,
                oauthConnected: true,
            };
        } else if (platformId === 'twitch' || platformId === 'youtube') {
            const rawInput = body.channelUrl || body.accountName || body.channelName || body.input || '';
            const norm = normalizeCreatorChannel(platformId, rawInput);
            if (!norm.ok) {
                return reply.status(400).send({ message: norm.error });
            }
            const meta = await verifyCreatorChannelPublic(platformId, norm, {
                skipLookup: Boolean(body.skipPublicLookup),
            });
            verifiedConn = {
                platformId,
                platformName: platformId === 'twitch' ? 'Twitch' : 'YouTube',
                icon: platformId,
                accountName: norm.accountName,
                displayName: meta.displayTitle || norm.accountName,
                profileUrl: norm.channelUrl,
                avatarUrl: meta.avatarUrl || null,
                verifiedOnline: meta.verifiedOnline,
                oauthConnected: false,
            };
        } else {
            return reply.status(400).send({ message: 'Platform konektor tidak didukung.' });
        }

        const key = `community_connectors_${userId}`;
        const list = await __engineCtx.loadUserConnectors(userId);
        const newConn = {
            id: `conn_${platformId}_${userId}`,
            ...verifiedConn,
            displayOnProfile: body.displayOnProfile !== false,
            displayStatus: body.displayStatus !== false,
            verified: true,
            connectedAt: new Date().toISOString(),
        };
        const updated = [
            newConn,
            ...(Array.isArray(list) ? list : []).filter(c => c && c.platformId !== platformId),
        ];
        await __engineCtx.kvSet(key, updated);
        return reply.send(newConn);
    };
const updateConnectorHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user') return reply.status(401).send({ message: 'Silakan masuk terlebih dahulu.' });
        const { id } = req.params || {};
        const key = `community_connectors_${userId}`;
        const list = await __engineCtx.loadUserConnectors(userId);
        const body = req.body || {};
        const updated = (Array.isArray(list) ? list : []).map(c => (c.id === id ? { ...c, ...body } : c));
        await __engineCtx.kvSet(key, updated);
        return reply.send({ success: true, connection: updated.find(c => c.id === id) || null });
    };
const deleteConnectorHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user') return reply.status(401).send({ message: 'Silakan masuk terlebih dahulu.' });
        const { id } = req.params || {};
        const key = `community_connectors_${userId}`;
        const list = await __engineCtx.loadUserConnectors(userId);
        const target = (Array.isArray(list) ? list : []).find(c => c.id === id);
        if (target && target.platformId === 'github') {
            await __engineCtx.kvSet(`github_connector_${userId}`, null);
        }
        await __engineCtx.kvSet(key, (Array.isArray(list) ? list : []).filter(c => c.id !== id));
        return reply.send({ success: true });
    };
const directPrefixes = ['', '/api'];
for (const dp of directPrefixes) {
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
        app.post(`${dp}/v1/community/connectors`, createConnectorHandler);
        app.put(`${dp}/v1/community/connectors/:id`, updateConnectorHandler);
        app.delete(`${dp}/v1/community/connectors/:id`, deleteConnectorHandler);

        app.get(`${dp}/v1/community/connections`, __engineCtx.getConnectorsHandler);
        app.post(`${dp}/v1/community/connections`, createConnectorHandler);
        app.put(`${dp}/v1/community/connections/:id`, updateConnectorHandler);
        app.delete(`${dp}/v1/community/connections/:id`, deleteConnectorHandler);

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
    Object.assign(__engineCtx, { buildNormalizedProfilePayload });
}

module.exports = { registerChunk043 };
