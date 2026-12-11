"use strict";
const crypto = require("crypto");

function registerChunk042(app, __engineCtx) {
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
        const secret = generateBase32Secret(16);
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
        if (!verifyTotpCode(secret, code, 1)) {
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
    Object.assign(__engineCtx, { getUserSessionsHandler, deleteUserSessionHandler, revokeOtherSessionsHandler, getTwoFactorStatusHandler, setupTwoFactorHandler, enableTwoFactorHandler, disableTwoFactorHandler, getBackupCodesHandler, regenerateBackupCodesHandler, loadUserConnectors, getConnectorsHandler });
}

module.exports = { registerChunk042 };
