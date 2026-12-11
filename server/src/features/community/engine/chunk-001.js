"use strict";
const crypto = require("crypto");
const { getDbAdapter, sharedMemoryKv } = require("../../../infrastructure/db");
const { syncMediaPauseStates } = require("../../media/retention.service");
const { maybeSyncExpiredBoostsThrottled, evaluateBoostReset } = require(".././boost-reset.service");

function registerChunk001(app, __engineCtx) {
const isAnimatedGifMedia = (val) => {
        if (!val || typeof val !== 'string') return false;
        const clean = val.trim().toLowerCase();
        const pathOnly = clean.split('?')[0].split('#')[0];
        return (
            clean.startsWith('data:image/gif') ||
            clean.startsWith('data:image/apng') ||
            pathOnly.endsWith('.gif') ||
            pathOnly.endsWith('.apng')
        );
    };
const registeredMethods = new Set();
const skippedFragments = ['/mayar-checkout', '/mayar-verify', '/mayar-webhook', '/livekit-token', '/connectors/github/'];
const registerWithDualPrefix = (methodName, origFn, url, args) => {
        if (!origFn || typeof url !== 'string') return app;
        if (skippedFragments.some((f) => url.includes(f))) return app;
        const targets = url.startsWith('/v1/')
            ? [url, '/api' + url]
            : url.startsWith('/api/v1/')
              ? [url, url.slice(4)]
              : [url];
        for (const targetUrl of targets) {
            const key = methodName + ':' + targetUrl;
            if (registeredMethods.has(key)) continue;
            if (methodName !== 'ALL' && typeof app.hasRoute === 'function') {
                try {
                    if (app.hasRoute({ method: methodName, url: targetUrl })) {
                        registeredMethods.add(key);
                        continue;
                    }
                } catch {}
            } else if (methodName === 'ALL' && typeof app.hasRoute === 'function') {
                try {
                    if (app.hasRoute({ method: 'POST', url: targetUrl }) || app.hasRoute({ method: 'GET', url: targetUrl })) {
                        registeredMethods.add(key);
                        continue;
                    }
                } catch {}
            }
            registeredMethods.add(key);
            origFn(targetUrl, ...args);
        }
        return app;
    };
const origGet = app.get ? app.get.bind(app) : null;
const origPost = app.post ? app.post.bind(app) : null;
const origPut = app.put ? app.put.bind(app) : null;
const origPatch = app.patch ? app.patch.bind(app) : null;
const origDelete = app.delete ? app.delete.bind(app) : null;
const origAll = app.all ? app.all.bind(app) : null;
if (origGet) app.get = (url, ...args) => registerWithDualPrefix('GET', origGet, url, args);
if (origPost) app.post = (url, ...args) => registerWithDualPrefix('POST', origPost, url, args);
if (origPut) app.put = (url, ...args) => registerWithDualPrefix('PUT', origPut, url, args);
if (origPatch) app.patch = (url, ...args) => registerWithDualPrefix('PATCH', origPatch, url, args);
if (origDelete) app.delete = (url, ...args) => registerWithDualPrefix('DELETE', origDelete, url, args);
if (origAll) app.all = (url, ...args) => registerWithDualPrefix('ALL', origAll, url, args);
__engineCtx.dbReady = false;
const memoryChannels = [];
const memoryMessages = {};
const members = [];
const memoryHubs = [];
const memoryBoosters = {};
const memoryHubMembers = {};
const memoryRoles = {};
const memoryInvites = {};
const memoryBans = {};
const memoryAuditLog = {};
const memorySounds = {};
const memoryEmojis = {};
const memoryStickers = {};
const activeCallRooms = {};
const activeCallActivities = {};
const userPresenceMap = {};
const VALID_PRESENCE_VALUES = new Set(['online', 'idle', 'dnd', 'invisible', 'offline']);
function resolvePublicPresenceStatus(targetUserId, viewerUserId) {
        if (!targetUserId) return 'online';
        const entry = userPresenceMap[targetUserId];
        const raw = entry && typeof entry.status === 'string' ? entry.status : 'online';
        if (viewerUserId && String(viewerUserId) === String(targetUserId)) {
            return raw;
        }
        return raw === 'invisible' ? 'offline' : raw;
    }
async function setUserPresenceStatus(ds, userId, rawStatus, customText) {
        if (!userId || userId === 'default-user') return null;
        const normalized = VALID_PRESENCE_VALUES.has(String(rawStatus || '').toLowerCase())
            ? String(rawStatus).toLowerCase()
            : 'online';
        const nowIso = new Date().toISOString();
        userPresenceMap[userId] = {
            status: normalized,
            customText: typeof customText === 'string' ? customText.slice(0, 140) : (userPresenceMap[userId]?.customText || ''),
            updatedAt: nowIso,
        };
        await __engineCtx.kvSet('user_presence_map_kv', userPresenceMap).catch(() => {});
        const publicStatus = normalized === 'invisible' ? 'offline' : normalized;
        const io = __engineCtx.getIOServer();
        if (io) {
            io.emit('COMMUNITY_USER_PRESENCE_CHANGED', {
                userId,
                status: publicStatus,
                updatedAt: nowIso,
            });
        }
        return { userId, status: normalized, publicStatus, updatedAt: nowIso };
    }
function getPlatformId(req) {
        if (req.principal && req.principal.platform && req.principal.platform.id) {
            return req.principal.platform.id;
        }
        try {
            const auth = req.headers && req.headers.authorization;
            if (auth && auth.startsWith('Bearer ')) {
                const parts = auth.substring(7).split('.');
                if (parts.length === 3) {
                    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                    if (payload && payload.platform && payload.platform.id) return payload.platform.id;
                    if (payload && payload.platformId) return payload.platformId;
                }
            }
        } catch (e) {}
        return null;
    }
async function resolvePlatformId(req, ds) {
        if (req?.body?.platformId) return req.body.platformId;
        if (req?.query?.platformId) return req.query.platformId;
        if (req?.headers?.['x-platform-id']) return req.headers['x-platform-id'];
        const fromToken = getPlatformId(req);
        if (fromToken) return fromToken;
        if (ds) {
            try {
                const rows = await ds.query('SELECT id FROM "platform" LIMIT 1');
                if (rows && rows[0] && rows[0].id) return rows[0].id;
                const ch = await ds.query('SELECT platform_id FROM anticeil_community_channels WHERE platform_id IS NOT NULL LIMIT 1');
                if (ch && ch[0] && ch[0].platform_id) return ch[0].platform_id;
            } catch (e) {}
        }
        return 'anticeil-platform';
    }
async function getDb() {
        try {
            return getDbAdapter();
        } catch (e) {
            return null;
        }
    }
const RESERVED_INVITE_CODES = new Set(['anticeil', 'knnnljffm']);
const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomInviteCode(length = 8) {
        const bytes = crypto.randomBytes(length);
        let out = '';
        for (let i = 0; i < length; i++) {
            out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
        }
        return out;
    }
async function isInviteCodeTaken(ds, code, excludeHubId = null) {
        const lower = String(code || '').trim().toLowerCase();
        if (!lower || RESERVED_INVITE_CODES.has(lower)) return true;

        if (memoryHubs.some(h =>
            h && h.id !== 'anticeil' && h.id !== excludeHubId &&
            (String(h.inviteCode || '').toLowerCase() === lower || String(h.customInviteVanity || '').toLowerCase() === lower)
        )) {
            return true;
        }
        for (const list of Object.values(memoryInvites)) {
            if (Array.isArray(list) && list.some(i => String(i?.code || '').toLowerCase() === lower)) {
                return true;
            }
        }
        if (ds && __engineCtx.dbReady) {
            try {
                const hubHit = await ds.query(
                    `SELECT 1 FROM anticeil_community_hubs
                     WHERE id != 'anticeil' AND ($2::text IS NULL OR id != $2)
                       AND (LOWER(invite_code) = $1 OR LOWER(custom_invite_vanity) = $1)
                     LIMIT 1`,
                    [lower, excludeHubId]
                );
                if (hubHit && hubHit.length > 0) return true;
                const invHit = await ds.query(
                    'SELECT 1 FROM anticeil_community_invites WHERE LOWER(code) = $1 LIMIT 1',
                    [lower]
                );
                if (invHit && invHit.length > 0) return true;
            } catch {}
        }
        return false;
    }
async function generateUniqueInviteCode(ds, takenExtra = null, length = 8) {
        for (let attempt = 0; attempt < 32; attempt++) {
            const candidate = randomInviteCode(length);
            const lower = candidate.toLowerCase();
            if (takenExtra && takenExtra.has(lower)) continue;
            if (await isInviteCodeTaken(ds, candidate)) continue;
            if (takenExtra) takenExtra.add(lower);
            return candidate;
        }
        const fallback = `${randomInviteCode(6)}${Date.now().toString(36).slice(-2).toUpperCase()}`;
        if (takenExtra) takenExtra.add(fallback.toLowerCase());
        return fallback;
    }
async function getColonyInvitePauseState(ds, hubId, hubRow = null) {
        const key = `colony_security_pause_${hubId}`;
        let pauseState = sharedMemoryKv.get(key) || null;
        if (ds) {
            try {
                const rows = await ds.query('SELECT value FROM anticeil_key_value WHERE key = $1 LIMIT 1', [key]);
                if (rows && rows[0]?.value != null) {
                    pauseState = typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value;
                }
            } catch {}
        }
        if (pauseState?.isPaused) {
            const expiresMs = pauseState.pausedUntil ? new Date(pauseState.pausedUntil).getTime() : NaN;
            if (!pauseState.pausedUntil || Number.isNaN(expiresMs) || Date.now() < expiresMs) {
                return {
                    paused: true,
                    reason: 'Tautan undangan colony sedang dijeda sementara oleh admin.',
                };
            }
        }
        let safetyRaw = hubRow?.safety_settings;
        if (!safetyRaw && ds) {
            try {
                const sRows = await ds.query('SELECT safety_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                safetyRaw = sRows?.[0]?.safety_settings;
            } catch {}
        }
        if (safetyRaw) {
            try {
                const safety = typeof safetyRaw === 'string' ? JSON.parse(safetyRaw) : safetyRaw;
                if (safety?.raidProtection?.autoPauseInvites) {
                    return {
                        paused: true,
                        reason: 'Tautan undangan colony sedang dijeda karena proteksi Anti-Raid aktif.',
                    };
                }
            } catch {}
        }
        return { paused: false, reason: null };
    }
function syncMemoryHubBoosts(hubId, now = new Date()) {
        if (!hubId) return null;
        const grants = memoryBoosters[hubId] || [];
        const evaluated = evaluateBoostReset(grants, now);
        memoryBoosters[hubId] = evaluated.activeRecords;
        const idx = memoryHubs.findIndex(h => h.id === hubId);
        if (idx >= 0) {
            const prevCount = Number(memoryHubs[idx].boostsCount || 0);
            const prevTier = Number(memoryHubs[idx].boostTier || 0);
            memoryHubs[idx].boostsCount = evaluated.activeBoostsCount;
            memoryHubs[idx].boostTier = evaluated.activeBoostTier;
            if ((prevCount !== evaluated.activeBoostsCount || prevTier !== evaluated.activeBoostTier) && app.io) {
                app.io.emit('COMMUNITY_SERVER_BOOSTED', {
                    id: hubId,
                    boostsCount: evaluated.activeBoostsCount,
                    boostTier: evaluated.activeBoostTier,
                    previousTier: prevTier,
                    reason: 'monthly_reset',
                });
            }
        }
        return evaluated;
    }
async function resolveInviteTarget(ds, rawCode) {
        const cleanCode = String(rawCode || '').trim();
        const lower = cleanCode.toLowerCase();
        if (!lower || RESERVED_INVITE_CODES.has(lower)) return null;

        if (ds && __engineCtx.dbReady) {
            await maybeSyncExpiredBoostsThrottled({
                io: app.io,
                onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
            }).catch(() => {});
            const invRows = await ds.query(
                'SELECT * FROM anticeil_community_invites WHERE LOWER(code) = $1 LIMIT 1',
                [lower]
            );
            if (invRows && invRows[0]) {
                const inv = invRows[0];
                const hRows = await ds.query(
                    "SELECT * FROM anticeil_community_hubs WHERE id = $1 AND id != 'anticeil' LIMIT 1",
                    [inv.hub_id]
                );
                if (hRows && hRows[0]) {
                    return { kind: 'custom', invite: inv, hub: hRows[0] };
                }
            }
            const hRows = await ds.query(
                `SELECT * FROM anticeil_community_hubs
                 WHERE id != 'anticeil'
                   AND (LOWER(invite_code) = $1
                        OR (COALESCE(boost_tier, 0) >= 3 AND LOWER(custom_invite_vanity) = $1))
                 LIMIT 1`,
                [lower]
            );
            if (hRows && hRows[0]) {
                const h = hRows[0];
                const isVanity = Boolean(
                    Number(h.boost_tier || 0) >= 3 &&
                    h.custom_invite_vanity &&
                    String(h.custom_invite_vanity).toLowerCase() === lower &&
                    String(h.invite_code || '').toLowerCase() !== lower
                );
                return { kind: isVanity ? 'vanity' : 'primary', invite: null, hub: h };
            }
            return null;
        }

        for (const [hubId, list] of Object.entries(memoryInvites)) {
            if (!Array.isArray(list)) continue;
            const foundInv = list.find(i => String(i?.code || '').toLowerCase() === lower);
            if (foundInv) {
                const memHub = memoryHubs.find(h => h.id === hubId && h.id !== 'anticeil');
                if (memHub) return { kind: 'custom', invite: foundInv, hub: memHub };
            }
        }
        const memHub = memoryHubs.find(
            h => h.id !== 'anticeil' && (
                String(h.inviteCode || '').toLowerCase() === lower ||
                (Number(h.boostTier || 0) >= 3 && String(h.customInviteVanity || '').toLowerCase() === lower)
            )
        );
        if (memHub) {
            return { kind: 'primary', invite: null, hub: memHub };
        }
        return null;
    }
    Object.assign(__engineCtx, { isAnimatedGifMedia, memoryChannels, memoryMessages, memoryHubs, memoryBoosters, memoryHubMembers, memoryRoles, memoryInvites, memoryBans, memoryAuditLog, memorySounds, memoryEmojis, memoryStickers, activeCallRooms, activeCallActivities, userPresenceMap, resolvePublicPresenceStatus, setUserPresenceStatus, resolvePlatformId, getDb, RESERVED_INVITE_CODES, isInviteCodeTaken, generateUniqueInviteCode, getColonyInvitePauseState, syncMemoryHubBoosts, resolveInviteTarget });
}

module.exports = { registerChunk001 };
