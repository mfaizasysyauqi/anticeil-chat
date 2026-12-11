"use strict";
const crypto = require("crypto");
const { normalizeCreatorChannel, verifyCreatorChannelPublic } = require(".././integrations.service");

function registerChunk031(app, __engineCtx) {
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
const deleteUserSessionHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const { id } = req.params || {};
        const key = `user_sessions_${userId}`;
        const current = await __engineCtx.kvGet(key, []);
        const filtered = (Array.isArray(current) ? current : []).filter(s => s && s.id !== id);
        await __engineCtx.kvSet(key, filtered);
        return reply.send({ success: true });
    };
const revokeOtherSessionsHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const key = `user_sessions_${userId}`;
        const current = await __engineCtx.kvGet(key, []);
        await __engineCtx.kvSet(key, (Array.isArray(current) ? current : []).filter(s => s && s.isCurrent));
        return reply.send({ success: true });
    };
const getTwoFactorStatusHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.send({ isEnabled: false, enabledAt: null, hasBackupCodes: false, backupCodesRemaining: 0 });
        }
        const raw = await __engineCtx.kvGet(`user_2fa_status_${userId}`, null);
        return reply.send({
            isEnabled: Boolean(raw?.isEnabled),
            enabledAt: raw?.enabledAt || null,
            hasBackupCodes: Array.isArray(raw?.backupCodes) ? raw.backupCodes.length > 0 : Boolean(raw?.hasBackupCodes),
            backupCodesRemaining: Array.isArray(raw?.backupCodes) ? raw.backupCodes.length : Number(raw?.backupCodesRemaining || 0),
        });
    };
const setupTwoFactorHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Silakan login terlebih dahulu untuk mengatur 2FA.' });
        }
        const body = req.body || {};
        const email = String(body.email || req.principal?.email || 'user@anticeil.com').trim().replace(/\s+/g, '');
        const secret = __engineCtx.generateBase32Secret(16);
        const existing = await __engineCtx.kvGet(`user_2fa_status_${userId}`, {});
        await __engineCtx.kvSet(`user_2fa_status_${userId}`, {
            ...(existing && typeof existing === 'object' ? existing : {}),
            pendingSecret: secret,
            pendingCreatedAt: new Date().toISOString(),
        });
        const otpauthUrl = `otpauth://totp/Anticeil:${encodeURIComponent(email)}?secret=${secret}&issuer=Anticeil&algorithm=SHA1&digits=6&period=30`;
        return reply.send({ secret, otpauthUrl });
    };
const enableTwoFactorHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const body = req.body || {};
        const existing = await __engineCtx.kvGet(`user_2fa_status_${userId}`, {});
        const secret = String(existing?.pendingSecret || '').trim().toUpperCase();
        const code = String(body.code || '').replace(/\s+/g, '');
        if (!secret) {
            return reply.status(400).send({ error: 'TOTP_SECRET_MISSING', message: 'Sesi setup 2FA tidak ditemukan. Ulangi setup 2FA.' });
        }
        if (!__engineCtx.verifyTotpCode(secret, code, 1)) {
            return reply.status(400).send({ error: 'INVALID_TOTP_CODE', message: 'Kode TOTP 6 digit tidak valid atau sudah kedaluwarsa.' });
        }
        const backupCodes = generateSecureBackupCodes(8);
        const state = {
            isEnabled: true,
            secret,
            enabledAt: new Date().toISOString(),
            hasBackupCodes: true,
            backupCodesRemaining: backupCodes.length,
            backupCodes,
        };
        await __engineCtx.kvSet(`user_2fa_status_${userId}`, state);
        return reply.send({
            success: true,
            isEnabled: true,
            enabledAt: state.enabledAt,
            hasBackupCodes: true,
            backupCodesRemaining: backupCodes.length,
            backupCodes,
        });
    };
const disableTwoFactorHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const state = {
            isEnabled: false,
            enabledAt: null,
            hasBackupCodes: false,
            backupCodesRemaining: 0,
            backupCodes: [],
        };
        await __engineCtx.kvSet(`user_2fa_status_${userId}`, state);
        return reply.send({ success: true, isEnabled: false, enabledAt: null, hasBackupCodes: false, backupCodesRemaining: 0 });
    };
const getBackupCodesHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const existing = await __engineCtx.kvGet(`user_2fa_status_${userId}`, null);
        if (!existing?.isEnabled) {
            return reply.status(400).send({ error: 'TWO_FACTOR_NOT_ENABLED', message: '2FA belum aktif pada akun ini.' });
        }
        return reply.send({ backupCodes: Array.isArray(existing.backupCodes) ? existing.backupCodes : [] });
    };
const regenerateBackupCodesHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const existing = await __engineCtx.kvGet(`user_2fa_status_${userId}`, null);
        if (!existing?.isEnabled) {
            return reply.status(400).send({ error: 'TWO_FACTOR_NOT_ENABLED', message: 'Aktifkan 2FA terlebih dahulu sebelum membuat kode cadangan.' });
        }
        const backupCodes = generateSecureBackupCodes(8);
        const nextState = {
            ...existing,
            hasBackupCodes: true,
            backupCodesRemaining: backupCodes.length,
            backupCodesUpdatedAt: new Date().toISOString(),
            backupCodes,
        };
        await __engineCtx.kvSet(`user_2fa_status_${userId}`, nextState);
        return reply.send({ success: true, backupCodes, backupCodesRemaining: backupCodes.length });
    };
async function loadUserConnectors(userId) {
        const key = `community_connectors_${userId}`;
        let list = await __engineCtx.kvGet(key, null);
        if (!Array.isArray(list)) {
            const legacy = await __engineCtx.kvGet(`community_connections_${userId}`, []);
            list = Array.isArray(legacy) ? legacy : [];
        }
        const oauthConn = await __engineCtx.kvGet(`github_connector_${userId}`, null);
        if (oauthConn && oauthConn.accessToken && oauthConn.login) {
            const hasOAuthGithub = list.some(c => c && c.platformId === 'github' && c.oauthConnected);
            if (!hasOAuthGithub) {
                const synced = {
                    id: `conn_github_${userId}`,
                    platformId: 'github',
                    platformName: 'GitHub',
                    icon: 'github',
                    accountName: oauthConn.login,
                    displayName: oauthConn.name || oauthConn.login,
                    profileUrl: oauthConn.htmlUrl || `https://github.com/${oauthConn.login}`,
                    avatarUrl: oauthConn.avatarUrl || null,
                    bio: oauthConn.bio || null,
                    publicRepos: oauthConn.publicRepos,
                    displayOnProfile: true,
                    displayStatus: true,
                    verified: true,
                    oauthConnected: true,
                    connectedAt: oauthConn.connectedAt || new Date().toISOString(),
                };
                list = [synced, ...list.filter(c => c && c.platformId !== 'github')];
                await __engineCtx.kvSet(key, list);
            }
        }
        return list;
    }
const getConnectorsHandler = async (req, reply) => {
        const userId = __engineCtx.getReqUserId(req);
        if (!userId || userId === 'default-user') return reply.send([]);
        const list = await loadUserConnectors(userId);
        return reply.send(Array.isArray(list) ? list : []);
    };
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
        const list = await loadUserConnectors(userId);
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
        const list = await loadUserConnectors(userId);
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
        const list = await loadUserConnectors(userId);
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

        app.get(`${dp}/v1/community/connectors`, getConnectorsHandler);
        app.post(`${dp}/v1/community/connectors`, createConnectorHandler);
        app.put(`${dp}/v1/community/connectors/:id`, updateConnectorHandler);
        app.delete(`${dp}/v1/community/connectors/:id`, deleteConnectorHandler);

        app.get(`${dp}/v1/community/connections`, getConnectorsHandler);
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

        app.get(`${dp}/v1/users/me/sessions`, getUserSessionsHandler);
        app.delete(`${dp}/v1/users/me/sessions/:id`, deleteUserSessionHandler);
        app.post(`${dp}/v1/users/me/sessions/revoke-others`, revokeOtherSessionsHandler);
        app.get(`${dp}/v1/users/me/2fa/status`, getTwoFactorStatusHandler);
        app.post(`${dp}/v1/users/me/2fa/setup`, setupTwoFactorHandler);
        app.post(`${dp}/v1/users/me/2fa/enable`, enableTwoFactorHandler);
        app.post(`${dp}/v1/users/me/2fa/disable`, disableTwoFactorHandler);
        app.get(`${dp}/v1/users/me/2fa/backup-codes`, getBackupCodesHandler);
        app.post(`${dp}/v1/users/me/2fa/backup-codes/regenerate`, regenerateBackupCodesHandler);
    }
    Object.assign(__engineCtx, { loadUserConnectors });
}

module.exports = { registerChunk031 };
