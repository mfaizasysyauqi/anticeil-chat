"use strict";
const { normalizeCreatorChannel, verifyCreatorChannelPublic } = require(".././integrations.service");

function registerChunk050(app, __engineCtx) {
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
        const backupCodes = __engineCtx.generateSecureBackupCodes(8);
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
        const backupCodes = __engineCtx.generateSecureBackupCodes(8);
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
    Object.assign(__engineCtx, { deleteUserSessionHandler, revokeOtherSessionsHandler, getTwoFactorStatusHandler, setupTwoFactorHandler, enableTwoFactorHandler, disableTwoFactorHandler, getBackupCodesHandler, regenerateBackupCodesHandler, loadUserConnectors, getConnectorsHandler, createConnectorHandler, updateConnectorHandler, deleteConnectorHandler, directPrefixes });
}

module.exports = { registerChunk050 };
