"use strict";
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { env } = require("../../config/env");
const {
    getDbAdapter,
    sharedMemoryKv,
    getReqUserId: verifiedGetReqUserId,
    decodePrincipalFromHeader: verifiedDecodePrincipal,
    isOfficialPlatformAdmin,
    assertSafeExternalHttpUrl,
} = require("../../infrastructure/db");
const {
    BUILTIN_SHOP_CATALOG,
    isDewOnlyShopItem,
    getEffectiveUserPlan,
    getMaxMessageCharsForPlan,
    loadUserDewBalance,
    creditPaidDew,
    creditSeasonalDew,
    spendShopDew,
    spendPaidDew,
} = require("../billing/order.service");
const { runEnterpriseDomainCapture } = require("../auth/auth.service");
const { registerMessageMediaAttachments, enrichMessagesWithRetention, syncMediaPauseStates } = require("../media/retention.service");
const {
    checkFamilySpendingCap,
    notifyGuardiansOfTeenPurchase,
    clampUserSettingsWithFamilySafeguards,
} = require("../family/family.service");
const {
    DEFAULT_PERMISSIONS_SETTINGS,
    DEFAULT_PRIVACY_SETTINGS,
    DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
    syncPrivacyAndPermissions,
    loadUserFullSettings,
    loadUserPermissions,
    evaluateRelationship,
    classifyMessageSensitivity,
    extractDmPeerId,
    evaluateFriendRequestPermission,
    evaluateDirectMessagePolicy,
    enforceMessageRequestCreatePolicy,
    kvGetFriends,
    kvAddFriendPair,
    kvGetFriendRequests,
    kvSaveFriendRequests,
    kvGetMessageRequests,
    kvSaveMessageRequests,
    kvMarkDmAccepted,
} = require("../users/permissions.service");
const {
    computeBoostTier,
    addCalendarMonthsUTC,
    ensureBoostLedgerSchema,
    recordBoostGrant,
    syncExpiredColonyBoosts,
    maybeSyncExpiredBoostsThrottled,
    getColonyBoostStatus,
    evaluateBoostReset,
} = require("./boost-reset.service");
const { getUserBadgesSummary } = require("../badges/badges.service");
const {
    registerCommunityRuntimeContext,
    listColonyWebhooks,
    listMyWebhooks,
    createColonyWebhook,
    updateColonyWebhook,
    regenerateWebhookToken,
    deleteColonyWebhook,
    preparePublicWebhookIngest,
    deliverFollowedChannelCrossposts,
    saveCreatorIntegration,
    syncCreatorIntegration,
    announceCreatorLiveTest,
    disconnectCreatorIntegration,
    normalizeCreatorChannel,
    verifyCreatorChannelPublic,
} = require("./integrations.service");
const {
    DEFAULT_NOTIFICATION_SETTINGS,
    getChannelNotificationPref,
    setChannelNotificationPref,
    getColonyNotificationPref,
    setColonyNotificationPref,
    dispatchUserNotifications,
    listUserNotifications,
    markUserNotificationRead,
    markAllUserNotificationsRead,
    emitFriendActivityNotifications,
    resolveActorIdentity,
    buildHubUpdateChanges,
    recordColonyAuditLog,
    queryColonyAuditLogs,
} = require("./notifications-audit.service");
const {
    DEFAULT_COLONY_SAFETY,
    normalizeSafetySettings,
    buildSafetyUpdateChanges,
    loadColonySafetyContext,
    isUserBannedFromHub,
    getActiveMemberTimeout,
    listActiveHubTimeouts,
    setMemberTimeoutInHub,
    assertColonyModerationPermission,
    evaluateColonySafetyContent,
    evaluateJoinRaidAndChallenge,
    deleteUserMessagesInHub,
    emitColonySafetyIncident,
    registerModerationRuntimeContext,
    verifyChannelAccess,
} = require("./moderation.service");
const {
    hydrateCommunityMemoryFromKv,
    persistCoreStoreKv,
    listThreadsKv,
    createThreadKv,
    listThreadMessagesKv,
    appendThreadMessageKv,
    getTemplateKv,
    upsertTemplateKv,
    deleteTemplateKv,
    listApplicationsKv,
    upsertApplicationKv,
    getBlockedUsersKv,
    setBlockedUserKv,
    removeFriendPairKv,
    listServerInvitesKv,
    addServerInviteKv,
    updateServerInviteStatusKv,
    listCollectionKv,
    upsertCollectionKv,
    deleteCollectionKv,
    buildOfflineUserRecord,
    listOfflineUsers,
    buildOfflineColonyMembers,
    buildRealOfflineStatsAndInsights,
} = require("./kv-parity.service");

async function setupCommunityApi(app) {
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
    // Guard against duplicate routes and automatically mirror /v1/* <-> /api/v1/*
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
    let dbReady = false;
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
        await kvSet('user_presence_map_kv', userPresenceMap).catch(() => {});
        const publicStatus = normalized === 'invisible' ? 'offline' : normalized;
        const io = getIOServer();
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
        if (ds && dbReady) {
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

        if (ds && dbReady) {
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

    function formatHubSummary(h, membersCount = 1, role = 'member') {
        const parseJsonField = (val, fallback) => {
            if (val === undefined || val === null) return fallback;
            if (typeof val !== 'string') return val;
            try { return JSON.parse(val); } catch { return fallback; }
        };
        const isPublic = h.is_public !== undefined ? h.is_public !== false : h.isPublic !== false;
        const boostTier = Number(h.boost_tier ?? h.boostTier ?? 0);
        const serverBanner = h.server_banner_url ?? h.serverBannerUrl ?? null;
        const profileBanner = h.banner_url ?? h.bannerUrl ?? null;
        return {
            id: h.id,
            name: h.name,
            iconType: h.icon_type || h.iconType || 'code',
            initials: h.initials || (h.name || 'SV').slice(0, 2).toUpperCase(),
            description: h.description || '',
            inviteCode: h.invite_code ?? h.inviteCode ?? null,
            customInviteVanity: h.custom_invite_vanity ?? h.customInviteVanity ?? null,
            color: h.color || 'bg-indigo-600',
            iconUrl: h.icon_url ?? h.iconUrl ?? null,
            serverBannerUrl: serverBanner,
            bannerUrl: profileBanner,
            inviteBackgroundUrl: h.invite_background_url ?? h.inviteBackgroundUrl ?? null,
            showBoostProgressBar: h.show_boost_progress_bar !== undefined
                ? Boolean(h.show_boost_progress_bar)
                : Boolean(h.showBoostProgressBar),
            ownerId: h.owner_id ?? h.ownerId ?? null,
            isPublic,
            visibility: h.visibility || (isPublic ? 'public' : 'private'),
            tags: parseJsonField(h.tags, ['komunitas']),
            emojis: parseJsonField(h.emojis, []),
            stickers: parseJsonField(h.stickers, undefined),
            sounds: parseJsonField(h.sounds, undefined),
            boostsCount: Number(h.boosts_count ?? h.boostsCount ?? 0),
            boostTier,
            verified: boostTier >= 1 || (Array.isArray(h.tags) && h.tags.includes('verified')),
            role,
            membersCount,
            onlineCount: membersCount,
            engagementSettings: parseJsonField(h.engagement_settings ?? h.engagementSettings, undefined),
            communitySettings: parseJsonField(h.community_settings ?? h.communitySettings, undefined),
            onboarding: parseJsonField(h.onboarding, { enabled: false }),
            safetySettings: parseJsonField(h.safety_settings ?? h.safetySettings, undefined),
            serverTag: parseJsonField(h.server_tag ?? h.serverTag, undefined),
            accessSettings: parseJsonField(h.access_settings ?? h.accessSettings, undefined),
            installedApps: parseJsonField(h.installed_apps ?? h.installedApps, []),
            templateSettings: parseJsonField(h.template_settings ?? h.templateSettings, undefined),
            integrations: parseJsonField(h.integrations, undefined),
            tier: h.tier || 'free',
            ssoEnabled: Boolean(h.sso_enabled ?? h.ssoEnabled ?? false),
            ssoProvider: h.sso_provider ?? h.ssoProvider ?? undefined,
            allowedEmailDomains: parseJsonField(h.allowed_email_domains ?? h.allowedEmailDomains, undefined),
            defaultChannelId: h.default_channel_id ?? h.defaultChannelId ?? undefined,
            domainVerificationToken: h.domain_verification_token ?? h.domainVerificationToken ?? undefined,
            domainVerified: Boolean(h.domain_verified ?? h.domainVerified ?? false),
            ssoEnforced: Boolean(h.sso_enforced ?? h.ssoEnforced ?? false),
        };
    }

    const DEFAULT_HUB_ENGAGEMENT = {
        sendWelcomeMessage: true,
        replyWelcomeSticker: true,
        sendBoostMessage: true,
        sendSetupTips: true,
        systemChannelId: '',
        activityFeedEnabled: true,
        defaultNotifications: 'all',
        afkChannelId: null,
        afkTimeout: 300,
        widgetEnabled: false,
    };

    const WELCOME_SYSTEM_TEMPLATES = [
        'Selamat datang, {user}! Semoga betah di {colony}.',
        '{user} baru saja bergabung ke {colony}. Yuk sapa!',
        'Hore! {user} telah mendarat di {colony}.',
        'A wild {user} appeared di {colony}!',
        'Senang sekali melihatmu di {colony}, {user}!',
    ];

    function normalizeEngagementSettings(raw) {
        const parsed = typeof raw === 'string'
            ? (() => { try { return JSON.parse(raw); } catch { return {}; } })()
            : (raw && typeof raw === 'object' ? raw : {});
        return {
            ...DEFAULT_HUB_ENGAGEMENT,
            ...parsed,
            sendWelcomeMessage: parsed.sendWelcomeMessage !== false,
            replyWelcomeSticker: parsed.replyWelcomeSticker !== false,
            sendBoostMessage: parsed.sendBoostMessage !== false,
            sendSetupTips: parsed.sendSetupTips !== false,
            activityFeedEnabled: parsed.activityFeedEnabled !== false,
            defaultNotifications: parsed.defaultNotifications === 'mentions' ? 'mentions' : 'all',
            afkTimeout: Number(parsed.afkTimeout) > 0 ? Number(parsed.afkTimeout) : 300,
            widgetEnabled: Boolean(parsed.widgetEnabled),
        };
    }

    async function loadHubRecordById(ds, hubId) {
        if (!hubId) return null;
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                if (rows?.[0]) return formatHubSummary(rows[0], 1, 'member');
            } catch {}
        }
        return memoryHubs.find((h) => h && h.id === hubId) || null;
    }

    async function resolveHubSystemChannelId(ds, hub, eng) {
        if (!hub?.id) return null;
        const candidateId = eng?.systemChannelId || hub.defaultChannelId || '';
        if (ds && dbReady) {
            try {
                const chRows = await ds.query(
                    `SELECT id, type FROM anticeil_community_channels
                     WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)
                     ORDER BY created_at ASC`,
                    [hub.id]
                );
                const textChs = (chRows || []).filter((c) => !c.type || c.type === 'text' || c.type === 'forum');
                if (candidateId && textChs.some((c) => c.id === candidateId)) return candidateId;
                return textChs[0]?.id || null;
            } catch {}
        }
        const memChs = (memoryChannels || []).filter(
            (c) => (c.hubId === hub.id || c.colonyId === hub.id) && !c.isDirectMessage && (!c.type || c.type === 'text' || c.type === 'forum')
        );
        if (candidateId && memChs.some((c) => c.id === candidateId)) return candidateId;
        return memChs[0]?.id || null;
    }

    async function dispatchColonySystemMessage(ds, params) {
        const {
            hub: inputHub,
            hubId: inputHubId,
            kind,
            actorId = 'system',
            actorName = 'Anggota',
            actorAvatar = null,
            boostsCount = null,
            boostTier = null,
            explicitChannelId = null,
            force = false,
        } = params || {};

        const hub = inputHub?.id ? inputHub : await loadHubRecordById(ds, inputHubId);
        if (!hub || hub.id === 'anticeil') return null;
        const eng = normalizeEngagementSettings(hub.engagementSettings || hub.engagement_settings);

        if (!force) {
            if (kind === 'welcome' && !eng.sendWelcomeMessage) return null;
            if (kind === 'boost' && !eng.sendBoostMessage) return null;
            if (kind === 'tips' && !eng.sendSetupTips) return null;
        }

        const channelId = explicitChannelId || await resolveHubSystemChannelId(ds, hub, eng);
        if (!channelId) return null;

        let content = '';
        let systemData = {
            kind,
            colonyId: hub.id,
            colonyName: hub.name,
        };

        if (kind === 'welcome') {
            const tpl = WELCOME_SYSTEM_TEMPLATES[Math.floor(Math.random() * WELCOME_SYSTEM_TEMPLATES.length)];
            content = tpl
                .replace(/\{user\}/g, actorName || 'Anggota Baru')
                .replace(/\{colony\}/g, hub.name || 'Colony');
            systemData = {
                ...systemData,
                replyWelcomeSticker: eng.replyWelcomeSticker !== false,
                targetUserId: actorId,
                targetUserName: actorName,
                targetUserAvatar: actorAvatar,
            };
        } else if (kind === 'boost') {
            content = `${actorName} baru saja melakukan Boost pada ${hub.name}! 🎉 (Total: ${Number(boostsCount || hub.boostsCount || 1)} Boost • Level ${Number(boostTier ?? hub.boostTier ?? 0)})`;
            systemData = {
                ...systemData,
                targetUserId: actorId,
                targetUserName: actorName,
                targetUserAvatar: actorAvatar,
                boostsCount: Number(boostsCount || hub.boostsCount || 1),
                boostTier: Number(boostTier ?? hub.boostTier ?? 0),
            };
        } else if (kind === 'tips') {
            content = `Selamat datang di ${hub.name}! Berikut beberapa tips cepat untuk menyiapkan colony Anda agar langsung aktif.`;
            systemData = {
                ...systemData,
                tips: [
                    { id: 'invite', label: 'Undang teman ke colony ini' },
                    { id: 'icon', label: 'Personalisasi ikon & banner colony' },
                    { id: 'channels', label: 'Atur saluran teks, suara, dan topik' },
                    { id: 'roles', label: 'Buat peran (roles) dan izin anggota' },
                ],
            };
        } else {
            return null;
        }

        const msgId = `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const sysMsg = {
            id: msgId,
            channelId,
            senderId: actorId || 'system',
            senderName: actorName || 'Anticeil System',
            senderEmail: 'system@anticeil.com',
            senderAvatar: actorAvatar || null,
            senderRole: 'system',
            content,
            createdAt: new Date().toISOString(),
            attachments: [{ type: 'system_event', url: '', name: `system-${kind}`, systemData }],
            reactions: {},
            replyTo: null,
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
                    [
                        sysMsg.id,
                        sysMsg.channelId,
                        sysMsg.senderId,
                        sysMsg.senderName,
                        sysMsg.senderEmail,
                        sysMsg.senderAvatar,
                        sysMsg.senderRole,
                        sysMsg.content,
                        JSON.stringify(sysMsg.attachments),
                        JSON.stringify(sysMsg.reactions),
                        sysMsg.createdAt,
                        null,
                    ]
                );
            } catch {}
        }
        if (!memoryMessages[channelId]) memoryMessages[channelId] = [];
        memoryMessages[channelId].push(sysMsg);
        await persistCoreStoreKv('messages', memoryMessages);

        if (app.io) {
            app.io.emit('COMMUNITY_CHAT_MESSAGE', sysMsg);
        }
        return sysMsg;
    }

    async function ensureKvHydrated() {
        await hydrateCommunityMemoryFromKv({
            memoryHubs,
            memoryChannels,
            memoryMessages,
            memoryRoles,
            memoryInvites,
            memoryBans,
            memoryHubMembers,
            memorySounds,
            memoryStickers,
            memoryChannelReads,
        });
    }

    async function ensureTables() {
        await ensureKvHydrated();
        if (dbReady) return;
        const ds = await getDb();
        if (!ds) return;
        try {
            await ds.query(`
                CREATE TABLE IF NOT EXISTS anticeil_community_channels (
                    id VARCHAR(128) PRIMARY KEY,
                    name VARCHAR(128) NOT NULL,
                    description TEXT DEFAULT '',
                    category VARCHAR(64) DEFAULT 'CHANNELS',
                    hub_id VARCHAR(64) DEFAULT 'anticeil',
                    is_direct_message BOOLEAN DEFAULT FALSE,
                    dm_user_id VARCHAR(128),
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_messages (
                    id VARCHAR(128) PRIMARY KEY,
                    channel_id VARCHAR(128) NOT NULL,
                    sender_id VARCHAR(128) NOT NULL,
                    sender_name VARCHAR(256) NOT NULL,
                    sender_email VARCHAR(256) NOT NULL,
                    sender_avatar TEXT,
                    sender_role VARCHAR(64) DEFAULT 'member',
                    content TEXT NOT NULL,
                    attachments TEXT DEFAULT '[]',
                    reactions TEXT DEFAULT '{}',
                    super_reactions TEXT DEFAULT '{}',
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
                    id VARCHAR(128) PRIMARY KEY,
                    name VARCHAR(128) NOT NULL,
                    description TEXT DEFAULT '',
                    icon_type VARCHAR(64) DEFAULT 'code',
                    initials VARCHAR(16) DEFAULT 'SV',
                    icon_url TEXT,
                    banner_url TEXT,
                    server_banner_url TEXT,
                    invite_code VARCHAR(64),
                    color VARCHAR(64) DEFAULT 'bg-indigo-600',
                    tags TEXT DEFAULT '[]',
                    emojis TEXT DEFAULT '[]',
                    boosts_count INT DEFAULT 0,
                    boost_tier INT DEFAULT 0,
                    platform_id VARCHAR(128),
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_members (
                    id VARCHAR(128) PRIMARY KEY,
                    hub_id VARCHAR(128) NOT NULL,
                    user_id VARCHAR(128) NOT NULL,
                    role VARCHAR(64) DEFAULT 'member',
                    role_label VARCHAR(128) DEFAULT 'Anggota',
                    platform_id VARCHAR(128),
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_roles (
                    id VARCHAR(128) PRIMARY KEY,
                    hub_id VARCHAR(128) NOT NULL,
                    name VARCHAR(128) NOT NULL,
                    color VARCHAR(32) DEFAULT '#6366f1',
                    permissions TEXT DEFAULT '[]',
                    position INT DEFAULT 0,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_invites (
                    id VARCHAR(128) PRIMARY KEY,
                    hub_id VARCHAR(128) NOT NULL,
                    code VARCHAR(64) UNIQUE NOT NULL,
                    inviter_name VARCHAR(256) DEFAULT 'Admin',
                    max_uses INT DEFAULT 0,
                    uses INT DEFAULT 0,
                    expires_at TIMESTAMP WITH TIME ZONE,
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_bans (
                    id VARCHAR(128) PRIMARY KEY,
                    hub_id VARCHAR(128) NOT NULL,
                    user_id VARCHAR(128) NOT NULL,
                    user_name VARCHAR(256),
                    user_email VARCHAR(256),
                    reason TEXT DEFAULT '',
                    banned_by_name VARCHAR(256) DEFAULT 'Admin',
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );

                CREATE TABLE IF NOT EXISTS anticeil_community_audit_log (
                    id VARCHAR(128) PRIMARY KEY,
                    hub_id VARCHAR(128) NOT NULL,
                    action VARCHAR(64) NOT NULL,
                    actor_name VARCHAR(256) DEFAULT 'Admin',
                    target_name VARCHAR(256) DEFAULT '',
                    details TEXT DEFAULT '{}',
                    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                );
            `);

            // Add columns for existing databases
            try {
                await ds.query(`
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS super_reactions TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128);
                    CREATE INDEX IF NOT EXISTS idx_acc_platform ON anticeil_community_channels (platform_id);
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS type VARCHAR(32) DEFAULT 'text';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS category_id VARCHAR(128);
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS category_name VARCHAR(128);
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS permission_overwrites TEXT DEFAULT '[]';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS slowmode INT DEFAULT 0;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS content_visibility VARCHAR(32) DEFAULT 'default';
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS is_announcement BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS default_auto_archive_duration INT DEFAULT 1440;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS user_limit INT DEFAULT 0;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS bitrate INT DEFAULT 64000;
                    ALTER TABLE anticeil_community_channels ADD COLUMN IF NOT EXISTS avatar_url TEXT;
                    UPDATE anticeil_community_channels SET type = 'voice' WHERE (LOWER(name) LIKE '%voice%' OR id LIKE '%voice%') AND (type = 'text' OR type IS NULL);
                    UPDATE anticeil_community_channels SET type = 'forum' WHERE (LOWER(name) LIKE '%forum%' OR LOWER(name) LIKE '%diskusi%' OR id LIKE '%forum%') AND (type = 'text' OR type IS NULL);
                    UPDATE anticeil_community_channels SET type = 'kanban' WHERE (LOWER(name) LIKE '%kanban%' OR id LIKE '%kanban%') AND (type = 'text' OR type IS NULL);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS tags TEXT DEFAULT '[]';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS emojis TEXT DEFAULT '[]';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS stickers TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sounds TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS boosts_count INT DEFAULT 0;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS boost_tier INT DEFAULT 0;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS icon_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS banner_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS server_banner_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS invite_background_url TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS custom_invite_vanity VARCHAR(64);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS show_boost_progress_bar BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS engagement_settings TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS community_settings TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS platform_id VARCHAR(128);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS onboarding TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS safety_settings TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS server_tag TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS access_settings TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS integrations TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS tier VARCHAR(32) DEFAULT 'free';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sso_enabled BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sso_provider VARCHAR(64);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS allowed_email_domains TEXT;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS default_channel_id VARCHAR(128);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS domain_verification_token VARCHAR(256);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS domain_verified BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS sso_enforced BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS owner_id VARCHAR(128);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT true;
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS visibility VARCHAR(32) DEFAULT 'public';
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS hoist BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS mentionable BOOLEAN DEFAULT TRUE;
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS icon TEXT;
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS style VARCHAR(32) DEFAULT 'solid';
                    ALTER TABLE anticeil_community_roles ADD COLUMN IF NOT EXISTS requirements TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS nickname VARCHAR(128);
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS join_method VARCHAR(64) DEFAULT 'Tautan Undangan';
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS communication_disabled_until TIMESTAMP WITH TIME ZONE;
                    ALTER TABLE anticeil_community_members ADD COLUMN IF NOT EXISTS timeout_reason TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_community_applications (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        user_name VARCHAR(256) NOT NULL,
                        user_avatar TEXT,
                        answers TEXT DEFAULT '{}',
                        status VARCHAR(32) DEFAULT 'pending',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    CREATE INDEX IF NOT EXISTS idx_community_applications_hub ON anticeil_community_applications(hub_id);

                    CREATE TABLE IF NOT EXISTS anticeil_community_threads (
                        id VARCHAR(128) PRIMARY KEY,
                        channel_id VARCHAR(128) NOT NULL,
                        name VARCHAR(256) NOT NULL,
                        creator_id VARCHAR(128) NOT NULL,
                        creator_name VARCHAR(256) NOT NULL,
                        creator_avatar TEXT,
                        message_count INT DEFAULT 0,
                        last_message_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_thread_messages (
                        id VARCHAR(128) PRIMARY KEY,
                        thread_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        sender_id VARCHAR(128) NOT NULL,
                        sender_name VARCHAR(256) NOT NULL,
                        sender_avatar TEXT,
                        sender_role VARCHAR(64) DEFAULT 'member',
                        content TEXT NOT NULL,
                        attachments TEXT DEFAULT '[]',
                        reactions TEXT DEFAULT '{}',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_friends (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        friend_id VARCHAR(128) NOT NULL,
                        friend_name VARCHAR(256) NOT NULL,
                        friend_username VARCHAR(128),
                        friend_avatar TEXT,
                        friend_email VARCHAR(256),
                        status VARCHAR(32) DEFAULT 'accepted',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(user_id, friend_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_friend_requests (
                        id VARCHAR(128) PRIMARY KEY,
                        sender_id VARCHAR(128) NOT NULL,
                        sender_name VARCHAR(256) NOT NULL,
                        sender_username VARCHAR(128),
                        sender_avatar TEXT,
                        receiver_id VARCHAR(128) NOT NULL,
                        receiver_name VARCHAR(256),
                        note TEXT,
                        status VARCHAR(32) DEFAULT 'pending',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_friend_requests ADD COLUMN IF NOT EXISTS note TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_server_invitations (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        inviter_id VARCHAR(128) NOT NULL,
                        invitee_id VARCHAR(128) NOT NULL,
                        status VARCHAR(32) DEFAULT 'pending',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(hub_id, invitee_id)
                    );
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_comm_mem_hub_user ON anticeil_community_members(hub_id, user_id);

                    CREATE TABLE IF NOT EXISTS anticeil_message_requests (
                        id VARCHAR(128) PRIMARY KEY,
                        receiver_id VARCHAR(128) NOT NULL,
                        sender_id VARCHAR(128) NOT NULL,
                        sender_name VARCHAR(256) NOT NULL,
                        sender_username VARCHAR(128),
                        sender_avatar TEXT,
                        initial_message TEXT NOT NULL,
                        is_spam BOOLEAN DEFAULT FALSE,
                        mutual_servers INT DEFAULT 0,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_notifications (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        actor_id VARCHAR(128),
                        actor_name VARCHAR(256) NOT NULL,
                        actor_avatar TEXT,
                        type VARCHAR(64) DEFAULT 'mention',
                        title VARCHAR(256) NOT NULL,
                        summary TEXT DEFAULT '',
                        channel_id VARCHAR(128),
                        channel_name VARCHAR(128),
                        hub_id VARCHAR(128),
                        is_read BOOLEAN DEFAULT FALSE,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_calendar_events (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        hub_id VARCHAR(128) NOT NULL,
                        hub_name VARCHAR(256) DEFAULT 'Anticeil',
                        channel_id VARCHAR(128),
                        channel_name VARCHAR(256),
                        title VARCHAR(256) NOT NULL,
                        description TEXT DEFAULT '',
                        type VARCHAR(64) DEFAULT 'meeting',
                        start_time TIMESTAMP WITH TIME ZONE NOT NULL,
                        end_time TIMESTAMP WITH TIME ZONE,
                        status VARCHAR(64) DEFAULT 'scheduled',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_assignments (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        title VARCHAR(256) NOT NULL,
                        description TEXT DEFAULT '',
                        column_id VARCHAR(64) DEFAULT 'todo',
                        channel_id VARCHAR(128) DEFAULT 'kanban-dev',
                        channel_name VARCHAR(128) DEFAULT 'tugas-tim',
                        hub_id VARCHAR(128) DEFAULT 'anticeil',
                        hub_name VARCHAR(128) DEFAULT 'Anticeil Official',
                        priority VARCHAR(32) DEFAULT 'medium',
                        due_date VARCHAR(64),
                        tags TEXT DEFAULT '[]',
                        completed_at TIMESTAMP WITH TIME ZONE,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    ALTER TABLE anticeil_assignments ADD COLUMN IF NOT EXISTS assignee_id VARCHAR(128);
                    ALTER TABLE anticeil_assignments ADD COLUMN IF NOT EXISTS assignee_name VARCHAR(256);
                    ALTER TABLE anticeil_assignments ADD COLUMN IF NOT EXISTS assignee_avatar TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_call_logs (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        peer_id VARCHAR(128) NOT NULL,
                        peer_name VARCHAR(256) NOT NULL,
                        peer_avatar TEXT,
                        type VARCHAR(32) DEFAULT 'incoming',
                        is_video BOOLEAN DEFAULT FALSE,
                        duration VARCHAR(64),
                        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS colony_id VARCHAR(128);
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS hub_name VARCHAR(256);
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS hub_icon TEXT;
                    ALTER TABLE anticeil_call_logs ADD COLUMN IF NOT EXISTS is_dm BOOLEAN DEFAULT TRUE;

                    CREATE TABLE IF NOT EXISTS anticeil_community_channel_reads (
                        user_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        last_read_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        PRIMARY KEY (user_id, channel_id)
                    );
                    CREATE INDEX IF NOT EXISTS idx_acc_reads ON anticeil_community_channel_reads (user_id, channel_id);

                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE;
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP WITH TIME ZONE;
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS pinned_by VARCHAR(256);
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS reply_to TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_channel_notifications (
                        user_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        level VARCHAR(32) DEFAULT 'all',
                        is_muted BOOLEAN DEFAULT FALSE,
                        mute_duration VARCHAR(64),
                        muted_until TIMESTAMP WITH TIME ZONE,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        PRIMARY KEY (user_id, channel_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_server_emojis (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        code VARCHAR(128) NOT NULL,
                        url TEXT NOT NULL,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_server_stickers (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        url TEXT NOT NULL,
                        tags TEXT DEFAULT '[]',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_server_sounds (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        emoji VARCHAR(32) DEFAULT '🔊',
                        volume NUMERIC DEFAULT 1.0,
                        sound_url TEXT,
                        sound_type VARCHAR(64) DEFAULT 'synthesized',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_user_profiles (
                        user_id VARCHAR(128) PRIMARY KEY,
                        bio TEXT DEFAULT 'Your life in one sentence',
                        pronouns VARCHAR(64) DEFAULT '',
                        banner_color VARCHAR(32) DEFAULT '#5c4d44',
                        banner_url TEXT,
                        avatar_url TEXT,
                        status_thought TEXT DEFAULT 'Shower thought?',
                        widgets JSONB DEFAULT '{}'::jsonb,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
                    ALTER TABLE anticeil_user_profiles ADD COLUMN IF NOT EXISTS banner_url TEXT;

                    CREATE TABLE IF NOT EXISTS anticeil_blocked_users (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        blocked_user_id VARCHAR(128) NOT NULL,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(user_id, blocked_user_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_user_subscriptions (
                        user_id VARCHAR(128) PRIMARY KEY,
                        plan_id VARCHAR(64) NOT NULL DEFAULT 'free',
                        plan_name VARCHAR(128) NOT NULL DEFAULT 'Anticeil Free Tier',
                        status VARCHAR(32) NOT NULL DEFAULT 'none',
                        boost_slots INT DEFAULT 0,
                        renews_at TIMESTAMP WITH TIME ZONE,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_billing_transactions (
                        id VARCHAR(128) PRIMARY KEY,
                        user_id VARCHAR(128) NOT NULL,
                        plan_id VARCHAR(64) NOT NULL,
                        description VARCHAR(255) NOT NULL,
                        amount INT NOT NULL,
                        currency VARCHAR(10) DEFAULT 'IDR',
                        status VARCHAR(32) NOT NULL DEFAULT 'pending',
                        payment_type VARCHAR(64),
                        snap_token TEXT,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_community_boosters (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        boost_count INT NOT NULL DEFAULT 1,
                        started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                        expires_at TIMESTAMP WITH TIME ZONE,
                        status VARCHAR(32) NOT NULL DEFAULT 'active',
                        expired_at TIMESTAMP WITH TIME ZONE,
                        source VARCHAR(32) NOT NULL DEFAULT 'manual',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_gifts (
                        id VARCHAR(128) PRIMARY KEY,
                        sender_user_id VARCHAR(128) NOT NULL,
                        code VARCHAR(64) UNIQUE NOT NULL,
                        type VARCHAR(64) NOT NULL,
                        title VARCHAR(128) NOT NULL,
                        recipient_email VARCHAR(128),
                        recipient_user_id VARCHAR(128),
                        redeemed BOOLEAN DEFAULT FALSE,
                        redeemed_at TIMESTAMP WITH TIME ZONE,
                        order_id VARCHAR(128),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_user_settings (
                        user_id VARCHAR(128) PRIMARY KEY,
                        settings JSONB NOT NULL DEFAULT '{}'::jsonb,
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_colony_webhooks (
                        id VARCHAR(128) PRIMARY KEY,
                        colony_id VARCHAR(128) NOT NULL,
                        channel_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL DEFAULT 'Captain Hook',
                        avatar_url TEXT,
                        token VARCHAR(128) UNIQUE NOT NULL,
                        enabled BOOLEAN DEFAULT TRUE,
                        delivery_count INT DEFAULT 0,
                        last_used_at TIMESTAMP WITH TIME ZONE,
                        created_by VARCHAR(128),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    ALTER TABLE anticeil_colony_webhooks ADD COLUMN IF NOT EXISTS enabled BOOLEAN DEFAULT TRUE;
                    ALTER TABLE anticeil_colony_webhooks ADD COLUMN IF NOT EXISTS delivery_count INT DEFAULT 0;
                    ALTER TABLE anticeil_colony_webhooks ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMP WITH TIME ZONE;
                    ALTER TABLE anticeil_community_messages ADD COLUMN IF NOT EXISTS crosspost_source TEXT;
                    CREATE INDEX IF NOT EXISTS idx_colony_webhooks ON anticeil_colony_webhooks(colony_id);

                    CREATE TABLE IF NOT EXISTS anticeil_dm_clears (
                        channel_id VARCHAR(255) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        cleared_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                        PRIMARY KEY (channel_id, user_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_message_hides (
                        message_id VARCHAR(128) NOT NULL,
                        user_id VARCHAR(128) NOT NULL,
                        hidden_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                        PRIMARY KEY (message_id, user_id)
                    );

                    CREATE TABLE IF NOT EXISTS anticeil_colony_templates (
                        code VARCHAR(64) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        description TEXT DEFAULT '',
                        creator_name VARCHAR(128) DEFAULT 'Admin',
                        usage_count INT DEFAULT 0,
                        blueprint TEXT DEFAULT '{}',
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    CREATE INDEX IF NOT EXISTS idx_colony_templates_hub ON anticeil_colony_templates(hub_id);
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS template_settings TEXT DEFAULT '{}';
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS installed_apps TEXT DEFAULT '[]';

                    CREATE TABLE IF NOT EXISTS anticeil_colony_apps (
                        id VARCHAR(128) PRIMARY KEY,
                        hub_id VARCHAR(128) NOT NULL,
                        app_id VARCHAR(128) NOT NULL,
                        name VARCHAR(128) NOT NULL,
                        description TEXT DEFAULT '',
                        category VARCHAR(64) DEFAULT 'Utilities',
                        icon TEXT,
                        banner TEXT,
                        badge VARCHAR(128),
                        verified BOOLEAN DEFAULT FALSE,
                        slash_commands TEXT DEFAULT '[]',
                        permissions TEXT DEFAULT '[]',
                        allowed_channels TEXT DEFAULT '[]',
                        settings TEXT DEFAULT '{}',
                        enabled BOOLEAN DEFAULT TRUE,
                        installed_by VARCHAR(128) DEFAULT 'Admin',
                        installed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                        UNIQUE(hub_id, app_id)
                    );
                    CREATE INDEX IF NOT EXISTS idx_colony_apps_hub ON anticeil_colony_apps(hub_id);

                    -- 100% Unified Colony Database Views (Zero-Downtime Migration)
                    CREATE OR REPLACE VIEW anticeil_colonies AS SELECT * FROM anticeil_community_hubs;
                    CREATE OR REPLACE VIEW anticeil_colony_channels AS SELECT * FROM anticeil_community_channels;
                    CREATE OR REPLACE VIEW anticeil_colony_messages AS SELECT * FROM anticeil_community_messages;
                    CREATE OR REPLACE VIEW anticeil_colony_members AS SELECT * FROM anticeil_community_members;
                    CREATE OR REPLACE VIEW anticeil_colony_roles AS SELECT * FROM anticeil_community_roles;
                    CREATE OR REPLACE VIEW anticeil_colony_invites AS SELECT * FROM anticeil_community_invites;
                    CREATE OR REPLACE VIEW anticeil_colony_bans AS SELECT * FROM anticeil_community_bans;
                    CREATE OR REPLACE VIEW anticeil_colony_audit_log AS SELECT * FROM anticeil_community_audit_log;
                    CREATE OR REPLACE VIEW anticeil_colony_emojis AS SELECT * FROM anticeil_community_server_emojis;
                    CREATE OR REPLACE VIEW anticeil_colony_stickers AS SELECT * FROM anticeil_community_server_stickers;
                    CREATE OR REPLACE VIEW anticeil_colony_sounds AS SELECT * FROM anticeil_community_server_sounds;

                    CREATE TABLE IF NOT EXISTS anticeil_key_value (
                        key VARCHAR(256) PRIMARY KEY,
                        value JSONB NOT NULL,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
                    );
                    -- Persistent fullstack shop and quest storage preserved
                `);
            } catch (alterErr) {}


            // Seed default hub if none exists
            try {
                const count = await ds.query('SELECT count(*) as c FROM anticeil_community_hubs');
                if (count && count[0] && Number(count[0].c) === 0) {
                    await ds.query(`
                        INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, invite_code, color, tags, emojis, boosts_count, boost_tier)
                        VALUES ('anticeil', 'Pesan Langsung', 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.', 'logo', 'DM', NULL, 'bg-indigo-600', '["komunitas","anticeil"]', '[{"id":"1","name":"rocket","char":"🚀"},{"id":"2","name":"fire","char":"🔥"}]', 0, 0)
                        ON CONFLICT (id) DO NOTHING
                    `);
                }
            } catch (seedErr) {}

            // Clean up legacy hardcoded dummy invites and enforce globally unique invite codes
            try {
                await ds.query(`
                    ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS custom_invite_vanity VARCHAR(64);
                    ALTER TABLE anticeil_community_invites ADD COLUMN IF NOT EXISTS inviter_id VARCHAR(128);
                    ALTER TABLE anticeil_community_invites ADD COLUMN IF NOT EXISTS channel_id VARCHAR(128);
                    ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS actor_id VARCHAR(128);
                    ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS actor_avatar TEXT;
                    ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS target_id VARCHAR(128);
                    ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS message_id VARCHAR(128);
                    ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS hub_name VARCHAR(256);
                    ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS target_user_ids TEXT;
                    DELETE FROM anticeil_community_invites
                     WHERE UPPER(code) IN ('ANTICEIL', 'KNNNLJFFM')
                        OR id LIKE 'inv_default_%';
                    UPDATE anticeil_community_hubs
                       SET invite_code = NULL
                     WHERE id = 'anticeil' AND UPPER(COALESCE(invite_code, '')) = 'ANTICEIL';
                `);

                const seenCodes = new Set(RESERVED_INVITE_CODES);
                const existingInvRows = await ds.query('SELECT id, code FROM anticeil_community_invites ORDER BY created_at ASC, id ASC');
                for (const inv of existingInvRows || []) {
                    const lower = String(inv.code || '').trim().toLowerCase();
                    if (!lower || seenCodes.has(lower)) {
                        const freshCode = await generateUniqueInviteCode(ds, seenCodes);
                        await ds.query('UPDATE anticeil_community_invites SET code = $1 WHERE id = $2', [freshCode, inv.id]);
                    } else {
                        seenCodes.add(lower);
                    }
                }

                const existingHubRows = await ds.query(
                    "SELECT id, invite_code, custom_invite_vanity FROM anticeil_community_hubs WHERE id != 'anticeil' ORDER BY created_at ASC, id ASC"
                );
                for (const h of existingHubRows || []) {
                    const lower = String(h.invite_code || '').trim().toLowerCase();
                    if (!lower || seenCodes.has(lower)) {
                        const freshCode = await generateUniqueInviteCode(ds, seenCodes);
                        await ds.query('UPDATE anticeil_community_hubs SET invite_code = $1 WHERE id = $2', [freshCode, h.id]);
                    } else {
                        seenCodes.add(lower);
                    }
                    const vanityLower = String(h.custom_invite_vanity || '').trim().toLowerCase();
                    if (vanityLower && seenCodes.has(vanityLower)) {
                        await ds.query('UPDATE anticeil_community_hubs SET custom_invite_vanity = NULL WHERE id = $1', [h.id]);
                    } else if (vanityLower) {
                        seenCodes.add(vanityLower);
                    }
                }

                await ds.query(`
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_hubs_invite_code_uniq
                        ON anticeil_community_hubs (LOWER(invite_code))
                        WHERE invite_code IS NOT NULL AND id != 'anticeil';
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_hubs_vanity_uniq
                        ON anticeil_community_hubs (LOWER(custom_invite_vanity))
                        WHERE custom_invite_vanity IS NOT NULL AND TRIM(custom_invite_vanity) != '';
                    CREATE UNIQUE INDEX IF NOT EXISTS idx_community_invites_code_uniq
                        ON anticeil_community_invites (LOWER(code));
                `);
            } catch (inviteMigErr) {
                app.log.warn({ err: inviteMigErr }, '[Community API] Invite uniqueness migration warning');
            }

            // Ensure every server (hub) has default Voice and Forum channels if missing
            try {
                const hubs = await ds.query('SELECT id, name, platform_id FROM anticeil_community_hubs WHERE id != $1', ['anticeil']);
                for (const h of hubs || []) {
                    const chs = await ds.query('SELECT type FROM anticeil_community_channels WHERE hub_id = $1', [h.id]);
                    const types = (chs || []).map(c => c.type || 'text');
                    const platId = h.platform_id || (await resolvePlatformId({}, ds));
                    if (!types.includes('voice')) {
                        const voiceId = `ch-${Date.now().toString(36)}-voice-${Math.random().toString(36).slice(2, 6)}`;
                        await ds.query(
                            'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                            [voiceId, 'General Voice', 'Saluran suara dan video', 'CHANNELS', h.id, false, platId, 'voice', false]
                        );
                    }
                    if (!types.includes('forum')) {
                        const forumId = `ch-${Date.now().toString(36)}-forum-${Math.random().toString(36).slice(2, 6)}`;
                        await ds.query(
                            'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                            [forumId, 'forum-diskusi', 'Ruang diskusi terorganisir', 'CHANNELS', h.id, false, platId, 'forum', false]
                        );
                    }
                }
            } catch (seedChErr) {}

            // Migrate legacy un-isolated data (no platform_id) to current platform so nothing gets deleted
            try {
                const defaultPlat = await resolvePlatformId({}, ds);
                await ds.query(`UPDATE anticeil_community_channels SET platform_id = $1 WHERE platform_id IS NULL`, [defaultPlat]);
                await ds.query(`UPDATE anticeil_community_hubs SET platform_id = $1 WHERE platform_id IS NULL`, [defaultPlat]);
            } catch (cleanErr) {}

            try {
                await ensureBoostLedgerSchema();
            } catch (boostSchemaErr) {
                app.log.warn({ err: boostSchemaErr }, '[Community API] Boost ledger migration warning');
            }

            dbReady = true;
        } catch (err) {
            app.log.warn({ err }, '[Community API] Database initialization warning, using in-memory');
        }
    }

    ensureTables().catch(() => {});

    // --- CHANNELS HANDLERS ---
    function formatChannelRow(r, resolvedTypeOverride) {
        const resolvedType = resolvedTypeOverride || ((r.type && r.type !== 'text') ? r.type : (
            ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('voice') ? 'voice' :
            ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('forum') || ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('diskusi') ? 'forum' :
            ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('kanban') ? 'kanban' : (r.type || 'text')
        ));
        let overwrites = [];
        if (r.permission_overwrites ?? r.permissionOverwrites) {
            const rawOv = r.permission_overwrites ?? r.permissionOverwrites;
            try {
                overwrites = typeof rawOv === 'string' ? JSON.parse(rawOv) : rawOv;
            } catch {}
        }
        const avatarVal = r.avatar_url ?? r.avatar ?? r.iconUrl ?? undefined;
        return {
            id: r.id,
            name: r.name,
            description: r.description || '',
            category: r.category || 'CHANNELS',
            hubId: r.hub_id || r.hubId || 'anticeil',
            colonyId: r.hub_id || r.colonyId || 'anticeil',
            categoryId: (r.category_id ?? r.categoryId) || undefined,
            categoryName: (r.category_name ?? r.categoryName) || undefined,
            type: resolvedType,
            isPrivate: Boolean(r.is_private ?? r.isPrivate),
            isDirectMessage: Boolean(r.is_direct_message ?? r.isDirectMessage),
            dmUserId: (r.dm_user_id ?? r.dmUserId) || undefined,
            slowmode: r.slowmode !== undefined && r.slowmode !== null ? Number(r.slowmode) : 0,
            contentVisibility: (r.content_visibility ?? r.contentVisibility) || 'default',
            isAnnouncement: Boolean(r.is_announcement ?? r.isAnnouncement) || resolvedType === 'announcement',
            defaultAutoArchiveDuration: (r.default_auto_archive_duration ?? r.defaultAutoArchiveDuration) !== undefined && (r.default_auto_archive_duration ?? r.defaultAutoArchiveDuration) !== null
                ? Number(r.default_auto_archive_duration ?? r.defaultAutoArchiveDuration)
                : 1440,
            userLimit: (r.user_limit ?? r.userLimit) !== undefined && (r.user_limit ?? r.userLimit) !== null
                ? Number(r.user_limit ?? r.userLimit)
                : undefined,
            bitrate: (r.bitrate) !== undefined && (r.bitrate) !== null ? Number(r.bitrate) : undefined,
            ...(avatarVal ? { avatar: avatarVal, iconUrl: avatarVal } : {}),
            permissionOverwrites: Array.isArray(overwrites) ? overwrites : []
        };
    }

    const getChannelsHandler = async (req) => {
        await ensureTables();
        const ds = await getDb();
        const hubId = req.query?.hubId || req.query?.colonyId;
        const platformId = await resolvePlatformId(req, ds);
        if (ds && dbReady) {
            try {
                let rows;
                if (hubId) {
                    rows = await ds.query('SELECT * FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC', [hubId]);
                } else {
                    rows = await ds.query('SELECT * FROM anticeil_community_channels ORDER BY created_at ASC');
                }
                
                rows = rows || [];
                // Deduplicate existing channels by (hub_id, type, name) keeping the earliest created one
                const seenTypes = new Map();
                for (const r of rows) {
                    const hId = r.hub_id || 'anticeil';
                    const resolvedType = (r.type && r.type !== 'text') ? r.type : (
                        ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('voice') ? 'voice' :
                        ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('forum') || ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('diskusi') ? 'forum' :
                        ((r.name || '') + ' ' + (r.id || '')).toLowerCase().includes('kanban') ? 'kanban' : (r.type || 'text')
                    );
                    const key = `${hId}:${resolvedType}:${(r.name || '').trim().toLowerCase()}`;
                    if (!seenTypes.has(key)) {
                        seenTypes.set(key, { ...r, type: resolvedType });
                    }
                }
                rows = Array.from(seenTypes.values());

                // If a specific server has no channels yet, auto-create 1 text (general) + 1 voice (General)
                if (hubId && hubId !== 'anticeil') {
                    const serverRows = rows.filter(r => (r.hub_id || 'anticeil') === hubId);
                    if (serverRows.length === 0) {
                        const defaultChId = `ch-${hubId}-general`;
                        const defaultText = {
                            id: defaultChId,
                            name: 'general',
                            description: 'Saluran obrolan umum',
                            category: 'CHANNELS',
                            hub_id: hubId,
                            is_direct_message: false,
                            platform_id: platformId,
                            type: 'text',
                            is_private: false
                        };
                        try {
                            await ds.query(
                                'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                                [defaultText.id, defaultText.name, defaultText.description, defaultText.category, defaultText.hub_id, false, platformId, 'text', false]
                            );
                            rows.unshift(defaultText);
                        } catch (e) {}

                        const voiceChId = `ch-${hubId}-voice`;
                        const defaultVoice = {
                            id: voiceChId,
                            name: 'General',
                            description: 'Saluran suara dan video',
                            category: 'CHANNELS',
                            hub_id: hubId,
                            is_direct_message: false,
                            platform_id: platformId,
                            type: 'voice',
                            is_private: false
                        };
                        try {
                            await ds.query(
                                'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                                [defaultVoice.id, defaultVoice.name, defaultVoice.description, defaultVoice.category, defaultVoice.hub_id, false, platformId, 'voice', false]
                            );
                            rows.push(defaultVoice);
                        } catch (e) {}
                    }
                }

                return (rows || []).map(r => formatChannelRow(r));
            } catch (e) {}
        }
        let filtered = memoryChannels.filter(c => !hubId || c.hubId === hubId || c.colonyId === hubId);
        if (hubId && hubId !== 'anticeil') {
            const types = filtered.map(c => c.type || 'text');
            if (filtered.length === 0) {
                const gen = {
                    id: `ch-${Date.now().toString(36)}-general`,
                    name: 'general',
                    description: 'Saluran obrolan umum',
                    category: 'CHANNELS',
                    hubId: hubId,
                    colonyId: hubId,
                    type: 'text',
                    isPrivate: false,
                    isDirectMessage: false
                };
                memoryChannels.push(gen);
                filtered.push(gen);
            }
            if (!types.includes('voice')) {
                const genV = {
                    id: `ch-${Date.now().toString(36)}-voice-${Math.random().toString(36).slice(2, 6)}`,
                    name: 'General Voice',
                    description: 'Saluran suara dan video',
                    category: 'CHANNELS',
                    hubId: hubId,
                    colonyId: hubId,
                    type: 'voice',
                    isPrivate: false,
                    isDirectMessage: false
                };
                memoryChannels.push(genV);
                filtered.push(genV);
            }
            if (!types.includes('forum')) {
                const genF = {
                    id: `ch-${Date.now().toString(36)}-forum-${Math.random().toString(36).slice(2, 6)}`,
                    name: 'forum-diskusi',
                    description: 'Ruang diskusi terorganisir',
                    category: 'CHANNELS',
                    hubId: hubId,
                    colonyId: hubId,
                    type: 'forum',
                    isPrivate: false,
                    isDirectMessage: false
                };
                memoryChannels.push(genF);
                filtered.push(genF);
            }
        }
        return filtered;
    };

    const MAX_COLONY_CHANNELS = 500;
    const MAX_COLONY_ROLES = 250;
    const MAX_VOICE_USERS_MESH = 25;
    const MAX_STAGE_LISTENERS_MESH = 100;

    function clampChannelUserLimit(type, userLimit) {
        if (typeof userLimit !== 'number' || !Number.isFinite(userLimit)) return undefined;
        const normalized = Math.max(0, Math.floor(userLimit));
        if (normalized === 0) return 0;
        if (type === 'voice') return Math.min(normalized, MAX_VOICE_USERS_MESH);
        if (type === 'stage') return Math.min(normalized, MAX_STAGE_LISTENERS_MESH);
        return normalized;
    }

    const createChannelHandler = async (req, reply) => {
        await ensureTables();
        const body = req.body || {};
        const { name, description = '', category = 'CHANNELS', type = 'text', isPrivate = false } = body;
        const targetHubId = body.hubId || body.colonyId || 'anticeil';
        const perm = await requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;
        const targetCategoryId = body.categoryId || null;
        const targetCategoryName = body.categoryName || null;
        if (!name) {
            return reply.status(400).send({ message: 'Channel name is required' });
        }
        const ds = await getDb();
        let existingCount = memoryChannels.filter(c => (c.hubId === targetHubId || c.colonyId === targetHubId) && !c.isDirectMessage && !c.isGroupDm).length;
        if (ds && dbReady) {
            try {
                const cntRows = await ds.query(
                    'SELECT COUNT(*)::int AS cnt FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)',
                    [targetHubId]
                );
                if (cntRows && cntRows[0]) existingCount = Math.max(existingCount, Number(cntRows[0].cnt || 0));
            } catch (e) {}
        }
        if (existingCount >= MAX_COLONY_CHANNELS) {
            return reply.status(400).send({
                error: 'COLONY_CHANNEL_LIMIT_REACHED',
                message: `Maksimal ${MAX_COLONY_CHANNELS} channel per Colony telah tercapai.`,
            });
        }
        const clampedUserLimit = clampChannelUserLimit(type, body.userLimit);
        const platformId = await resolvePlatformId(req, ds);
        const cleanName = type === 'voice' 
            ? name.trim() 
            : (name.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || `channel-${Date.now()}`);
        const id = `ch-${Date.now().toString(36)}-${type}-${cleanName.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20) || 'ch'}`;
        const normalizedOverwrites = Array.isArray(body.permissionOverwrites)
            ? body.permissionOverwrites
            : (body.permissionOverwrites && typeof body.permissionOverwrites === 'object' ? body.permissionOverwrites : []);
        const newChannel = {
            id,
            name: cleanName,
            description,
            category,
            hubId: targetHubId,
            colonyId: targetHubId,
            categoryId: targetCategoryId,
            categoryName: targetCategoryName,
            type,
            isPrivate: Boolean(isPrivate),
            isDirectMessage: false,
            slowmode: typeof body.slowmode === 'number' ? body.slowmode : 0,
            contentVisibility: body.contentVisibility || 'default',
            isAnnouncement: Boolean(body.isAnnouncement || type === 'announcement'),
            defaultAutoArchiveDuration: typeof body.defaultAutoArchiveDuration === 'number' ? body.defaultAutoArchiveDuration : 1440,
            ...(clampedUserLimit !== undefined ? { userLimit: clampedUserLimit } : {}),
            ...(typeof body.bitrate === 'number' ? { bitrate: body.bitrate } : {}),
            ...(normalizedOverwrites && (Array.isArray(normalizedOverwrites) ? normalizedOverwrites.length > 0 : Object.keys(normalizedOverwrites).length > 0)
                ? { permissionOverwrites: normalizedOverwrites }
                : {}),
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private, category_id, category_name, slowmode, content_visibility, is_announcement, default_auto_archive_duration, user_limit, bitrate, permission_overwrites) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18) ON CONFLICT (id) DO UPDATE SET name=$2, description=$3, type=$8, is_private=$9, category_id=$10, category_name=$11, slowmode=$12, content_visibility=$13, is_announcement=$14, default_auto_archive_duration=$15, user_limit=$16, bitrate=$17, permission_overwrites=$18',
                    [id, cleanName, description, category, targetHubId, false, platformId, type, Boolean(isPrivate), targetCategoryId, targetCategoryName, newChannel.slowmode, newChannel.contentVisibility, newChannel.isAnnouncement, newChannel.defaultAutoArchiveDuration, clampedUserLimit ?? 0, typeof body.bitrate === 'number' ? body.bitrate : 64000, JSON.stringify(normalizedOverwrites || [])]
                );
            } catch (e) {}
        }
        memoryChannels.push(newChannel);
        await persistCoreStoreKv('channels', memoryChannels);
        if (targetHubId && targetHubId !== 'anticeil') {
            await auditAction(req, ds, targetHubId, 'CHANNEL_CREATED', `#${cleanName}`, {
                _targetId: id,
                type,
                isPrivate: Boolean(isPrivate),
                categoryName: targetCategoryName || category,
            });
        }
        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_CREATED', newChannel);
        }
        return newChannel;
    };

    const updateChannelHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const ds = await getDb();
        const chMeta = await resolveChannelMeta(ds, id);
        if (chMeta?.hubId) {
            const perm = await requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = requireAuth(req, reply);
            if (!uid) return;
        }
        const body = req.body || {};
        const {
            name,
            description,
            type,
            isPrivate,
            permissionOverwrites,
            categoryId,
            categoryName,
            slowmode,
            contentVisibility,
            isAnnouncement,
            defaultAutoArchiveDuration,
            userLimit,
            bitrate,
            avatar,
            iconUrl,
        } = body;
        const jsonOverwrites = permissionOverwrites !== undefined ? JSON.stringify(permissionOverwrites) : null;
        const hasAvatarUpdate = avatar !== undefined || iconUrl !== undefined;
        const resolvedAvatar = hasAvatarUpdate ? (avatar ?? iconUrl ?? '') : null;
        const categoryProvided = Object.prototype.hasOwnProperty.call(body, 'categoryId') || Object.prototype.hasOwnProperty.call(body, 'categoryName');
        const resolvedUserLimit = userLimit !== undefined
            ? (clampChannelUserLimit(type || 'voice', Number(userLimit)) ?? 0)
            : null;
        let updatedChannel = null;
        if (ds && dbReady) {
            try {
                const platformId = await resolvePlatformId(req, ds);
                const res = await ds.query(
                    `UPDATE anticeil_community_channels SET
                        name = COALESCE($1, name),
                        description = COALESCE($2, description),
                        type = COALESCE($3, type),
                        is_private = COALESCE($4, is_private),
                        permission_overwrites = COALESCE($5, permission_overwrites),
                        category_id = CASE WHEN $8::boolean THEN $9 ELSE category_id END,
                        category_name = CASE WHEN $8::boolean THEN $10 ELSE category_name END,
                        slowmode = COALESCE($11, slowmode),
                        content_visibility = COALESCE($12, content_visibility),
                        is_announcement = COALESCE($13, is_announcement),
                        default_auto_archive_duration = COALESCE($14, default_auto_archive_duration),
                        user_limit = COALESCE($15, user_limit),
                        bitrate = COALESCE($16, bitrate),
                        avatar_url = CASE WHEN $17::boolean THEN NULLIF($18::text, '') ELSE avatar_url END,
                        updated_at = NOW()
                     WHERE id = $6 AND (platform_id = $7 OR platform_id IS NULL) RETURNING *`,
                    [
                        name ?? null,
                        description !== undefined ? description : null,
                        type ?? null,
                        typeof isPrivate === 'boolean' ? isPrivate : null,
                        jsonOverwrites,
                        id,
                        platformId,
                        categoryProvided,
                        categoryId || null,
                        categoryName || null,
                        typeof slowmode === 'number' ? slowmode : null,
                        contentVisibility || null,
                        typeof isAnnouncement === 'boolean' ? isAnnouncement : null,
                        typeof defaultAutoArchiveDuration === 'number' ? defaultAutoArchiveDuration : null,
                        resolvedUserLimit,
                        typeof bitrate === 'number' ? bitrate : null,
                        hasAvatarUpdate,
                        resolvedAvatar,
                    ]
                );
                if (res && res[0]) {
                    updatedChannel = formatChannelRow(res[0]);
                }
            } catch (e) {}
        }
        const memIdx = memoryChannels.findIndex(c => c.id === id);
        if (memIdx >= 0) {
            if (name) memoryChannels[memIdx].name = name;
            if (description !== undefined) memoryChannels[memIdx].description = description;
            if (type) memoryChannels[memIdx].type = type;
            if (isPrivate !== undefined) memoryChannels[memIdx].isPrivate = isPrivate;
            if (permissionOverwrites !== undefined) memoryChannels[memIdx].permissionOverwrites = permissionOverwrites;
            if (categoryProvided) {
                memoryChannels[memIdx].categoryId = categoryId || undefined;
                memoryChannels[memIdx].categoryName = categoryName || undefined;
            }
            if (typeof slowmode === 'number') memoryChannels[memIdx].slowmode = slowmode;
            if (contentVisibility) memoryChannels[memIdx].contentVisibility = contentVisibility;
            if (typeof isAnnouncement === 'boolean') memoryChannels[memIdx].isAnnouncement = isAnnouncement;
            if (typeof defaultAutoArchiveDuration === 'number') memoryChannels[memIdx].defaultAutoArchiveDuration = defaultAutoArchiveDuration;
            if (resolvedUserLimit !== null) memoryChannels[memIdx].userLimit = resolvedUserLimit;
            if (typeof bitrate === 'number') memoryChannels[memIdx].bitrate = bitrate;
            if (hasAvatarUpdate) {
                memoryChannels[memIdx].avatar = resolvedAvatar || undefined;
                memoryChannels[memIdx].iconUrl = resolvedAvatar || undefined;
            }
            if (!updatedChannel) {
                updatedChannel = formatChannelRow(memoryChannels[memIdx]);
            }
        }
        if (!updatedChannel) {
            updatedChannel = formatChannelRow({
                id,
                name: name || 'channel',
                description: description || '',
                category: 'CHANNELS',
                hub_id: 'anticeil',
                type: type || 'text',
                is_private: Boolean(isPrivate),
                is_direct_message: false,
                category_id: categoryId || undefined,
                category_name: categoryName || undefined,
                slowmode: typeof slowmode === 'number' ? slowmode : 0,
                content_visibility: contentVisibility || 'default',
                is_announcement: Boolean(isAnnouncement || type === 'announcement'),
                default_auto_archive_duration: typeof defaultAutoArchiveDuration === 'number' ? defaultAutoArchiveDuration : 1440,
                user_limit: resolvedUserLimit ?? undefined,
                bitrate: typeof bitrate === 'number' ? bitrate : undefined,
                avatar_url: resolvedAvatar || undefined,
                permission_overwrites: permissionOverwrites || [],
            });
        }
        const chHubId = updatedChannel?.hubId || 'anticeil';
        if (updatedChannel && chHubId !== 'anticeil') {
            await auditAction(req, ds, chHubId, 'CHANNEL_UPDATED', `#${updatedChannel.name || id}`, {
                _targetId: id,
                ...(name ? { name } : {}),
                ...(description !== undefined ? { description } : {}),
                ...(typeof isPrivate === 'boolean' ? { isPrivate } : {}),
                ...(typeof slowmode === 'number' ? { slowmode } : {}),
            });
        }
        await persistCoreStoreKv('channels', memoryChannels);
        if (app.io && updatedChannel) {
            app.io.emit('COMMUNITY_CHANNEL_UPDATED', updatedChannel);
        }
        return updatedChannel;
    };

    const getChannelPermissionsHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const access = await requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT permission_overwrites FROM anticeil_community_channels WHERE id = $1', [channelId]);
                if (rows && rows[0] && rows[0].permission_overwrites) {
                    const parsed = typeof rows[0].permission_overwrites === 'string'
                        ? JSON.parse(rows[0].permission_overwrites)
                        : rows[0].permission_overwrites;
                    return Array.isArray(parsed) ? parsed : [];
                }
            } catch (e) {}
        }
        const mem = memoryChannels.find(c => c.id === channelId);
        return mem?.permissionOverwrites || [];
    };

    const updateChannelPermissionHandler = async (req, reply) => {
        await ensureTables();
        const { channelId, targetId } = req.params;
        const { type = 'role', name = targetId, allow = [], deny = [] } = req.body || {};
        const ds = await getDb();
        const chMeta = await resolveChannelMeta(ds, channelId);
        if (chMeta?.hubId) {
            const perm = await requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = requireAuth(req, reply);
            if (!uid) return;
        }
        const overwriteItem = {
            id: targetId,
            type,
            name,
            allow: Array.isArray(allow) ? allow : [],
            deny: Array.isArray(deny) ? deny : []
        };
        let hubId = 'anticeil';
        let chName = channelId;

        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1', [channelId]);
                if (rows && rows[0]) {
                    hubId = rows[0].hub_id || 'anticeil';
                    chName = rows[0].name || channelId;
                    let currentOverwrites = [];
                    if (rows[0].permission_overwrites) {
                        try {
                            currentOverwrites = typeof rows[0].permission_overwrites === 'string'
                                ? JSON.parse(rows[0].permission_overwrites)
                                : rows[0].permission_overwrites;
                        } catch {}
                    }
                    if (!Array.isArray(currentOverwrites)) currentOverwrites = [];
                    const nextOverwrites = [
                        ...currentOverwrites.filter(o => o.id !== targetId),
                        overwriteItem
                    ];
                    await ds.query(
                        'UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2',
                        [JSON.stringify(nextOverwrites), channelId]
                    );
                }
            } catch (e) {}
        }

        const mem = memoryChannels.find(c => c.id === channelId);
        if (mem) {
            if (!Array.isArray(mem.permissionOverwrites)) mem.permissionOverwrites = [];
            mem.permissionOverwrites = [
                ...mem.permissionOverwrites.filter(o => o.id !== targetId),
                overwriteItem
            ];
            hubId = mem.hubId || hubId;
            chName = mem.name || chName;
        }

        await auditAction(req, ds, hubId, 'CHANNEL_PERMISSION_UPDATE', `#${chName}`, {
            _targetId: targetId,
            targetId,
            type,
            allowCount: allow.length,
            denyCount: deny.length
        });

        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_PERMISSIONS_UPDATED', {
                channelId,
                overwrite: overwriteItem
            });
        }

        return overwriteItem;
    };

    const deleteChannelPermissionHandler = async (req, reply) => {
        await ensureTables();
        const { channelId, targetId } = req.params;
        const ds = await getDb();
        const chMeta = await resolveChannelMeta(ds, channelId);
        if (chMeta?.hubId) {
            const perm = await requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = requireAuth(req, reply);
            if (!uid) return;
        }
        let hubId = 'anticeil';
        let chName = channelId;

        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT hub_id, name, permission_overwrites FROM anticeil_community_channels WHERE id = $1', [channelId]);
                if (rows && rows[0]) {
                    hubId = rows[0].hub_id || 'anticeil';
                    chName = rows[0].name || channelId;
                    let currentOverwrites = [];
                    if (rows[0].permission_overwrites) {
                        try {
                            currentOverwrites = typeof rows[0].permission_overwrites === 'string'
                                ? JSON.parse(rows[0].permission_overwrites)
                                : rows[0].permission_overwrites;
                        } catch {}
                    }
                    if (Array.isArray(currentOverwrites)) {
                        const nextOverwrites = currentOverwrites.filter(o => o.id !== targetId);
                        await ds.query(
                            'UPDATE anticeil_community_channels SET permission_overwrites = $1, updated_at = NOW() WHERE id = $2',
                            [JSON.stringify(nextOverwrites), channelId]
                        );
                    }
                }
            } catch (e) {}
        }

        const mem = memoryChannels.find(c => c.id === channelId);
        if (mem && Array.isArray(mem.permissionOverwrites)) {
            mem.permissionOverwrites = mem.permissionOverwrites.filter(o => o.id !== targetId);
            hubId = mem.hubId || hubId;
            chName = mem.name || chName;
        }

        await auditAction(req, ds, hubId, 'CHANNEL_PERMISSION_DELETE', `#${chName}`, {
            _targetId: targetId,
            targetId
        });

        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_PERMISSIONS_UPDATED', {
                channelId,
                deletedTargetId: targetId
            });
        }

        return { success: true, channelId, targetId };
    };

    // --- FORUM THREADS HANDLERS ---
    const getThreadsHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const access = await requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const search = req.query?.search;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                let query = 'SELECT * FROM anticeil_community_threads WHERE channel_id = $1';
                const params = [channelId];
                if (search) {
                    query += ' AND LOWER(name) LIKE $2';
                    params.push(`%${search.toLowerCase()}%`);
                }
                query += ' ORDER BY last_message_at DESC';
                const rows = await ds.query(query, params);
                return (rows || []).map(r => ({
                    id: r.id,
                    channelId: r.channel_id,
                    name: r.name,
                    creatorId: r.creator_id,
                    creatorName: r.creator_name,
                    creatorAvatar: r.creator_avatar,
                    messageCount: Number(r.message_count) || 0,
                    lastMessageAt: r.last_message_at,
                    createdAt: r.created_at
                }));
            } catch (e) {}
        }
        return listThreadsKv(channelId, search);
    };

    const createThreadHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const access = await requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const { name, creatorName = 'User', creatorAvatar = null, initialMessage = '' } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Thread name is required' });
        const id = `thread_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await getDb();
        const creatorId = access.userId;
        const modCtx = buildModerationCtx(ds);
        const threadCtx = await loadColonySafetyContext(modCtx, { channelId });
        if (threadCtx.hubId) {
            const creatorRole = (threadCtx.hubRow?.owner_id === creatorId || threadCtx.hubRow?.ownerId === creatorId)
                ? 'owner'
                : (memoryHubMembers?.[threadCtx.hubId]?.[creatorId] || 'member');
            const safetyCheck = await evaluateColonySafetyContent(modCtx, {
                hubId: threadCtx.hubId,
                channelId,
                senderId: creatorId,
                senderName: creatorName,
                senderRole: creatorRole,
                content: `${name} ${initialMessage || ''}`.trim(),
            });
            if (!safetyCheck.allowed) {
                return reply.status(safetyCheck.status).send({
                    error: safetyCheck.error,
                    rule: safetyCheck.rule,
                    message: safetyCheck.message,
                });
            }
        }
        const now = new Date().toISOString();
        const thread = {
            id,
            channelId,
            name: name.trim(),
            creatorId,
            creatorName,
            creatorAvatar,
            messageCount: initialMessage ? 1 : 0,
            lastMessageAt: now,
            createdAt: now
        };
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_threads (id, channel_id, name, creator_id, creator_name, creator_avatar, message_count, last_message_at, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)',
                    [id, channelId, thread.name, creatorId, creatorName, creatorAvatar, thread.messageCount, now, now, now]
                );
                if (initialMessage) {
                    const msgId = `msg_th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                    await ds.query(
                        'INSERT INTO anticeil_community_thread_messages (id, thread_id, channel_id, sender_id, sender_name, sender_avatar, content, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
                        [msgId, id, channelId, creatorId, creatorName, creatorAvatar, initialMessage, now]
                    );
                }
            } catch (e) {}
        }
        await createThreadKv(channelId, thread, initialMessage);
        if (app.io) {
            app.io.emit('COMMUNITY_THREAD_CREATED', thread);
        }
        return thread;
    };

    const getThreadMessagesHandler = async (req, reply) => {
        await ensureTables();
        const { threadId } = req.params;
        const ds = await getDb();
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        if (ds && dbReady) {
            try {
                const thRows = await ds.query('SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1', [threadId]);
                if (thRows?.[0]?.channel_id) {
                    const acc = await verifyChannelAccess(buildModerationCtx(ds), callerId, thRows[0].channel_id);
                    if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
                }
            } catch {}
        }
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_thread_messages WHERE thread_id = $1 ORDER BY created_at ASC', [threadId]);
                const mapped = (rows || []).map(r => ({
                    id: r.id,
                    threadId: r.thread_id,
                    channelId: r.channel_id,
                    senderId: r.sender_id,
                    senderName: r.sender_name,
                    senderAvatar: r.sender_avatar,
                    senderRole: r.sender_role || 'member',
                    content: r.content,
                    attachments: typeof r.attachments === 'string' ? JSON.parse(r.attachments || '[]') : (r.attachments || []),
                    reactions: typeof r.reactions === 'string' ? JSON.parse(r.reactions || '{}') : (r.reactions || {}),
                    superReactions: typeof r.super_reactions === 'string' ? JSON.parse(r.super_reactions || '{}') : (r.super_reactions || {}),
                    createdAt: r.created_at
                }));
                return enrichMessagesWithRetention(mapped);
            } catch (e) {}
        }
        return enrichMessagesWithRetention(await listThreadMessagesKv(threadId));
    };

    const sendThreadMessageHandler = async (req, reply) => {
        await ensureTables();
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        const { threadId } = req.params;
        const { channelId, content, senderName = 'User', senderAvatar = null, senderRole = 'member', attachments = [] } = req.body || {};
        const id = `msg_th_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const senderId = callerId;
        const now = new Date().toISOString();
        const ds = await getDb();
        let resolvedChannelId = channelId;
        if (!resolvedChannelId && ds && dbReady) {
            try {
                const thRows = await ds.query('SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1', [threadId]);
                resolvedChannelId = thRows?.[0]?.channel_id || resolvedChannelId;
            } catch {}
        }
        if (resolvedChannelId) {
            const acc = await verifyChannelAccess(buildModerationCtx(ds), senderId, resolvedChannelId);
            if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
        }
        const modCtx = buildModerationCtx(ds);
        const safetyCtx = await loadColonySafetyContext(modCtx, { channelId });
        const resolvedHubId = safetyCtx.hubId || null;
        if (resolvedHubId) {
            const realRole = (safetyCtx.hubRow?.owner_id === senderId || safetyCtx.hubRow?.ownerId === senderId)
                ? 'owner'
                : (memoryHubMembers?.[resolvedHubId]?.[senderId] || senderRole || 'member');
            const safetyCheck = await evaluateColonySafetyContent(modCtx, {
                hubId: resolvedHubId,
                channelId,
                senderId,
                senderName,
                senderRole: realRole,
                content: content || '',
                attachments,
            });
            if (!safetyCheck.allowed) {
                return reply.status(safetyCheck.status).send({
                    error: safetyCheck.error,
                    rule: safetyCheck.rule,
                    message: safetyCheck.message,
                });
            }
        }
        const msg = {
            id,
            threadId,
            channelId,
            senderId,
            senderName,
            senderAvatar,
            senderRole,
            content: content || '',
            attachments,
            reactions: {},
            replyTo: (req.body && req.body.replyTo) || null,
            createdAt: now
        };
        msg.attachments = await registerMessageMediaAttachments({
            channelId: channelId || '',
            hubId: resolvedHubId,
            messageId: id,
            senderId,
            attachments,
        });
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_thread_messages (id, thread_id, channel_id, sender_id, sender_name, sender_avatar, sender_role, content, attachments, reactions, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
                    [id, threadId, channelId || '', senderId, senderName, senderAvatar, senderRole, msg.content, JSON.stringify(msg.attachments), JSON.stringify({}), now]
                );
                await ds.query(
                    'UPDATE anticeil_community_threads SET message_count = message_count + 1, last_message_at = $1, updated_at = $1 WHERE id = $2',
                    [now, threadId]
                );
            } catch (e) {}
        }
        await appendThreadMessageKv(threadId, msg, channelId);
        if (app.io) {
            app.io.emit('COMMUNITY_THREAD_MESSAGE_CREATED', msg);
        }
        return msg;
    };

    const deleteChannelHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const ds = await getDb();
        const chMeta = await resolveChannelMeta(ds, id);
        if (chMeta?.hubId) {
            const perm = await requireHubPerm(req, reply, chMeta.hubId, 'manage_colony');
            if (!perm) return;
        } else {
            const uid = requireAuth(req, reply);
            if (!uid) return;
        }
        if (ds && dbReady) {
            try {
                const platformId = await resolvePlatformId(req, ds);
                await ds.query('DELETE FROM anticeil_community_messages WHERE channel_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_assignments WHERE channel_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_calendar_events WHERE channel_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_channels WHERE id = $1 AND (platform_id = $2 OR platform_id IS NULL)', [id, platformId]);
            } catch (e) {}
        }
        const memIdx = memoryChannels.findIndex(c => c.id === id);
        if (memIdx >= 0) memoryChannels.splice(memIdx, 1);
        delete memoryMessages[id];
        await persistCoreStoreKv('channels', memoryChannels);
        await persistCoreStoreKv('messages', memoryMessages);

        if (chMeta.hubId && chMeta.hubId !== 'anticeil') {
            await auditAction(req, ds, chMeta.hubId, 'CHANNEL_DELETED', `#${chMeta.channelName || id}`, { _targetId: id });
        }
        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_DELETED', { id });
        }
        return { success: true, id };
    };

    // --- MESSAGES HANDLERS ---
    const buildPolicyCtx = (ds) => ({
        ds,
        dbReady,
        resolveEquivalentUserIds,
        memoryHubMembers,
        memoryHubs,
        memoryChannels,
        memoryMessages,
    });

    const buildModerationCtx = (ds) => ({
        ds,
        dbReady,
        app,
        memoryHubs,
        memoryChannels,
        memoryMessages,
        memoryHubMembers,
        memoryRoles,
        memoryBans,
        memoryAuditLog,
        persistCoreStoreKv,
    });

    const getMessagesHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const access = await requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const reqUserId = access.userId;
        const ds = await getDb();
        const ua = String(req.headers?.['user-agent'] || '');
        const isIosClient = /iPhone|iPad|iPod/i.test(ua) || String(req.headers?.['x-anticeil-platform'] || '').toLowerCase() === 'ios';
        if (isIosClient && reqUserId && reqUserId !== 'default-user' && !String(channelId).startsWith('dm-') && !String(channelId).startsWith('gdm-')) {
            let targetHubId = null;
            let isAgeRestrictedHub = false;
            const memCh = memoryChannels.find(c => c.id === channelId);
            targetHubId = memCh?.hubId || memCh?.colonyId || null;
            if (!targetHubId && ds && dbReady) {
                try {
                    const chRows = await ds.query('SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1', [channelId]);
                    if (chRows?.[0]?.hub_id) targetHubId = chRows[0].hub_id;
                } catch {}
            }
            if (targetHubId && targetHubId !== 'anticeil') {
                const memHub = memoryHubs.find(h => h.id === targetHubId);
                if (memHub?.accessSettings?.ageRestricted || memHub?.ageRestricted) {
                    isAgeRestrictedHub = true;
                } else if (ds && dbReady) {
                    try {
                        const hubRows = await ds.query('SELECT access_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                        if (hubRows?.[0]?.access_settings) {
                            const acc = typeof hubRows[0].access_settings === 'string' ? JSON.parse(hubRows[0].access_settings) : hubRows[0].access_settings;
                            if (acc?.ageRestricted) isAgeRestrictedHub = true;
                        }
                    } catch {}
                }
            }
            if (isAgeRestrictedHub) {
                const viewerPerms = await loadUserPermissions(buildPolicyCtx(ds), reqUserId);
                if (!viewerPerms.allowAgeRestrictedIos) {
                    return reply.status(403).send({
                        error: 'AGE_RESTRICTED_IOS_BLOCKED',
                        message: 'Akses ke colony terbatas usia (18+) di perangkat iOS dinonaktifkan di pengaturan Izin Pesan Anda.',
                    });
                }
            }
        }
        if (ds && dbReady) {
            try {
                let clearedAfter = null;
                if (String(channelId).startsWith('dm-') && reqUserId && reqUserId !== 'default-user') {
                    const clr = await ds.query(
                        'SELECT MAX(cleared_at) AS cleared_at FROM anticeil_dm_clears WHERE channel_id = $1 AND user_id = $2',
                        [channelId, reqUserId]
                    );
                    if (clr && clr[0] && clr[0].cleared_at) {
                        clearedAfter = clr[0].cleared_at;
                    }
                }
                const hasUser = Boolean(reqUserId && reqUserId !== 'default-user');
                let rows;
                if (hasUser && clearedAfter) {
                    rows = await ds.query(
                        `SELECT m.* FROM anticeil_community_messages m
                         WHERE m.channel_id = $1 AND m.created_at > $2
                           AND NOT EXISTS (SELECT 1 FROM anticeil_message_hides mh WHERE mh.message_id = m.id AND mh.user_id = $3)
                         ORDER BY m.created_at ASC LIMIT 200`,
                        [channelId, clearedAfter, reqUserId]
                    );
                } else if (hasUser) {
                    rows = await ds.query(
                        `SELECT m.* FROM anticeil_community_messages m
                         WHERE m.channel_id = $1
                           AND NOT EXISTS (SELECT 1 FROM anticeil_message_hides mh WHERE mh.message_id = m.id AND mh.user_id = $2)
                         ORDER BY m.created_at ASC LIMIT 200`,
                        [channelId, reqUserId]
                    );
                } else {
                    rows = await ds.query(
                        'SELECT * FROM anticeil_community_messages WHERE channel_id = $1 ORDER BY created_at ASC LIMIT 200',
                        [channelId]
                    );
                }
                const mapped = (rows || []).map(r => ({
                    id: r.id,
                    channelId: r.channel_id,
                    senderId: r.sender_id,
                    senderName: r.sender_name,
                    senderEmail: r.sender_email,
                    senderAvatar: r.sender_avatar || null,
                    senderRole: r.sender_role || 'member',
                    content: r.content,
                    createdAt: (r.created_at instanceof Date) ? r.created_at.toISOString() : String(r.created_at),
                    attachments: typeof r.attachments === 'string' ? JSON.parse(r.attachments || '[]') : (r.attachments || []),
                    reactions: typeof r.reactions === 'string' ? JSON.parse(r.reactions || '{}') : (r.reactions || {}),
                    superReactions: typeof r.super_reactions === 'string' ? JSON.parse(r.super_reactions || '{}') : (r.super_reactions || {}),
                    isPinned: Boolean(r.is_pinned),
                    pinnedAt: r.pinned_at ? ((r.pinned_at instanceof Date) ? r.pinned_at.toISOString() : String(r.pinned_at)) : null,
                    pinnedBy: r.pinned_by || null,
                    replyTo: typeof r.reply_to === 'string' ? JSON.parse(r.reply_to || 'null') : (r.reply_to || null),
                    crosspostSource: typeof r.crosspost_source === 'string' ? JSON.parse(r.crosspost_source || 'null') : (r.crosspost_source || null)
                }));
                return enrichMessagesWithRetention(mapped);
            } catch (e) {}
        }
        return memoryMessages[channelId] || [];
    };

    const messageRateLimitMap = {};
    const messageLastContentMap = {};

    const createMessageHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const access = await requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const body = req.body || {};
        if (!body.content && (!body.attachments || body.attachments.length === 0)) {
            return reply.status(400).send({ message: 'Content or attachment is required' });
        }
        const callerId = access.userId;
        const effectiveSenderId = callerId;
        if (body.content && typeof body.content === 'string') {
            const senderPlan = await getEffectiveUserPlan(effectiveSenderId);
            const maxChars = getMaxMessageCharsForPlan(senderPlan);
            if (body.content.length > maxChars) {
                return reply.status(400).send({ message: `Pesan terlalu panjang. Maksimal ${maxChars.toLocaleString('id-ID')} karakter.` });
            }
        }
        const clientKey = callerId;
        const now = Date.now();
        if (!messageRateLimitMap[clientKey]) messageRateLimitMap[clientKey] = [];
        messageRateLimitMap[clientKey] = messageRateLimitMap[clientKey].filter(t => now - t < 5000);
        if (messageRateLimitMap[clientKey].length >= 5) {
            return reply.status(429).send({ message: 'Terlalu cepat mengirim pesan. Harap tunggu beberapa detik.' });
        }
        messageRateLimitMap[clientKey].push(now);

        const ds = await getDb();
        const policyCtx = buildPolicyCtx(ds);

        // DM Permissions, Game Invites, Age-Restricted Commands & Spam Filter Enforcement
        let dmPolicy = null;
        if (typeof channelId === 'string' && (channelId.startsWith('dm-') || channelId.startsWith('dm_'))) {
            const peerId = body.recipientId || body.dmUserId || extractDmPeerId(channelId, effectiveSenderId);
            if (effectiveSenderId && peerId && effectiveSenderId !== peerId) {
                dmPolicy = await evaluateDirectMessagePolicy(policyCtx, {
                    channelId,
                    senderId: effectiveSenderId,
                    peerId,
                    content: body.content || '',
                    attachments: body.attachments || [],
                    isGameInvite: Boolean(body.isGameInvite),
                    isAgeRestrictedCommand: Boolean(body.isAgeRestrictedCommand),
                    isExplicitSpam: Boolean(body.isSpam),
                });

                if (dmPolicy.action === 'reject') {
                    return reply.status(dmPolicy.status || 403).send({
                        error: dmPolicy.error || 'DM_REJECTED',
                        message: dmPolicy.message || 'Pesan langsung ditolak oleh pengaturan penerima.',
                    });
                }

                if (dmPolicy.action === 'queue_request') {
                    const reqId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                    const sName = body.senderName || req.principal?.name || 'Pengguna Anticeil';
                    const sUsername = body.senderUsername || req.principal?.username || (body.senderEmail ? body.senderEmail.split('@')[0] : 'pengguna');
                    const sAvatar = body.senderAvatar || req.principal?.imageUrl || null;
                    const previewText = body.content || (body.attachments?.[0]?.name ? `[Lampiran: ${body.attachments[0].name}]` : '');
                    let queuedDb = false;

                    if (ds && dbReady) {
                        try {
                            await ds.query(
                                `INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, sender_username, sender_avatar, initial_message, is_spam, mutual_servers, created_at)
                                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
                                [reqId, peerId, effectiveSenderId, sName, sUsername, sAvatar, previewText, Boolean(dmPolicy.isSpam), Number(dmPolicy.mutualServers || 0)]
                            );
                            queuedDb = true;
                        } catch {}
                    }
                    if (!queuedDb) {
                        const existingKvReqs = await kvGetMessageRequests();
                        existingKvReqs.unshift({
                            id: reqId,
                            receiverId: peerId,
                            senderId: effectiveSenderId,
                            senderName: sName,
                            senderUsername: sUsername,
                            senderAvatar: sAvatar,
                            initialMessage: previewText,
                            isSpam: Boolean(dmPolicy.isSpam),
                            mutualServers: Number(dmPolicy.mutualServers || 0),
                            channelId,
                            createdAt: new Date().toISOString(),
                        });
                        await kvSaveMessageRequests(existingKvReqs);
                    }
                    if (app.io) {
                        app.io.emit('COMMUNITY_MESSAGE_REQUEST_CREATED', {
                            id: reqId,
                            receiverId: peerId,
                            senderId: effectiveSenderId,
                            senderName: sName,
                            isSpam: Boolean(dmPolicy.isSpam),
                        });
                    }
                    return reply.status(202).send({
                        queuedAsMessageRequest: true,
                        requestId: reqId,
                        isSpam: Boolean(dmPolicy.isSpam),
                        message: dmPolicy.isSpam
                            ? 'Pesan diarahkan ke folder Spam penerima berdasarkan pengaturan Filter Spam mereka.'
                            : 'Pesan dikirim sebagai Permintaan Pesan menunggu persetujuan penerima.',
                    });
                }
            }
        }

        // AutoMod, Timeout & Colony Safety Interceptor (PostgreSQL + KV parity)
        const modCtx = buildModerationCtx(ds);
        const safetyContext = await loadColonySafetyContext(modCtx, { channelId });
        const resolvedHubId = safetyContext.hubId || null;
        if (resolvedHubId && resolvedHubId !== 'anticeil' && effectiveSenderId !== 'system') {
            let verifiedSenderRole = 'member';
            const ownerId = safetyContext.hubRow?.owner_id || safetyContext.hubRow?.ownerId || null;
            if (ownerId && String(ownerId) === String(effectiveSenderId)) {
                verifiedSenderRole = 'owner';
            } else if (body.senderRole === 'bot' || body.senderRole === 'system') {
                verifiedSenderRole = body.senderRole;
            } else {
                let dbRole = memoryHubMembers?.[resolvedHubId]?.[effectiveSenderId] || null;
                if (!dbRole && ds && dbReady) {
                    try {
                        const mRows = await ds.query(
                            'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
                            [resolvedHubId, effectiveSenderId]
                        );
                        if (mRows?.[0]?.role) dbRole = String(mRows[0].role);
                    } catch {}
                }
                verifiedSenderRole = dbRole || 'member';
            }
            const safetyDecision = await evaluateColonySafetyContent(modCtx, {
                hubId: resolvedHubId,
                channelId,
                senderId: effectiveSenderId,
                senderName: body.senderName || 'Pengguna Anticeil',
                senderRole: verifiedSenderRole,
                content: body.content || '',
                attachments: body.attachments || [],
            });
            if (!safetyDecision.allowed) {
                return reply.status(safetyDecision.status).send({
                    error: safetyDecision.error,
                    rule: safetyDecision.rule,
                    matchedKeyword: safetyDecision.matchedKeyword,
                    message: safetyDecision.message,
                });
            }
        }

        const id = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        const classified = classifyMessageSensitivity(body.content, body.attachments, body.sensitivity, {
            scanSafeDm: Boolean(dmPolicy?.shouldScanSafeDm),
        });
        const newMessage = {
            id,
            channelId,
            senderId: effectiveSenderId || body.senderId || 'anon-user',
            senderName: body.senderName || 'Pengguna Anticeil',
            senderEmail: body.senderEmail || 'user@anticeil.com',
            senderAvatar: body.senderAvatar || null,
            senderRole: body.senderRole || 'member',
            content: body.content || '',
            createdAt: new Date().toISOString(),
            attachments: classified.annotatedAttachments,
            ...(classified.sensitivity ? { sensitivity: classified.sensitivity } : {}),
            ...(classified.dmSafetyFlag ? { dmSafetyFlag: classified.dmSafetyFlag } : {}),
            reactions: {},
            superReactions: {},
            replyTo: body.replyTo || null
        };

        newMessage.attachments = await registerMessageMediaAttachments({
            channelId,
            hubId: resolvedHubId,
            messageId: id,
            senderId: newMessage.senderId,
            attachments: newMessage.attachments,
        });

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, super_reactions, created_at, reply_to) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)',
                    [
                        id,
                        channelId,
                        newMessage.senderId,
                        newMessage.senderName,
                        newMessage.senderEmail,
                        newMessage.senderAvatar,
                        newMessage.senderRole,
                        newMessage.content,
                        JSON.stringify(newMessage.attachments),
                        JSON.stringify(newMessage.reactions),
                        JSON.stringify(newMessage.superReactions),
                        newMessage.createdAt,
                        newMessage.replyTo ? JSON.stringify(newMessage.replyTo) : null
                    ]
                );
            } catch (e) {}
        }
        if (!memoryMessages[channelId]) memoryMessages[channelId] = [];
        memoryMessages[channelId].push(newMessage);
        await persistCoreStoreKv('messages', memoryMessages);

        if (app.io) {
            app.io.emit('COMMUNITY_CHAT_MESSAGE', newMessage);
        }
        const isCurrentChannel = true;
        try {
            if (newMessage.replyTo && newMessage.replyTo.senderId && newMessage.replyTo.senderId !== newMessage.senderId) {
                const meta = await resolveChannelMeta(ds, channelId);
                await dispatchUserNotifications({
                    ds,
                    dbReady,
                    app,
                    recipientIds: [newMessage.replyTo.senderId],
                    actorId: newMessage.senderId,
                    actorName: newMessage.senderName,
                    actorAvatar: newMessage.senderAvatar,
                    type: 'reply',
                    title: `Balasan di #${meta.channelName}`,
                    summary: `${newMessage.senderName} membalas: "${String(newMessage.content || '[Lampiran]').slice(0, 80)}"`,
                    channelId,
                    channelName: meta.channelName,
                    colonyId: meta.hubId === 'anticeil' ? null : meta.hubId,
                    hubName: meta.hubName,
                    messageId: id,
                    isMention: false,
                });
            }
            // Dispatch Colony notification honoring Colony's defaultNotifications ('all' vs 'mentions') and per-member prefs
            if (isCurrentChannel && !String(channelId).startsWith('dm-') && !String(channelId).startsWith('dm_') && !String(channelId).startsWith('gdm-')) {
                const meta = await resolveChannelMeta(ds, channelId);
                if (meta.hubId && meta.hubId !== 'anticeil' && newMessage.senderId !== 'system') {
                    const lowerText = String(newMessage.content || '').toLowerCase();
                    const isEveryone = lowerText.includes('@everyone') || lowerText.includes('@here');
                    const mentionTokens = Array.from(lowerText.matchAll(/@([a-z0-9_.-]{2,32})/g)).map((m) => m[1]);
                    const memberIdsSet = new Set();
                    if (ds && dbReady) {
                        try {
                            const mRows = await ds.query(
                                'SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 200',
                                [meta.hubId]
                            );
                            for (const r of mRows || []) {
                                if (r.user_id) memberIdsSet.add(r.user_id);
                            }
                        } catch {}
                    }
                    const memMap = memoryHubMembers[meta.hubId] || {};
                    for (const uid of Object.keys(memMap)) {
                        memberIdsSet.add(uid);
                    }
                    const memberList = Array.from(memberIdsSet).filter((uid) => uid && uid !== newMessage.senderId && uid !== 'default-user');
                    if (memberList.length > 0) {
                        const mentionMatches = [];
                        const nonMentionTargets = [];
                        for (const uid of memberList) {
                            let matchedByMention = isEveryone;
                            if (!matchedByMention && mentionTokens.length > 0) {
                                const prof = await getDbUserProfile(ds, uid).catch(() => null);
                                const uname = String(prof?.username || prof?.email?.split('@')[0] || '').toLowerCase();
                                const dname = String(prof?.name || '').toLowerCase().replace(/\s+/g, '');
                                if ((uname && mentionTokens.includes(uname)) || (dname && mentionTokens.includes(dname))) {
                                    matchedByMention = true;
                                }
                            }
                            if (matchedByMention) mentionMatches.push(uid);
                            else nonMentionTargets.push(uid);
                        }
                        if (mentionMatches.length > 0) {
                            await dispatchUserNotifications({
                                ds,
                                dbReady,
                                app,
                                recipientIds: mentionMatches,
                                actorId: newMessage.senderId,
                                actorName: newMessage.senderName,
                                actorAvatar: newMessage.senderAvatar,
                                type: 'mention',
                                title: `Sebutan di #${meta.channelName} (${meta.hubName})`,
                                summary: `${newMessage.senderName}: "${String(newMessage.content || '[Lampiran]').slice(0, 90)}"`,
                                channelId,
                                channelName: meta.channelName,
                                colonyId: meta.hubId,
                                hubName: meta.hubName,
                                messageId: id,
                                isMention: true,
                                isEveryone,
                            });
                        }
                        if (nonMentionTargets.length > 0) {
                            await dispatchUserNotifications({
                                ds,
                                dbReady,
                                app,
                                recipientIds: nonMentionTargets,
                                actorId: newMessage.senderId,
                                actorName: newMessage.senderName,
                                actorAvatar: newMessage.senderAvatar,
                                type: 'message',
                                title: `Pesan baru di #${meta.channelName} (${meta.hubName})`,
                                summary: `${newMessage.senderName}: "${String(newMessage.content || '[Lampiran]').slice(0, 90)}"`,
                                channelId,
                                channelName: meta.channelName,
                                colonyId: meta.hubId,
                                hubName: meta.hubName,
                                messageId: id,
                                isMention: false,
                            });
                        }
                    }
                }
            }
        } catch (e) {}
        try {
            await deliverFollowedChannelCrossposts({ sourceChannelId: channelId, sourceMessage: newMessage });
        } catch (e) {}
        return newMessage;
    };

    const deleteMessageHandler = async (req, reply) => {
        await ensureTables();
        const reqUserId = requireAuth(req, reply);
        if (!reqUserId) return;
        const { id } = req.params;
        const scope = String(req.query?.scope || req.body?.scope || 'everyone').toLowerCase();
        let channelId = null;
        let msgSenderId = null;
        let msgSenderName = null;
        let msgPreview = '';
        const ds = await getDb();

        if (ds && dbReady) {
            try {
                const found = await ds.query('SELECT channel_id, sender_id, sender_name, content FROM anticeil_community_messages WHERE id = $1', [id]);
                if (found && found[0]) {
                    channelId = found[0].channel_id;
                    msgSenderId = found[0].sender_id || null;
                    msgSenderName = found[0].sender_name || null;
                    msgPreview = String(found[0].content || '').slice(0, 80);
                }
            } catch {}
        }
        if (!channelId) {
            for (const ch in memoryMessages) {
                const foundMem = memoryMessages[ch].find(m => m.id === id);
                if (foundMem) {
                    channelId = ch;
                    msgSenderId = foundMem.senderId || msgSenderId;
                    msgSenderName = foundMem.senderName || msgSenderName;
                    msgPreview = String(foundMem.content || '').slice(0, 80);
                    break;
                }
            }
        }
        if (!channelId) {
            return reply.status(404).send({ message: 'Pesan tidak ditemukan.' });
        }

        const modCtx = buildModerationCtx(ds);
        const chAccess = await verifyChannelAccess(modCtx, reqUserId, channelId);
        if (!chAccess.ok) {
            return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
        }
        const delMeta = await loadColonySafetyContext(modCtx, { channelId });
        const isAuthor = Boolean(msgSenderId && String(msgSenderId) === reqUserId);
        const isModeratorDelete = Boolean(scope !== 'me' && delMeta.hubId && !isAuthor);
        if (scope !== 'me' && !isAuthor) {
            if (!delMeta.hubId || delMeta.hubId === 'anticeil') {
                return reply.status(403).send({ error: 'FORBIDDEN', message: 'Anda hanya dapat menghapus pesan milik sendiri.' });
            }
            const perm = await assertColonyModerationPermission(req, modCtx, delMeta.hubId, 'manage_messages');
            if (!perm.ok) {
                return reply.status(perm.status).send({ error: perm.error, message: perm.message });
            }
        }

        if (ds && dbReady) {
            try {
                if (scope === 'me' && reqUserId && reqUserId !== 'default-user') {
                    await ds.query(
                        `INSERT INTO anticeil_message_hides (message_id, user_id, hidden_at)
                         VALUES ($1, $2, NOW())
                         ON CONFLICT (message_id, user_id) DO NOTHING`,
                        [id, reqUserId]
                    );
                    if (app.io) {
                        app.io.emit('COMMUNITY_MESSAGE_DELETED', { id, channelId, deletedForUserId: reqUserId });
                    }
                    return { success: true, id, channelId, scope: 'me' };
                }
                await ds.query('DELETE FROM anticeil_community_messages WHERE id = $1', [id]);
                await ds.query('DELETE FROM anticeil_message_hides WHERE message_id = $1', [id]);
            } catch (e) {}
        }
        for (const ch in memoryMessages) {
            const idx = memoryMessages[ch].findIndex(m => m.id === id);
            if (idx >= 0) {
                channelId = ch;
                memoryMessages[ch].splice(idx, 1);
                break;
            }
        }
        await persistCoreStoreKv('messages', memoryMessages);
        if (isModeratorDelete && delMeta.hubId) {
            await auditAction(req, ds, delMeta.hubId, 'MESSAGE_DELETED', msgSenderName || msgSenderId || id, {
                _targetId: msgSenderId || id,
                messageId: id,
                channelId,
                preview: msgPreview,
            });
        }
        if (app.io) {
            app.io.emit('COMMUNITY_MESSAGE_DELETED', { id, channelId });
        }
        return { success: true, id, channelId, scope: 'everyone' };
    };

    const clearDmHistoryHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params || {};
        const peerId = req.query?.peerId ? String(req.query.peerId) : '';
        const userId = requireAuth(req, reply);
        if (!userId) return;
        if (!channelId || !String(channelId).startsWith('dm-')) {
            return reply.status(400).send({ message: 'Hanya riwayat DM yang dapat dihapus dari endpoint ini.' });
        }
        const dmAccess = await requireChannelMembership(req, reply, channelId);
        if (!dmAccess) return;
        const candidateIds = new Set([String(channelId)]);
        if (peerId) {
            const sorted = [String(userId), peerId].sort();
            candidateIds.add(`dm-${sorted[0]}-${sorted[1]}`);
            candidateIds.add(`dm-${userId}-${peerId}`);
            candidateIds.add(`dm-${peerId}-${userId}`);
            candidateIds.add(`dm-${peerId}`);
            candidateIds.add(`dm-${userId}`);
        }
        const idsArr = Array.from(candidateIds);
        const ds = await getDb();
        let permanentlyDeleted = false;
        if (ds && dbReady) {
            try {
                for (const chId of idsArr) {
                    await ds.query(
                        `INSERT INTO anticeil_dm_clears (channel_id, user_id, cleared_at)
                         VALUES ($1, $2, NOW())
                         ON CONFLICT (channel_id, user_id)
                         DO UPDATE SET cleared_at = NOW()`,
                        [chId, String(userId)]
                    );
                }
                if (peerId) {
                    const clearCheck = await ds.query(
                        `SELECT
                            MAX(CASE WHEN user_id = $2 THEN cleared_at END) AS my_cleared,
                            MAX(CASE WHEN user_id = $3 THEN cleared_at END) AS peer_cleared
                         FROM anticeil_dm_clears
                         WHERE channel_id = ANY($1) AND user_id IN ($2, $3)`,
                        [idsArr, String(userId), peerId]
                    );
                    const myCleared = clearCheck?.[0]?.my_cleared;
                    const peerCleared = clearCheck?.[0]?.peer_cleared;
                    if (myCleared && peerCleared) {
                        const cutoff = new Date(myCleared) < new Date(peerCleared) ? myCleared : peerCleared;
                        await ds.query(
                            'DELETE FROM anticeil_community_messages WHERE channel_id = ANY($1) AND created_at <= $2',
                            [idsArr, cutoff]
                        );
                        permanentlyDeleted = true;
                    }
                }
            } catch (e) {
                app.log.error({ e }, '[clearDmHistoryHandler] Error clearing DM history');
            }
        }
        if (!ds || !dbReady || permanentlyDeleted) {
            for (const chId of idsArr) {
                if (memoryMessages[chId]) {
                    delete memoryMessages[chId];
                }
            }
            await persistCoreStoreKv('messages', memoryMessages);
        }
        if (app.io) {
            app.io.emit('COMMUNITY_DM_HISTORY_CLEARED', { channelId: String(channelId), candidateIds: idsArr, clearedBy: userId });
        }
        return reply.send({ success: true, channelId, clearedIds: idsArr, permanentlyDeleted });
    };

    const toggleReactionHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const { emoji, isSuper } = req.body || {};
        const superMode = Boolean(isSuper);
        if (superMode) {
            const plan = await getEffectiveUserPlan(userId);
            if (plan === 'free') {
                return reply.status(403).send({
                    error: 'SUPER_REACTION_REQUIRES_PAID',
                    message: 'Super Reactions tersedia untuk pelanggan Pollen, Nectar, dan Royal Enterprise.',
                });
            }
        }
        let reactions = {};
        let superReactions = {};
        let channelId = null;
        let msgSenderId = null;
        let msgContent = '';
        let addedReaction = false;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const found = await ds.query('SELECT channel_id, reactions, super_reactions, sender_id, content FROM anticeil_community_messages WHERE id = $1', [id]);
                if (found && found[0]) {
                    channelId = found[0].channel_id;
                    msgSenderId = found[0].sender_id || null;
                    msgContent = found[0].content || '';
                    const raw = found[0].reactions;
                    reactions = typeof raw === 'string' ? JSON.parse(raw || '{}') : (raw || {});
                    const rawSuper = found[0].super_reactions;
                    superReactions = typeof rawSuper === 'string' ? JSON.parse(rawSuper || '{}') : (rawSuper || {});
                }
            } catch (e) {}
        }
        if (!channelId) {
            for (const ch in memoryMessages) {
                const msg = memoryMessages[ch].find(m => m.id === id);
                if (msg) {
                    channelId = ch;
                    break;
                }
            }
        }
        if (channelId) {
            const acc = await verifyChannelAccess(buildModerationCtx(ds), userId, channelId);
            if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
        }
        if (!channelId) {
            for (const ch in memoryMessages) {
                const msg = memoryMessages[ch].find(m => m.id === id);
                if (msg) {
                    channelId = ch;
                    msgSenderId = msg.senderId || msgSenderId;
                    msgContent = msg.content || msgContent;
                    reactions = { ...(msg.reactions || {}) };
                    superReactions = { ...(msg.superReactions || {}) };
                    break;
                }
            }
        }
        if (channelId) {
            const modCtx = buildModerationCtx(ds);
            const safetyCtx = await loadColonySafetyContext(modCtx, { channelId });
            if (safetyCtx.hubId) {
                const activeTimeout = await getActiveMemberTimeout(modCtx, safetyCtx.hubId, userId);
                if (activeTimeout) {
                    return reply.status(403).send({
                        error: 'USER_TIMED_OUT',
                        message: `Anda tidak dapat memberikan reaksi karena sedang dalam timeout hingga ${new Date(activeTimeout.until).toLocaleString('id-ID')}.`,
                    });
                }
            }
        }
        if (emoji) {
            const targetBucket = superMode ? superReactions : reactions;
            const list = targetBucket[emoji] || [];
            if (list.includes(userId)) {
                targetBucket[emoji] = list.filter(u => u !== userId);
                if (targetBucket[emoji].length === 0) delete targetBucket[emoji];
            } else {
                targetBucket[emoji] = [...list, userId];
                addedReaction = true;
            }
        }
        if (ds && dbReady) {
            try {
                await ds.query('UPDATE anticeil_community_messages SET reactions = $1, super_reactions = $2 WHERE id = $3', [
                    JSON.stringify(reactions),
                    JSON.stringify(superReactions),
                    id,
                ]);
            } catch (e) {}
        }
        if (channelId && memoryMessages[channelId]) {
            const msg = memoryMessages[channelId].find(m => m.id === id);
            if (msg) {
                msg.reactions = reactions;
                msg.superReactions = superReactions;
            }
            await persistCoreStoreKv('messages', memoryMessages);
        }
        if (app.io) {
            app.io.emit('COMMUNITY_REACTION_UPDATED', { id, channelId, reactions, superReactions });
        }
        if (addedReaction && emoji && msgSenderId && msgSenderId !== userId) {
            try {
                const reactor = await resolveActorIdentity({
                    req,
                    ds,
                    dbReady,
                    getDbUserProfile,
                    getReqUserId,
                    fallbackName: req.body?.userName || 'Anggota',
                });
                const meta = await resolveChannelMeta(ds, channelId);
                await dispatchUserNotifications({
                    ds,
                    dbReady,
                    app,
                    recipientIds: [msgSenderId],
                    actorId: reactor.actorId || userId,
                    actorName: reactor.actorName,
                    actorAvatar: reactor.actorAvatar,
                    type: 'reaction',
                    title: `Reaksi ${emoji} di #${meta.channelName}`,
                    summary: `${reactor.actorName} bereaksi ${emoji} pada pesan Anda: "${String(msgContent || '[Lampiran]').slice(0, 70)}"`,
                    channelId,
                    channelName: meta.channelName,
                    colonyId: meta.hubId === 'anticeil' ? null : meta.hubId,
                    hubName: meta.hubName,
                    messageId: id,
                    messageOwnerId: msgSenderId,
                    isMention: false,
                });
            } catch (e) {}
        }
        return { id, channelId, reactions, superReactions };
    };

    // --- PINNED MESSAGES HANDLERS ---
    const getPinsHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const access = await requireChannelMembership(req, reply, channelId);
        if (!access) return;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_messages WHERE channel_id = $1 AND is_pinned = true ORDER BY pinned_at DESC LIMIT 50',
                    [channelId]
                );
                return (rows || []).map(r => ({
                    id: r.id,
                    channelId: r.channel_id,
                    senderId: r.sender_id,
                    senderName: r.sender_name,
                    senderEmail: r.sender_email,
                    senderAvatar: r.sender_avatar || null,
                    senderRole: r.sender_role || 'member',
                    content: r.content,
                    createdAt: (r.created_at instanceof Date) ? r.created_at.toISOString() : String(r.created_at),
                    attachments: typeof r.attachments === 'string' ? JSON.parse(r.attachments || '[]') : (r.attachments || []),
                    reactions: typeof r.reactions === 'string' ? JSON.parse(r.reactions || '{}') : (r.reactions || {}),
                    superReactions: typeof r.super_reactions === 'string' ? JSON.parse(r.super_reactions || '{}') : (r.super_reactions || {}),
                    isPinned: true,
                    pinnedAt: r.pinned_at ? ((r.pinned_at instanceof Date) ? r.pinned_at.toISOString() : String(r.pinned_at)) : null,
                    pinnedBy: r.pinned_by || null,
                    replyTo: typeof r.reply_to === 'string' ? JSON.parse(r.reply_to || 'null') : (r.reply_to || null),
                    crosspostSource: typeof r.crosspost_source === 'string' ? JSON.parse(r.crosspost_source || 'null') : (r.crosspost_source || null)
                }));
            } catch (e) {}
        }
        const memList = memoryMessages[channelId] || [];
        return memList.filter(m => m.isPinned);
    };

    const togglePinHandler = async (req, reply) => {
        await ensureTables();
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        const { id, messageId, channelId: paramChannelId } = req.params;
        const targetId = id || messageId || req.body?.messageId;
        const body = req.body || {};
        const userName = body.userName || req.principal?.name || 'Admin';
        const channelId = body.channelId || paramChannelId;
        const ds = await getDb();
        let resolvedCh = channelId;
        if (!resolvedCh && ds && dbReady && targetId) {
            try {
                const f = await ds.query('SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1', [targetId]);
                resolvedCh = f?.[0]?.channel_id || resolvedCh;
            } catch {}
        }
        if (resolvedCh) {
            const acc = await verifyChannelAccess(buildModerationCtx(ds), callerId, resolvedCh);
            if (!acc.ok) return reply.status(acc.status || 403).send({ error: acc.error, message: acc.message });
            if (acc.hubId && acc.hubId !== 'anticeil') {
                const perm = await requireHubPerm(req, reply, acc.hubId, 'manage_messages');
                if (!perm) return;
            }
        }
        let updatedMsg = null;

        if (ds && dbReady && targetId) {
            try {
                const found = await ds.query('SELECT * FROM anticeil_community_messages WHERE id = $1', [targetId]);
                if (found && found.length > 0) {
                    const row = found[0];
                    const nextPinned = !row.is_pinned;
                    const now = new Date();
                    const pinnedAt = nextPinned ? now.toISOString() : null;
                    const pinnedBy = nextPinned ? userName : null;

                    await ds.query(
                        'UPDATE anticeil_community_messages SET is_pinned = $1, pinned_at = $2, pinned_by = $3, updated_at = $4 WHERE id = $5',
                        [nextPinned, pinnedAt, pinnedBy, now.toISOString(), targetId]
                    );

                    updatedMsg = {
                        id: row.id,
                        channelId: row.channel_id,
                        senderId: row.sender_id,
                        senderName: row.sender_name,
                        senderEmail: row.sender_email,
                        senderAvatar: row.sender_avatar || null,
                        senderRole: row.sender_role || 'member',
                        content: row.content,
                        createdAt: (row.created_at instanceof Date) ? row.created_at.toISOString() : String(row.created_at),
                        attachments: typeof row.attachments === 'string' ? JSON.parse(row.attachments || '[]') : (row.attachments || []),
                        reactions: typeof row.reactions === 'string' ? JSON.parse(row.reactions || '{}') : (row.reactions || {}),
                        isPinned: nextPinned,
                        pinnedAt,
                        pinnedBy,
                    };
                }
            } catch (e) {}
        }

        if (!updatedMsg && targetId) {
            for (const chId in memoryMessages) {
                const list = memoryMessages[chId];
                for (let i = 0; i < list.length; i++) {
                    if (list[i].id === targetId) {
                        list[i].isPinned = !list[i].isPinned;
                        list[i].pinnedAt = list[i].isPinned ? new Date().toISOString() : null;
                        list[i].pinnedBy = list[i].isPinned ? userName : null;
                        updatedMsg = list[i];
                        break;
                    }
                }
                if (updatedMsg) break;
            }
        }

        if (!updatedMsg) {
            return reply.status(404).send({ message: 'Message not found' });
        }

        if (updatedMsg) {
            const pinMeta = await resolveChannelMeta(ds, updatedMsg.channelId);
            if (pinMeta.hubId && pinMeta.hubId !== 'anticeil') {
                await auditAction(
                    req,
                    ds,
                    pinMeta.hubId,
                    updatedMsg.isPinned ? 'MESSAGE_PINNED' : 'MESSAGE_UNPINNED',
                    `#${pinMeta.channelName}`,
                    { _targetId: updatedMsg.id, messageId: updatedMsg.id, channelId: updatedMsg.channelId, content: (updatedMsg.content || '').slice(0, 60) }
                );
            }
        }

        if (app.io && updatedMsg) {
            app.io.emit('COMMUNITY_MESSAGE_PINNED', updatedMsg);
            if (!updatedMsg.isPinned) {
                app.io.emit('COMMUNITY_MESSAGE_UNPINNED', updatedMsg);
            }
            app.io.emit('COMMUNITY_MESSAGE_UPDATED', updatedMsg);
        }
        return updatedMsg;
    };

    const claimGiftHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const body = req.body || {};
        const userName = body.userName || 'You';
        const ds = await getDb();
        let updatedMsg = null;

        if (ds && dbReady && id) {
            try {
                const found = await ds.query('SELECT * FROM anticeil_community_messages WHERE id = $1', [id]);
                if (found && found.length > 0) {
                    const row = found[0];
                    let attachments = typeof row.attachments === 'string' ? JSON.parse(row.attachments || '[]') : (row.attachments || []);
                    attachments = attachments.map(att => {
                        if (att.type === 'gift') {
                            return {
                                ...att,
                                giftData: {
                                    ...(att.giftData || {}),
                                    claimed: true,
                                    claimedBy: userName,
                                    claimedAt: new Date().toISOString()
                                }
                            };
                        }
                        return att;
                    });
                    await ds.query('UPDATE anticeil_community_messages SET attachments = $1 WHERE id = $2', [JSON.stringify(attachments), id]);
                    updatedMsg = {
                        id: row.id,
                        channelId: row.channel_id,
                        attachments
                    };
                }
            } catch (e) {}
        }
        if (!updatedMsg && id) {
            for (const chId of Object.keys(memoryMessages)) {
                const list = memoryMessages[chId] || [];
                const idx = list.findIndex(m => m.id === id);
                if (idx >= 0 && Array.isArray(list[idx].attachments)) {
                    list[idx].attachments = list[idx].attachments.map(att =>
                        att?.type === 'gift'
                            ? { ...att, giftData: { ...(att.giftData || {}), claimed: true, claimedBy: userName, claimedAt: new Date().toISOString() } }
                            : att
                    );
                    updatedMsg = { id, channelId: chId, attachments: list[idx].attachments };
                    await persistCoreStoreKv('messages', memoryMessages);
                    break;
                }
            }
        }
        if (app.io && updatedMsg) {
            app.io.emit('COMMUNITY_GIFT_CLAIMED', updatedMsg);
        }
        return { success: true, messageId: id, claimedBy: userName };
    };

    // --- CHANNEL & COLONY NOTIFICATIONS HANDLERS ---
    const getChannelNotificationsHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const userId = getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const ds = await getDb();
        return getChannelNotificationPref(ds, dbReady, userId, channelId);
    };

    const updateChannelNotificationsHandler = async (req, reply) => {
        await ensureTables();
        const { channelId } = req.params;
        const userId = getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const ds = await getDb();
        return setChannelNotificationPref(ds, dbReady, app, userId, channelId, req.body || {});
    };

    const getColonyNotificationsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const colonyId = req.params?.hubId || req.params?.colonyId || req.params?.id;
        const userId = getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const hub = await loadHubRecordById(ds, colonyId);
        const eng = normalizeEngagementSettings(hub?.engagementSettings);
        return getColonyNotificationPref(userId, colonyId, eng.defaultNotifications);
    };

    const updateColonyNotificationsHandler = async (req, reply) => {
        await ensureTables();
        const colonyId = req.params?.hubId || req.params?.colonyId || req.params?.id;
        const userId = getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        return setColonyNotificationPref(app, userId, colonyId, req.body || {});
    };

    // --- SERVER CUSTOM EMOJIS & STICKERS HANDLERS ---
    const getHubEmojisHandler = async (req) => {
        await ensureTables();
        const { hubId } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                if (Array.isArray(rows) && rows.length > 0) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        code: r.code,
                        url: r.url,
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        const kvEmojis = await kvGet(`colony_emojis_${hubId}`, []);
        const mem = memoryEmojis[hubId] || [];
        const merged = [...mem, ...(Array.isArray(kvEmojis) ? kvEmojis : [])];
        return Array.from(new Map(merged.filter(Boolean).map(e => [e.id || e.name, e])).values());
    };

    const getUsableEmojisHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const plan = await getEffectiveUserPlan(userId);
        const crossColonyUnlocked = plan !== 'free';
        const ds = await getDb();
        const results = [];
        const seen = new Set();

        const pushEmoji = (e, hubName) => {
            if (!e || (!e.id && !e.name)) return;
            const key = e.id || `${e.hubId}:${e.name}`;
            if (seen.has(key)) return;
            seen.add(key);
            results.push({ ...e, hubName: hubName || e.hubName || 'Colony' });
        };

        if (ds && dbReady) {
            try {
                const hubRows = await ds.query(
                    `SELECT DISTINCT h.id, h.name
                     FROM anticeil_community_hubs h
                     LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
                     WHERE h.owner_id = $1 OR m.user_id = $1 OR h.id = 'anticeil'`,
                    [userId]
                );
                const hubIds = (hubRows || []).map((h) => h.id);
                const hubNameMap = new Map((hubRows || []).map((h) => [h.id, h.name]));
                if (hubIds.length > 0) {
                    const emojiRows = await ds.query(
                        `SELECT * FROM anticeil_community_server_emojis WHERE hub_id = ANY($1) ORDER BY created_at DESC`,
                        [hubIds]
                    );
                    for (const r of emojiRows || []) {
                        pushEmoji({
                            id: r.id,
                            hubId: r.hub_id,
                            name: r.name,
                            code: r.code,
                            url: r.url,
                            createdAt: r.created_at,
                        }, hubNameMap.get(r.hub_id));
                    }
                    for (const hid of hubIds) {
                        const kvList = await kvGet(`colony_emojis_${hid}`, []);
                        for (const item of Array.isArray(kvList) ? kvList : []) {
                            pushEmoji({ ...item, hubId: item.hubId || hid }, hubNameMap.get(hid));
                        }
                    }
                }
            } catch {}
        }

        for (const h of memoryHubs || []) {
            if (!h) continue;
            const isMember =
                h.id === 'anticeil' ||
                h.ownerId === userId ||
                (Array.isArray(h.members) && h.members.includes(userId)) ||
                Boolean(memoryHubMembers?.[h.id]?.[userId]);
            if (!isMember) continue;
            const kvList = await kvGet(`colony_emojis_${h.id}`, []);
            const memList = memoryEmojis[h.id] || [];
            for (const item of [...memList, ...(Array.isArray(kvList) ? kvList : [])]) {
                pushEmoji({ ...item, hubId: item?.hubId || h.id }, h.name);
            }
        }

        return {
            crossColonyUnlocked,
            plan,
            emojis: results,
        };
    };

    const createHubEmojiHandler = async (req, reply) => {
        await ensureTables();
        const { hubId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, code, url } = req.body || {};
        const id = `emj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ds = await getDb();
        if (ds && dbReady && name && url) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
                    [id, hubId, name, code || `:${name}:`, url]
                );
            } catch (e) {}
        }
        const emojiObj = { id, hubId, name, code: code || `:${name}:`, url, createdAt: new Date().toISOString() };
        if (name && url) {
            if (!memoryEmojis[hubId]) memoryEmojis[hubId] = [];
            memoryEmojis[hubId].unshift(emojiObj);
            const kvList = await kvGet(`colony_emojis_${hubId}`, []);
            await kvSet(`colony_emojis_${hubId}`, [emojiObj, ...(Array.isArray(kvList) ? kvList : [])]);
        }
        if (hubId) {
            await auditAction(req, ds, hubId, 'EMOJI_CREATED', name || emojiObj.code, { _targetId: id, code: emojiObj.code });
        }
        return { success: true, ...emojiObj };
    };

    const getHubStickersHandler = async (req) => {
        await ensureTables();
        const { hubId } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_server_stickers WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                const mapped = (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    name: r.name,
                    url: r.url,
                    tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || []),
                    createdAt: r.created_at
                }));
                if (mapped.length > 0) return mapped;
            } catch (e) {}
        }
        return memoryStickers[hubId] || [];
    };

    const createHubStickerHandler = async (req, reply) => {
        await ensureTables();
        const { hubId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, url, tags = [] } = req.body || {};
        const id = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const ds = await getDb();
        if (ds && dbReady && name && url) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_server_stickers (id, hub_id, name, url, tags, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
                    [id, hubId, name, url, JSON.stringify(tags)]
                );
            } catch (e) {}
        }
        const newStk = { id, hubId, name, url, tags, createdAt: new Date().toISOString() };
        if (hubId && name) {
            if (!memoryStickers[hubId]) memoryStickers[hubId] = [];
            memoryStickers[hubId].unshift(newStk);
            await persistCoreStoreKv('stickers', memoryStickers);
            await auditAction(req, ds, hubId, 'STICKER_CREATED', name, { _targetId: id });
        }
        return { success: true, ...newStk };
    };

    const deleteHubStickerHandler = async (req, reply) => {
        await ensureTables();
        const { hubId: paramHubId, stickerId } = req.params;
        const ds = await getDb();
        let resolvedHubId = paramHubId || null;
        if (!resolvedHubId && ds && dbReady && stickerId) {
            try {
                const f = await ds.query('SELECT hub_id FROM anticeil_community_server_stickers WHERE id = $1 LIMIT 1', [stickerId]);
                resolvedHubId = f?.[0]?.hub_id || resolvedHubId;
            } catch {}
        }
        if (resolvedHubId) {
            const perm = await requireHubPerm(req, reply, resolvedHubId, 'manage_colony');
            if (!perm) return;
        } else if (!requireAuth(req, reply)) {
            return;
        }
        let stickerName = stickerId;
        if (ds && dbReady && stickerId) {
            try {
                const found = await ds.query('SELECT hub_id, name FROM anticeil_community_server_stickers WHERE id = $1 LIMIT 1', [stickerId]);
                if (found?.[0]) {
                    resolvedHubId = resolvedHubId || found[0].hub_id;
                    stickerName = found[0].name || stickerId;
                }
                await ds.query('DELETE FROM anticeil_community_server_stickers WHERE id = $1', [stickerId]);
            } catch (e) {}
        }
        for (const hid of Object.keys(memoryStickers)) {
            const hit = (memoryStickers[hid] || []).find(s => s.id === stickerId);
            if (hit) {
                resolvedHubId = resolvedHubId || hid;
                stickerName = hit.name || stickerName;
            }
            memoryStickers[hid] = (memoryStickers[hid] || []).filter(s => s.id !== stickerId);
        }
        await persistCoreStoreKv('stickers', memoryStickers);
        if (resolvedHubId) {
            await auditAction(req, ds, resolvedHubId, 'STICKER_DELETED', stickerName, { _targetId: stickerId });
        }
        if (app.io) app.io.emit('COMMUNITY_STICKER_DELETED', { stickerId });
        return { success: true, id: stickerId };
    };

    const updateHubStickerHandler = async (req, reply) => {
        await ensureTables();
        const { hubId, stickerId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, tags } = req.body || {};
        const cleanName = name !== undefined ? String(name).trim().slice(0, 32) : undefined;
        if (cleanName !== undefined && !cleanName) {
            return reply.status(400).send({ message: 'Nama stiker tidak boleh kosong' });
        }
        const ds = await getDb();
        if (ds && dbReady && stickerId) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_server_stickers
                     SET name = COALESCE($1, name),
                         tags = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE tags END
                     WHERE id = $3`,
                    [cleanName ?? null, Array.isArray(tags) ? JSON.stringify(tags) : null, stickerId]
                );
            } catch (e) {}
        }
        if (memoryStickers[hubId]) {
            memoryStickers[hubId] = memoryStickers[hubId].map(s =>
                s.id === stickerId
                    ? { ...s, ...(cleanName ? { name: cleanName } : {}), ...(Array.isArray(tags) ? { tags } : {}) }
                    : s
            );
            await persistCoreStoreKv('stickers', memoryStickers);
        }
        const payload = { id: stickerId, hubId, ...(cleanName ? { name: cleanName } : {}), ...(Array.isArray(tags) ? { tags } : {}) };
        if (hubId) {
            await auditAction(req, ds, hubId, 'STICKER_UPDATED', cleanName || stickerId, { _targetId: stickerId });
        }
        if (app.io) app.io.emit('COMMUNITY_STICKER_UPDATED', payload);
        return { success: true, ...payload };
    };

    const updateHubEmojiHandler = async (req, reply) => {
        await ensureTables();
        const { hubId, emojiId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name } = req.body || {};
        const cleanName = String(name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
        if (!cleanName) {
            return reply.status(400).send({ message: 'Nama emoji tidak valid' });
        }
        const code = `:${cleanName}:`;
        const ds = await getDb();
        if (ds && dbReady && emojiId) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_server_emojis SET name = $1, code = $2 WHERE id = $3',
                    [cleanName, code, emojiId]
                );
            } catch (e) {}
        }
        if (memoryEmojis[hubId]) {
            memoryEmojis[hubId] = memoryEmojis[hubId].map(e => e.id === emojiId ? { ...e, name: cleanName, code } : e);
        }
        const kvEmojisUpd = await kvGet(`colony_emojis_${hubId}`, []);
        if (Array.isArray(kvEmojisUpd) && kvEmojisUpd.length > 0) {
            await kvSet(`colony_emojis_${hubId}`, kvEmojisUpd.map(e => e.id === emojiId ? { ...e, name: cleanName, code } : e));
        }
        const payload = { id: emojiId, hubId, name: cleanName, code };
        if (hubId) {
            await auditAction(req, ds, hubId, 'EMOJI_UPDATED', cleanName, { _targetId: emojiId, code });
        }
        if (app.io) app.io.emit('COMMUNITY_EMOJI_UPDATED', payload);
        return { success: true, ...payload };
    };

    const deleteHubEmojiHandler = async (req, reply) => {
        await ensureTables();
        const { hubId: paramHubId, emojiId } = req.params;
        const ds = await getDb();
        let resolvedHubId = paramHubId || null;
        if (!resolvedHubId) {
            for (const hid of Object.keys(memoryEmojis)) {
                if ((memoryEmojis[hid] || []).some(e => e.id === emojiId)) { resolvedHubId = hid; break; }
            }
        }
        if (!resolvedHubId && ds && dbReady && emojiId) {
            try {
                const f = await ds.query('SELECT hub_id FROM anticeil_community_server_emojis WHERE id = $1 LIMIT 1', [emojiId]);
                resolvedHubId = f?.[0]?.hub_id || resolvedHubId;
            } catch {}
        }
        if (resolvedHubId) {
            const perm = await requireHubPerm(req, reply, resolvedHubId, 'manage_colony');
            if (!perm) return;
        } else if (!requireAuth(req, reply)) {
            return;
        }
        let emojiName = emojiId;
        if (!resolvedHubId) {
            for (const hid of Object.keys(memoryEmojis)) {
                const hit = (memoryEmojis[hid] || []).find(e => e.id === emojiId);
                if (hit) { resolvedHubId = hid; emojiName = hit.name || emojiId; break; }
            }
        }
        if (ds && dbReady && emojiId) {
            try {
                const found = await ds.query('SELECT hub_id, name FROM anticeil_community_server_emojis WHERE id = $1 LIMIT 1', [emojiId]);
                if (found?.[0]) {
                    resolvedHubId = resolvedHubId || found[0].hub_id;
                    emojiName = found[0].name || emojiName;
                }
                await ds.query('DELETE FROM anticeil_community_server_emojis WHERE id = $1', [emojiId]);
            } catch (e) {}
        }
        for (const hid of Object.keys(memoryEmojis)) {
            memoryEmojis[hid] = (memoryEmojis[hid] || []).filter(e => e.id !== emojiId);
        }
        if (resolvedHubId) {
            const kvEmojisDel = await kvGet(`colony_emojis_${resolvedHubId}`, []);
            if (Array.isArray(kvEmojisDel)) {
                await kvSet(`colony_emojis_${resolvedHubId}`, kvEmojisDel.filter(e => e.id !== emojiId));
            }
            await auditAction(req, ds, resolvedHubId, 'EMOJI_DELETED', emojiName, { _targetId: emojiId });
        }
        if (app.io) app.io.emit('COMMUNITY_EMOJI_DELETED', { emojiId });
        return { success: true, id: emojiId };
    };

    // --- SOUNDBOARD HANDLERS ---
    const defaultColonySounds = [
        { id: 'def_airhorn', name: 'Airhorn', emoji: '🎺', volume: 0.8, soundType: 'airhorn' },
        { id: 'def_quack', name: 'Quack', emoji: '🦆', volume: 0.7, soundType: 'quack' },
        { id: 'def_tada', name: 'Tada 🎉', emoji: '🎉', volume: 0.8, soundType: 'tada' },
        { id: 'def_bonk', name: 'Bonk', emoji: '💥', volume: 0.9, soundType: 'bonk' },
        { id: 'def_ding', name: 'Bell Ding', emoji: '🔔', volume: 0.7, soundType: 'ding' },
    ];

    const getHubSoundsHandler = async (req) => {
        await ensureTables();
        const { hubId } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_server_sounds WHERE hub_id = $1 ORDER BY created_at ASC', [hubId]);
                if (rows && rows.length > 0) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        emoji: r.emoji || '🔊',
                        volume: Number(r.volume || 1.0),
                        url: r.sound_url,
                        soundType: r.sound_type || 'synthesized',
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        if (Array.isArray(memorySounds[hubId])) return memorySounds[hubId];
        return defaultColonySounds.map(s => ({ ...s, hubId }));
    };

    const createHubSoundHandler = async (req, reply) => {
        await ensureTables();
        const { hubId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, emoji = '🔊', volume = 1.0, url, soundType = 'synthesized' } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Nama suara wajib diisi' });

        const ds = await getDb();
        const id = `snd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const soundItem = {
            id,
            hubId,
            name,
            emoji,
            volume: Number(volume || 1.0),
            url: url || null,
            soundType,
            createdAt: new Date().toISOString()
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_server_sounds (id, hub_id, name, emoji, volume, sound_url, sound_type, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())',
                    [id, hubId, name, emoji, volume, url || null, soundType]
                );
            } catch (e) {}
        }
        if (!memorySounds[hubId]) memorySounds[hubId] = [...defaultColonySounds.map(s => ({ ...s, hubId }))];
        memorySounds[hubId].push(soundItem);
        await persistCoreStoreKv('sounds', memorySounds);
        if (hubId) {
            await auditAction(req, ds, hubId, 'SOUND_CREATED', name, { _targetId: id, emoji });
        }
        if (app.io) app.io.emit('COMMUNITY_SOUND_CREATED', { hubId, sound: soundItem });
        return reply.status(201).send(soundItem);
    };

    const updateHubSoundHandler = async (req, reply) => {
        await ensureTables();
        const { hubId, soundId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const { name, emoji, volume } = req.body || {};
        const cleanName = name !== undefined ? String(name).trim().slice(0, 32) : undefined;
        if (cleanName !== undefined && !cleanName) {
            return reply.status(400).send({ message: 'Nama suara tidak boleh kosong' });
        }
        const ds = await getDb();
        if (ds && dbReady && soundId) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_server_sounds
                     SET name = COALESCE($1, name),
                         emoji = COALESCE($2, emoji),
                         volume = COALESCE($3, volume)
                     WHERE id = $4`,
                    [cleanName ?? null, emoji ?? null, typeof volume === 'number' ? volume : null, soundId]
                );
            } catch (e) {}
        }
        if (!memorySounds[hubId]) memorySounds[hubId] = [...defaultColonySounds.map(s => ({ ...s, hubId }))];
        memorySounds[hubId] = memorySounds[hubId].map(s =>
            s.id === soundId
                ? { ...s, ...(cleanName ? { name: cleanName } : {}), ...(emoji ? { emoji } : {}), ...(typeof volume === 'number' ? { volume } : {}) }
                : s
        );
        await persistCoreStoreKv('sounds', memorySounds);
        const payload = { id: soundId, hubId, ...(cleanName ? { name: cleanName } : {}), ...(emoji ? { emoji } : {}), ...(typeof volume === 'number' ? { volume } : {}) };
        if (app.io) app.io.emit('COMMUNITY_SOUND_UPDATED', payload);
        return reply.send({ success: true, ...payload });
    };

    const deleteHubSoundHandler = async (req, reply) => {
        await ensureTables();
        const { hubId: paramHubId, soundId } = req.params;
        const ds = await getDb();
        let resolvedHubId = paramHubId || null;
        if (!resolvedHubId) {
            for (const hid of Object.keys(memorySounds)) {
                if ((memorySounds[hid] || []).some(s => s.id === soundId)) { resolvedHubId = hid; break; }
            }
        }
        if (!resolvedHubId && ds && dbReady && soundId) {
            try {
                const f = await ds.query('SELECT hub_id FROM anticeil_community_server_sounds WHERE id = $1 LIMIT 1', [soundId]);
                resolvedHubId = f?.[0]?.hub_id || resolvedHubId;
            } catch {}
        }
        if (resolvedHubId) {
            const perm = await requireHubPerm(req, reply, resolvedHubId, 'manage_colony');
            if (!perm) return;
        } else if (!requireAuth(req, reply)) {
            return;
        }
        let soundName = soundId;
        for (const hid of Object.keys(memorySounds)) {
            const hit = (memorySounds[hid] || []).find(s => s.id === soundId);
            if (hit) { resolvedHubId = resolvedHubId || hid; soundName = hit.name || soundId; }
        }
        if (ds && dbReady && soundId) {
            try {
                const found = await ds.query('SELECT hub_id, name FROM anticeil_community_server_sounds WHERE id = $1 LIMIT 1', [soundId]);
                if (found?.[0]) {
                    resolvedHubId = resolvedHubId || found[0].hub_id;
                    soundName = found[0].name || soundName;
                }
                await ds.query('DELETE FROM anticeil_community_server_sounds WHERE id = $1', [soundId]);
            } catch (e) {}
        }
        if (resolvedHubId && !memorySounds[resolvedHubId]) {
            memorySounds[resolvedHubId] = [...defaultColonySounds.map(s => ({ ...s, hubId: resolvedHubId }))];
        }
        for (const hid of Object.keys(memorySounds)) {
            memorySounds[hid] = memorySounds[hid].filter(s => s.id !== soundId);
        }
        await persistCoreStoreKv('sounds', memorySounds);
        if (resolvedHubId) {
            await auditAction(req, ds, resolvedHubId, 'SOUND_DELETED', soundName, { _targetId: soundId });
        }
        if (app.io) app.io.emit('COMMUNITY_SOUND_DELETED', { soundId });
        return { success: true, id: soundId };
    };

    const playHubSoundHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { soundId } = req.params;
        const { hubId, channelId, name, emoji, url, soundType, volume } = req.body || {};
        if (channelId) {
            const acc = await requireChannelMembership(req, reply, channelId);
            if (!acc) return;
        }
        const payload = {
            hubId: hubId || req.params.hubId,
            channelId: channelId || null,
            soundId,
            name: name || 'Sound',
            emoji: emoji || '🔊',
            url: url || null,
            soundType: soundType || (soundId.startsWith('def_') ? soundId.replace('def_', '') : 'synthesized'),
            volume: volume !== undefined ? Number(volume) : 1.0,
            triggeredBy: req.principal?.name || 'Member',
            timestamp: Date.now()
        };
        if (app.io) {
            app.io.emit('COMMUNITY_SOUNDBOARD_PLAYED', payload);
        }
        return { success: true, ...payload };
    };

    // --- GIF SEARCH & TRENDING HANDLER ---
    const searchGifsHandler = async (req) => {
        const query = String(req.query?.q || '').trim();
        const limit = Math.min(Math.max(parseInt(req.query?.limit || '20', 10) || 20, 1), 50);
        const giphyKey = process.env.GIPHY_API_KEY || '';
        const tenorKey = process.env.TENOR_API_KEY || '';

        if (giphyKey) {
            try {
                const endpoint = query
                    ? `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(giphyKey)}&q=${encodeURIComponent(query)}&limit=${limit}&rating=pg-13`
                    : `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(giphyKey)}&limit=${limit}&rating=pg-13`;
                const res = await fetch(endpoint);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data?.data)) {
                        return data.data.map(g => ({
                            id: g.id,
                            title: g.title || 'GIF',
                            url: g.images?.original?.url || g.images?.downsized?.url,
                            previewUrl: g.images?.fixed_width_small?.url || g.images?.fixed_width?.url,
                            category: query || 'trending'
                        })).filter(g => Boolean(g.url));
                    }
                }
            } catch {}
        }

        if (tenorKey) {
            try {
                const endpoint = query
                    ? `https://tenor.googleapis.com/v2/search?key=${encodeURIComponent(tenorKey)}&q=${encodeURIComponent(query)}&limit=${limit}&media_filter=gif,tinygif`
                    : `https://tenor.googleapis.com/v2/featured?key=${encodeURIComponent(tenorKey)}&limit=${limit}&media_filter=gif,tinygif`;
                const res = await fetch(endpoint);
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data?.results)) {
                        return data.results.map(g => ({
                            id: g.id,
                            title: g.content_description || 'GIF',
                            url: g.media_formats?.gif?.url || g.media_formats?.mediumgif?.url,
                            previewUrl: g.media_formats?.tinygif?.url || g.media_formats?.nanogif?.url,
                            category: query || 'trending'
                        })).filter(g => Boolean(g.url));
                    }
                }
            } catch {}
        }

        const catalog = [
            { id: 'g1', title: 'Happy Dance Celebration', url: 'https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif', previewUrl: 'https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/200w.gif', category: 'dance' },
            { id: 'g2', title: 'Celebration Birthday', url: 'https://media.giphy.com/media/10hO3rDNqqg2Xe/giphy.gif', previewUrl: 'https://media.giphy.com/media/10hO3rDNqqg2Xe/200w.gif', category: 'happy-birthday' },
            { id: 'g3', title: 'Cute Cat Laugh LOL', url: 'https://media.giphy.com/media/MDJ9IbxxvDUQM/giphy.gif', previewUrl: 'https://media.giphy.com/media/MDJ9IbxxvDUQM/200w.gif', category: 'lol' },
            { id: 'g4', title: 'Laughing Dog LOL', url: 'https://media.giphy.com/media/10yXFkBJ0MwGQg/giphy.gif', previewUrl: 'https://media.giphy.com/media/10yXFkBJ0MwGQg/200w.gif', category: 'lol' },
            { id: 'g5', title: 'Bear Wave Hello', url: 'https://media.giphy.com/media/VbEC9WchxkiWTL5PFo/giphy.gif', previewUrl: 'https://media.giphy.com/media/VbEC9WchxkiWTL5PFo/200w.gif', category: 'hello' },
            { id: 'g6', title: 'Tom Hanks Wave Hello', url: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/giphy.gif', previewUrl: 'https://media.giphy.com/media/xT9IgG50Fb7Mi0prBC/200w.gif', category: 'hello' },
            { id: 'g7', title: 'Warm Hug Love', url: 'https://media.giphy.com/media/KztT2c4uNxKKBosTht/giphy.gif', previewUrl: 'https://media.giphy.com/media/KztT2c4uNxKKBosTht/200w.gif', category: 'love' },
            { id: 'g8', title: 'Gamer Rage Smash', url: 'https://media.giphy.com/media/8vUEXZA2me7vnuUvrs/giphy.gif', previewUrl: 'https://media.giphy.com/media/8vUEXZA2me7vnuUvrs/200w.gif', category: 'gaming' },
            { id: 'g9', title: 'Mind Blown Reaction', url: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/giphy.gif', previewUrl: 'https://media.giphy.com/media/xT0xeJpnrWC4XWblEk/200w.gif', category: 'reaction' },
            { id: 'g10', title: 'Applause Great Job', url: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/giphy.gif', previewUrl: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/200w.gif', category: 'clap' },
            { id: 'g11', title: 'Thumbs Up Cool', url: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif', previewUrl: 'https://media.giphy.com/media/111ebonMs90YLu/200w.gif', category: 'reaction' },
            { id: 'g12', title: 'Victory Groove Dance', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', previewUrl: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif', category: 'dance' },
            { id: 'g13', title: 'Gaming Victory Royale', url: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/200w.gif', category: 'gaming' },
            { id: 'g14', title: 'Thank You Heart Love', url: 'https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oEdva9BUHPIs2SkGk/200w.gif', category: 'love' }
        ];
        if (!query) return catalog.slice(0, limit);
        const lower = query.toLowerCase();
        return catalog.filter(g => g.title.toLowerCase().includes(lower) || g.category.toLowerCase().includes(lower)).slice(0, limit);
    };

    // --- CHANNEL READS & UNREAD COUNTS HANDLERS ---
    const memoryChannelReads = {};

    const markChannelReadHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const { channelId } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query(`
                    INSERT INTO anticeil_community_channel_reads (user_id, channel_id, last_read_at)
                    VALUES ($1, $2, NOW())
                    ON CONFLICT (user_id, channel_id)
                    DO UPDATE SET last_read_at = NOW()
                `, [userId, channelId]);
            } catch (e) {
                console.error('Failed to update channel read timestamp:', e);
            }
        }
        memoryChannelReads[`${userId}_${channelId}`] = Date.now();
        await persistCoreStoreKv('channel_reads', memoryChannelReads);
        if (app.io) {
            app.io.emit('COMMUNITY_CHANNEL_READ', { userId, channelId, readAt: new Date().toISOString() });
        }
        return reply.send({ success: true, channelId, userId });
    };

    const getUnreadCountsHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        if (!userId) return reply.status(401).send({ error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
        const ds = await getDb();
        const counts = {
            anticeil: 0,
            servers: {},
            friends: {},
            channels: {},
            total: 0
        };

        if (ds && dbReady) {
            try {
                // 1. Calculate unread messages from database where message was created after user's last_read_at
                const rows = await ds.query(`
                    SELECT 
                        m.channel_id,
                        c.hub_id,
                        c.category,
                        c.is_direct_message,
                        c.dm_user_id,
                        COUNT(m.id)::int AS unread_count
                    FROM anticeil_community_messages m
                    LEFT JOIN anticeil_community_channels c 
                        ON c.id = m.channel_id
                    LEFT JOIN anticeil_community_channel_reads r 
                        ON r.channel_id = m.channel_id AND r.user_id = $1
                    WHERE m.sender_id != $1
                      AND (r.last_read_at IS NULL OR m.created_at > r.last_read_at)
                    GROUP BY m.channel_id, c.hub_id, c.category, c.is_direct_message, c.dm_user_id
                `, [userId]);

                let totalDmUnread = 0;

                for (const r of (rows || [])) {
                    const count = parseInt(r.unread_count, 10) || 0;
                    if (count <= 0) continue;

                    const chId = r.channel_id;
                    const hubId = r.hub_id || 'anticeil';
                    const isDm = r.is_direct_message || r.category === 'DIRECT MESSAGES' || chId.startsWith('dm-');

                    counts.channels[chId] = (counts.channels[chId] || 0) + count;
                    counts.total += count;

                    if (isDm) {
                        totalDmUnread += count;
                        let friendId = r.dm_user_id;
                        if (!friendId && chId.startsWith('dm-')) {
                            const parts = chId.slice(3).split('-');
                            friendId = parts.find(p => p !== userId) || parts[0];
                        }
                        if (friendId) {
                            counts.friends[friendId] = (counts.friends[friendId] || 0) + count;
                            counts.friends[`dm-${friendId}`] = (counts.friends[`dm-${friendId}`] || 0) + count;
                        }
                    } else if (hubId && hubId !== 'anticeil') {
                        counts.servers[hubId] = (counts.servers[hubId] || 0) + count;
                    }
                }

                // 2. Add unread direct notifications for anticeil logo
                let unreadNotifs = 0;
                try {
                    const notifRows = await ds.query(`
                        SELECT COUNT(*)::int AS count
                        FROM anticeil_notifications
                        WHERE (user_id = $1 OR user_id = 'all')
                          AND is_read = FALSE
                    `, [userId]);
                    unreadNotifs = parseInt(notifRows?.[0]?.count, 10) || 0;
                } catch (e) {}

                counts.anticeil = totalDmUnread + unreadNotifs;

                const flatMap = {
                    anticeil: counts.anticeil,
                    ...counts.servers,
                    ...counts.friends,
                    ...counts.channels
                };

                return reply.send({
                    success: true,
                    counts,
                    unreadCounts: flatMap
                });
            } catch (e) {
                console.error('Error calculating database unread counts:', e);
            }
        }

        // In-memory fallback calculation
        try {
            let totalDmUnread = 0;
            for (const chId in memoryMessages) {
                const msgs = memoryMessages[chId] || [];
                const lastRead = memoryChannelReads[`${userId}_${chId}`] || 0;
                const unread = msgs.filter(m => m.senderId !== userId && new Date(m.createdAt).getTime() > lastRead).length;
                if (unread > 0) {
                    counts.channels[chId] = unread;
                    counts.total += unread;
                    if (chId.startsWith('dm-')) {
                        totalDmUnread += unread;
                        const friendId = chId.replace('dm-', '');
                        counts.friends[friendId] = (counts.friends[friendId] || 0) + unread;
                        counts.friends[`dm-${friendId}`] = (counts.friends[`dm-${friendId}`] || 0) + unread;
                    }
                }
            }
            counts.anticeil = totalDmUnread;
            return reply.send({
                success: true,
                counts,
                unreadCounts: {
                    anticeil: counts.anticeil,
                    ...counts.servers,
                    ...counts.friends,
                    ...counts.channels
                }
            });
        } catch (e) {}

        return reply.send({ success: true, counts, unreadCounts: { anticeil: 0 } });
    };

    // --- MEMBERS HANDLER ---
    const getMembersHandler = async (req) => {
        const ds = await getDb();
        const platformId = await resolvePlatformId(req, ds);
        let projectId = req.query?.projectId;
        if (!projectId && req.principal?.projectId) {
            projectId = req.principal.projectId;
        }
        if (!projectId) {
            try {
                const auth = req.headers && req.headers.authorization;
                if (auth && auth.startsWith('Bearer ')) {
                    const parts = auth.substring(7).split('.');
                    if (parts.length === 3) {
                        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
                        if (payload && payload.projectId) projectId = payload.projectId;
                    }
                }
            } catch (e) {}
        }

        if (ds) {
            try {
                const users = await ds.query(`
                    SELECT 
                        u.id, 
                        u."platformRole", 
                        ui."firstName", 
                        ui."lastName", 
                        ui.email, 
                        ui."imageUrl",
                        pm_info."projectRoleName"
                    FROM "user" u
                    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                    LEFT JOIN LATERAL (
                        SELECT pr.name as "projectRoleName"
                        FROM "project_member" pm
                        LEFT JOIN "project_role" pr ON pm."projectRoleId" = pr.id
                        WHERE pm."userId" = u.id AND (pm."projectId" = $2 OR $2 IS NULL)
                        ORDER BY 
                            CASE 
                                WHEN pr.name = 'Admin' THEN 1
                                WHEN pr.name = 'Editor' THEN 2
                                WHEN pr.name = 'Viewer' THEN 3
                                ELSE 4
                            END ASC
                        LIMIT 1
                    ) pm_info ON true
                    WHERE u."platformId" = $1 OR $1 IS NULL
                    ORDER BY 
                        CASE 
                            WHEN u."platformRole" = 'ADMIN' THEN 1
                            WHEN u."platformRole" = 'OPERATOR' THEN 2
                            WHEN pm_info."projectRoleName" = 'Admin' THEN 3
                            WHEN pm_info."projectRoleName" = 'Editor' THEN 4
                            WHEN pm_info."projectRoleName" = 'Viewer' THEN 5
                            ELSE 6
                        END ASC,
                        ui."firstName" ASC
                    LIMIT 200
                `, [platformId, projectId || null]);

                let boostersSet = new Set();
                let subscriptionsMap = {};
                try {
                    const boosterRows = await ds.query(
                        "SELECT DISTINCT user_id FROM anticeil_community_boosters WHERE COALESCE(status, 'active') = 'active' AND (expires_at IS NULL OR expires_at > NOW())"
                    );
                    for (const b of boosterRows || []) {
                        if (b.user_id) boostersSet.add(b.user_id);
                    }
                    const subRows = await ds.query(
                        "SELECT user_id, plan_id FROM anticeil_user_subscriptions WHERE status = 'active' OR (status = 'canceled' AND renews_at > NOW())"
                    );
                    for (const s of subRows || []) {
                        if (s.user_id) subscriptionsMap[s.user_id] = s.plan_id;
                    }
                } catch (err) {}

                return (users || []).map(u => {
                    let role = 'member';
                    let roleLabel = 'Anggota Platform';

                    if (u.platformRole === 'ADMIN') {
                        role = 'platform_admin';
                        roleLabel = 'Admin Platform';
                    } else if (u.platformRole === 'OPERATOR') {
                        role = 'platform_operator';
                        roleLabel = 'Operator Platform';
                    } else if (u.projectRoleName === 'Admin') {
                        role = 'project_admin';
                        roleLabel = 'Admin Proyek';
                    } else if (u.projectRoleName === 'Editor') {
                        role = 'project_editor';
                        roleLabel = 'Editor Proyek';
                    } else if (u.projectRoleName === 'Viewer') {
                        role = 'project_viewer';
                        roleLabel = 'Viewer Proyek';
                    }

                    return {
                        id: u.id,
                        name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email || 'User',
                        email: u.email || '',
                        avatar: u.imageUrl || null,
                        role,
                        roleLabel,
                        platformRole: u.platformRole,
                        projectRole: u.projectRoleName || null,
                        isBooster: Boolean(boostersSet.has(u.id)),
                        subscriptionPlan: subscriptionsMap[u.id] || 'free',
                        status: 'online'
                    };
                });
            } catch (e) {}
        }
        return listOfflineUsers('', 200);
    };

    // --- BOT WEBHOOK HANDLER (For external automations, Activepieces Pieces, cURL, GitHub Actions) ---
    const botWebhookHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const body = req.body || {};
        if (!req._webhookAuthorized) {
            const callerId = getReqUserId(req);
            const webhookToken = String(body.token || req.headers?.['x-webhook-token'] || req.query?.token || '').trim();
            let authorized = false;
            if (webhookToken && body.webhookId) {
                const prep = await preparePublicWebhookIngest({ webhookId: String(body.webhookId), token: webhookToken, body });
                if (prep.ok) {
                    req.body = prep.forwardBody;
                    req._webhookAuthorized = true;
                    authorized = true;
                }
            }
            if (!authorized && callerId) {
                const reqHubId = String(req.query?.hubId || body.hubId || 'anticeil');
                const perm = await assertColonyModerationPermission(req, buildModerationCtx(ds), reqHubId, 'manage_messages');
                if (perm.ok) authorized = true;
            }
            if (!authorized) {
                return reply.status(401).send({
                    success: false,
                    error: 'WEBHOOK_AUTH_REQUIRED',
                    message: 'Endpoint webhook bot memerlukan token webhook valid atau hak admin Colony.',
                });
            }
        }
        const content = typeof body.content === 'string' ? body.content.trim() : (body.message ? String(body.message).trim() : '');
        const attachments = Array.isArray(body.attachments) ? body.attachments : [];

        if (!content && attachments.length === 0) {
            return reply.status(400).send({
                success: false,
                message: 'Pesan kosong: harus menyertakan "content" teks atau "attachments".',
                documentation: 'Kirim POST JSON ke /api/v1/community/webhook atau /api/v1/messages/webhook',
                examplePayload: {
                    content: "Halo dari Activepieces automation! 🚀",
                    channel: "general",
                    botName: "Anticeil Bot",
                    botAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=AnticeilBot"
                }
            });
        }

        console.log('[Anticeil Bot Webhook] Incoming webhook call:', {
            query: req.query,
            body: {
                channel: body.channel,
                channelId: body.channelId,
                hubId: body.hubId,
                botName: body.botName,
                content: content ? `${content.substring(0, 40)}...` : '<empty>'
            }
        });

        const platformId = await resolvePlatformId(req, ds);
        const queryChannelId = req.query?.channelId;
        const queryHubId = req.query?.hubId;
        const rawTargetId = (queryChannelId && (!body.channelId || body.channelId === 'general'))
            ? queryChannelId
            : (body.channelId || queryChannelId);
        const rawTargetName = (body.channel && body.channel !== 'general') ? body.channel : (req.query?.channel || body.channel || rawTargetId);
        const hubId = (queryHubId && (!body.hubId || body.hubId === 'anticeil'))
            ? queryHubId
            : (body.hubId || queryHubId || 'anticeil');
        let targetChannel = null;

        if (ds && dbReady) {
            try {
                // Step A: If channelId is provided, find by exact ID first (primary key is globally unique)
                if (rawTargetId) {
                    let rows = await ds.query(
                        'SELECT * FROM anticeil_community_channels WHERE id = $1 LIMIT 1',
                        [rawTargetId]
                    );
                    if (rows && rows[0]) {
                        targetChannel = rows[0];
                    }
                }

                // Step B: If not found by ID, try finding by channel name
                if (!targetChannel && (rawTargetName || rawTargetId)) {
                    const cleanSearchName = String(rawTargetName || rawTargetId).replace(/^#/, '').toLowerCase().trim().replace(/[^a-z0-9-_]/g, '-');
                    const rawCleanName = String(rawTargetName || rawTargetId).replace(/^#/, '').toLowerCase().trim();

                    if (hubId) {
                        let rows = await ds.query(
                            'SELECT * FROM anticeil_community_channels WHERE hub_id = $1 AND (LOWER(name) = $2 OR LOWER(name) = $3 OR id = $4) LIMIT 1',
                            [hubId, cleanSearchName, rawCleanName, rawTargetId || '']
                        );
                        if (rows && rows[0]) {
                            targetChannel = rows[0];
                        }
                    }

                    // Step C: Fallback search by name across all channels
                    if (!targetChannel) {
                        let rows = await ds.query(
                            'SELECT * FROM anticeil_community_channels WHERE LOWER(name) = $1 OR LOWER(name) = $2 OR id = $3 LIMIT 1',
                            [cleanSearchName, rawCleanName, rawTargetId || '']
                        );
                        if (rows && rows[0]) {
                            targetChannel = rows[0];
                        }
                    }
                }
            } catch (e) {
                app.log.error({ e }, '[Bot Webhook] Error resolving channel from DB');
            }
        }

        // Check memoryChannels if not found in db
        if (!targetChannel) {
            const cleanTarget = String(rawTargetName || rawTargetId || '').replace(/^#/, '').toLowerCase().trim();
            targetChannel = memoryChannels.find(c =>
                (rawTargetId && c.id === rawTargetId) ||
                (cleanTarget && c.name.toLowerCase() === cleanTarget)
            );
        }

        // 2. Prevent duplicate channels: Only auto-create if NO channel matches anywhere
        if (!targetChannel) {
            const rawName = String(rawTargetName || rawTargetId || 'general').replace(/^#/, '').trim() || 'general';
            const cleanName = rawName.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'general';

            // Check if ANY channel exists with this name (e.g. general, alerts, etc.)
            if (ds && dbReady) {
                try {
                    let existingRows = await ds.query(
                        'SELECT * FROM anticeil_community_channels WHERE LOWER(name) = $1 OR id = $2 ORDER BY created_at ASC LIMIT 1',
                        [cleanName, rawName]
                    );
                    if (existingRows && existingRows[0]) {
                        targetChannel = existingRows[0];
                    }
                } catch (e) {}
            }
            if (!targetChannel) {
                targetChannel = memoryChannels.find(c => c.name.toLowerCase() === cleanName || c.id === rawName);
            }

            // Still not found? Only now create a new channel
            if (!targetChannel) {
                const newChannelId = `ch-${cleanName}-${Date.now().toString(36)}`;
                
                const newChannelObj = {
                    id: newChannelId,
                    name: cleanName,
                    description: `Saluran bot otomatis untuk #${cleanName}`,
                    category: 'CHANNELS',
                    hub_id: hubId,
                    is_direct_message: false,
                    platform_id: platformId
                };

                if (ds && dbReady) {
                    try {
                        await ds.query(
                            'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING',
                            [newChannelObj.id, newChannelObj.name, newChannelObj.description, newChannelObj.category, newChannelObj.hub_id, false, platformId]
                        );
                    } catch (e) {}
                }

                const formattedNewChannel = {
                    id: newChannelObj.id,
                    name: newChannelObj.name,
                    description: newChannelObj.description,
                    category: newChannelObj.category,
                    hubId: newChannelObj.hub_id,
                    isDirectMessage: false
                };

                memoryChannels.push(formattedNewChannel);
                targetChannel = formattedNewChannel;
                console.log('[Anticeil Bot Webhook] Channel did not exist, created new channel:', newChannelId, cleanName);

                if (app.io) {
                    app.io.emit('COMMUNITY_CHANNEL_CREATED', formattedNewChannel);
                }
            }
        }

        console.log('[Anticeil Bot Webhook] Target channel resolved to:', {
            id: targetChannel.id,
            name: targetChannel.name,
            hubId: targetChannel.hubId || targetChannel.hub_id || 'anticeil'
        });

        const channelId = targetChannel.id;
        const botName = String(body.botName || body.senderName || 'Anticeil Bot').trim();
        const cleanBotSlug = botName.toLowerCase().replace(/[^a-z0-9-_]/g, '-').slice(0, 30) || 'automasi';
        const botId = `bot-${cleanBotSlug}`;
        const msgId = `msg-bot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const nowIso = new Date().toISOString();

        const newMessage = {
            id: msgId,
            channelId,
            senderId: botId,
            senderName: botName,
            senderEmail: body.senderEmail || `${cleanBotSlug}@anticeil.internal`,
            senderAvatar: body.botAvatar || body.senderAvatar || null,
            senderRole: 'bot',
            content,
            createdAt: nowIso,
            attachments,
            reactions: {},
            replyTo: body.replyTo || null
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
                    [
                        newMessage.id,
                        newMessage.channelId,
                        newMessage.senderId,
                        newMessage.senderName,
                        newMessage.senderEmail,
                        newMessage.senderAvatar,
                        newMessage.senderRole,
                        newMessage.content,
                        JSON.stringify(newMessage.attachments),
                        JSON.stringify(newMessage.reactions),
                        newMessage.createdAt,
                        newMessage.replyTo ? JSON.stringify(newMessage.replyTo) : null
                    ]
                );
            } catch (e) {
                app.log.error({ e }, '[Bot Webhook] Failed to insert message to DB');
            }
        }

        if (!memoryMessages[channelId]) memoryMessages[channelId] = [];
        memoryMessages[channelId].push(newMessage);

        if (app.io) {
            app.io.emit('COMMUNITY_CHAT_MESSAGE', newMessage);
        }

        try {
            await deliverFollowedChannelCrossposts({ sourceChannelId: channelId, sourceMessage: newMessage });
        } catch (e) {}

        return reply.status(201).send({
            success: true,
            channel: {
                id: targetChannel.id,
                name: targetChannel.name,
                hubId: targetChannel.hubId || targetChannel.hub_id || 'anticeil'
            },
            message: newMessage
        });
    };

    // --- SHARED RESOLVERS & AUDIT LOG HELPERS ---
    async function resolveHubDisplayName(ds, hubId) {
        if (!hubId) return 'Colony';
        const mem = memoryHubs.find(h => h.id === hubId);
        if (mem?.name) return mem.name;
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT name FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                if (rows?.[0]?.name) return rows[0].name;
            } catch {}
        }
        return hubId;
    }

    async function resolveChannelMeta(ds, channelId) {
        const mem = memoryChannels.find(c => c.id === channelId);
        let hubId = mem?.hubId || mem?.colonyId || null;
        let channelName = mem?.name || null;
        if ((!hubId || !channelName) && ds && dbReady && channelId) {
            try {
                const rows = await ds.query('SELECT hub_id, name FROM anticeil_community_channels WHERE id = $1 LIMIT 1', [channelId]);
                if (rows?.[0]) {
                    hubId = hubId || rows[0].hub_id || 'anticeil';
                    channelName = channelName || rows[0].name || 'general';
                }
            } catch {}
        }
        const resolvedHubId = hubId || 'anticeil';
        const hubName = resolvedHubId === 'anticeil' ? 'Pesan Langsung' : await resolveHubDisplayName(ds, resolvedHubId);
        return {
            hubId: resolvedHubId,
            channelName: channelName || 'general',
            hubName,
        };
    }

    async function resolveMemberDisplayName(ds, targetUserId) {
        if (!targetUserId) return 'Anggota';
        const profile = await getDbUserProfile(ds, targetUserId).catch(() => null);
        if (profile?.name) return profile.name;
        const kvProf = await kvGet(`user_profile_kv_${targetUserId}`, null);
        if (kvProf?.displayName || kvProf?.name) return kvProf.displayName || kvProf.name;
        return targetUserId;
    }

    async function resolveAcceptedFriendIds(ds, userId) {
        const out = new Set();
        if (!userId || userId === 'default-user') return [];
        const eqIds = await resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT friend_id FROM anticeil_friends WHERE user_id = ANY($1::varchar[]) AND status = $2',
                    [eqIds, 'accepted']
                );
                for (const r of rows || []) {
                    if (r.friend_id && !eqIds.includes(r.friend_id)) out.add(r.friend_id);
                }
            } catch {}
        }
        const kvGlobal = await kvGet('friends', []);
        const kvPerUser = await kvGet(`community_friends_${userId}`, []);
        for (const f of [...(Array.isArray(kvGlobal) ? kvGlobal : []), ...(Array.isArray(kvPerUser) ? kvPerUser : [])]) {
            const fid = f?.friendId || f?.userId || f?.id;
            const owner = f?.ownerId || f?.userId;
            if (fid && !eqIds.includes(fid) && (!owner || eqIds.includes(owner) || f?.friendId === fid)) {
                out.add(String(fid));
            }
        }
        return Array.from(out);
    }

    async function auditAction(req, ds, hubId, action, targetName = '', details = {}) {
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady,
            getDbUserProfile,
            getReqUserId,
            fallbackName: req?.principal?.name || undefined,
        });
        let resolvedTarget = targetName;
        if (!resolvedTarget || resolvedTarget === hubId) {
            resolvedTarget = await resolveHubDisplayName(ds, hubId);
        }
        return recordColonyAuditLog({
            ds,
            dbReady,
            app,
            memoryAuditLog,
            hubId,
            action,
            actorId: actor.actorId,
            actorName: actor.actorName,
            actorAvatar: actor.actorAvatar,
            targetId: typeof targetName === 'string' && targetName !== resolvedTarget ? targetName : (details?._targetId || null),
            targetName: resolvedTarget,
            details,
        });
    }

    async function recordAuditLog(ds, hubId, action, actorName, targetName = '', details = {}) {
        return recordColonyAuditLog({
            ds,
            dbReady,
            app,
            memoryAuditLog,
            hubId,
            action,
            actorName: actorName || 'Admin',
            targetName: targetName || '',
            details,
        });
    }

    registerCommunityRuntimeContext({
        app,
        ensureTables,
        getDb,
        isDbReady: () => dbReady,
        recordAuditLog,
        memoryHubs,
        memoryChannels,
        memoryMessages,
        memoryHubMembers,
        memoryRoles,
        memoryEmojis,
    });
    registerModerationRuntimeContext({
        getDb,
        isDbReady: () => dbReady,
        app,
        memoryHubs,
        memoryChannels,
        memoryMessages,
        memoryHubMembers,
        memoryRoles,
        memoryBans,
        memoryAuditLog,
        persistCoreStoreKv,
    });

    // --- HUBS (SERVERS) HANDLERS ---
    const getHubsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const platformId = await resolvePlatformId(req, ds);
        const userId = getReqUserId(req);
        const wantsAll = req.query?.all === 'true' || req.query?.all === true;
        const isAll = wantsAll ? await isOfficialPlatformAdmin(userId) : false;
        const eqIds = (!isAll && userId && userId !== 'default-user')
            ? await resolveEquivalentUserIds(ds, userId)
            : [];

        if (ds && dbReady) {
            try {
                await maybeSyncExpiredBoostsThrottled({
                    io: app.io,
                    onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
                }).catch(() => {});
                let query = '';
                let params = [];
                const countSub = `(SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) as members_count`;
                if (isAll) {
                    query = `SELECT h.*, ${countSub} FROM anticeil_community_hubs h ORDER BY h.created_at ASC`;
                } else if (eqIds.length > 0) {
                    query = `
                        SELECT h.*,
                            ${countSub},
                            CASE
                                WHEN h.owner_id = ANY($1::varchar[]) THEN 'owner'
                                WHEN my_m.role IS NOT NULL THEN my_m.role
                                ELSE 'member'
                            END as user_role
                        FROM anticeil_community_hubs h
                        LEFT JOIN LATERAL (
                            SELECT m.role
                            FROM anticeil_community_members m
                            WHERE m.hub_id = h.id AND m.user_id = ANY($1::varchar[])
                            ORDER BY CASE WHEN m.role = 'owner' THEN 0 WHEN m.role = 'admin' THEN 1 ELSE 2 END
                            LIMIT 1
                        ) my_m ON true
                        WHERE h.id = 'anticeil'
                           OR h.owner_id = ANY($1::varchar[])
                           OR my_m.role IS NOT NULL
                        ORDER BY h.created_at ASC
                    `;
                    params = [eqIds];
                } else {
                    query = `SELECT h.*, ${countSub} FROM anticeil_community_hubs h WHERE h.id = 'anticeil' ORDER BY h.created_at ASC`;
                }
                const rows = await ds.query(query, params);
                if (rows && rows.length > 0) {
                    const eqSet = new Set(eqIds.map(String));
                    const mapped = rows.map(r => {
                        const realCount = Number(r.members_count || 0) > 0 ? Number(r.members_count) : (r.owner_id ? 1 : 0);
                        const isOwner = Boolean(r.owner_id && eqSet.has(String(r.owner_id)));
                        const resolvedRole = r.user_role || (isOwner ? 'owner' : (r.id === 'anticeil' ? 'owner' : 'member'));
                        return formatHubSummary(r, realCount, resolvedRole);
                    });
                    if (eqIds.length > 0 && memoryHubs.length > 0) {
                        const seenIds = new Set(mapped.map(h => h.id));
                        for (const h of memoryHubs) {
                            if (!h || seenIds.has(h.id)) continue;
                            const isMemMatch = isAll || eqIds.some(
                                uid => h.ownerId === uid || (h.members && h.members.includes(uid)) || (memoryHubMembers[h.id] && memoryHubMembers[h.id][uid])
                            );
                            if (isMemMatch) {
                                mapped.push(h);
                                seenIds.add(h.id);
                            }
                        }
                    }
                    return mapped;
                }
            } catch (e) {
                console.error('[getHubsHandler] Error querying hubs:', e);
            }
        }
        if (memoryHubs.length > 0) {
            for (const h of memoryHubs) {
                syncMemoryHubBoosts(h.id);
                const kvInt = await kvGet(`colony_integrations_${h.id}`, null);
                if (kvInt && typeof kvInt === 'object') h.integrations = kvInt;
                const kvApps = await kvGet(`colony_apps_${h.id}`, null);
                if (Array.isArray(kvApps)) h.installedApps = kvApps;
                const kvEmojis = await kvGet(`colony_emojis_${h.id}`, null);
                if (Array.isArray(kvEmojis)) h.emojis = kvEmojis;
            }
            if (isAll) return memoryHubs;
            if (eqIds.length > 0) {
                return memoryHubs.filter(h =>
                    h.id === 'anticeil' ||
                    eqIds.some(uid => h.ownerId === uid || (h.members && h.members.includes(uid)) || (memoryHubMembers[h.id] && memoryHubMembers[h.id][uid]))
                );
            }
            return memoryHubs.filter(h => h.id === 'anticeil');
        }
        return [{
            id: 'anticeil',
            name: 'Pesan Langsung',
            iconType: 'logo',
            initials: 'DM',
            description: 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.',
            role: 'owner',
            color: 'bg-indigo-600',
            tags: ['komunitas', 'anticeil'],
            emojis: [{ id: '1', name: 'rocket', char: '🚀' }],
            boostsCount: 0,
            boostTier: 0
        }];
    };

    const getDiscoverColoniesHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { q, category } = req.query || {};
        let hubs = [];

        if (ds && dbReady) {
            try {
                await maybeSyncExpiredBoostsThrottled({
                    io: app.io,
                    onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
                }).catch(() => {});
                const rows = await ds.query(
                    `SELECT h.*, 
                        COUNT(DISTINCT m.user_id)::int as members_count
                     FROM anticeil_community_hubs h
                     LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
                     WHERE h.id != 'anticeil'
                       AND COALESCE(h.is_public, true) = true
                       AND COALESCE(h.visibility, 'public') != 'private'
                     GROUP BY h.id
                     ORDER BY h.boosts_count DESC, h.created_at ASC`
                );
                if (rows && rows.length > 0) {
                    hubs = rows.map(r => {
                        const realCount = Number(r.members_count || 0) > 0 ? Number(r.members_count) : (r.owner_id ? 1 : 0);
                        return {
                            id: r.id,
                            name: r.name,
                            iconType: r.icon_type || 'code',
                            initials: r.initials || (r.name || 'SV').slice(0, 2).toUpperCase(),
                            description: r.description || '',
                            inviteCode: r.invite_code,
                            customInviteVanity: r.custom_invite_vanity || null,
                            color: r.color || 'bg-indigo-600',
                            iconUrl: r.icon_url || null,
                            bannerUrl: r.banner_url || null,
                            serverBannerUrl: r.server_banner_url || null,
                            inviteBackgroundUrl: r.invite_background_url || null,
                            ownerId: r.owner_id || null,
                            isPublic: r.is_public !== false,
                            visibility: r.visibility || 'public',
                            role: 'member',
                            tags: r.tags ? (typeof r.tags === 'string' ? JSON.parse(r.tags) : r.tags) : ['komunitas'],
                            emojis: r.emojis ? (typeof r.emojis === 'string' ? JSON.parse(r.emojis) : r.emojis) : [],
                            boostsCount: Number(r.boosts_count || 0),
                            boostTier: Number(r.boost_tier || 0),
                            membersCount: realCount,
                            onlineCount: realCount,
                            verified: Number(r.boost_tier || 0) >= 1 || (r.tags && r.tags.includes('verified'))
                        };
                    });
                }
            } catch (e) {}
        }

        if (hubs.length === 0 && !(ds && dbReady)) {
            hubs = memoryHubs.filter(h => h.id !== 'anticeil' && h.isPublic !== false && h.visibility !== 'private').map(h => ({
                ...h,
                bannerUrl: h.bannerUrl ?? null,
                membersCount: 1,
                onlineCount: 1,
                verified: false,
            }));
        }

        // Apply filters
        let filtered = hubs;
        if (q && typeof q === 'string') {
            const cleanQ = q.toLowerCase();
            filtered = filtered.filter(h =>
                h.name.toLowerCase().includes(cleanQ) ||
                (h.description && h.description.toLowerCase().includes(cleanQ)) ||
                (h.tags && h.tags.some(t => t.toLowerCase().includes(cleanQ)))
            );
        }
        if (category && category !== 'all') {
            const cleanCat = category.toLowerCase();
            filtered = filtered.filter(h =>
                (h.tags && h.tags.some(t => t.toLowerCase().includes(cleanCat))) ||
                (h.description && h.description.toLowerCase().includes(cleanCat))
            );
        }

        const reqUserId = getReqUserId(req);
        if (reqUserId && reqUserId !== 'default-user' && !q) {
            try {
                const { privacy } = await loadUserFullSettings(buildPolicyCtx(ds), reqUserId);
                if (privacy.useDataForPersonalization !== false && ds && dbReady) {
                    const userTagRows = await ds.query(
                        `SELECT h.tags FROM anticeil_community_members m
                         JOIN anticeil_community_hubs h ON h.id = m.hub_id
                         WHERE m.user_id = $1`,
                        [reqUserId]
                    );
                    const preferredTags = new Set();
                    for (const row of userTagRows || []) {
                        const tList = typeof row.tags === 'string' ? JSON.parse(row.tags || '[]') : (row.tags || []);
                        for (const tg of Array.isArray(tList) ? tList : []) {
                            preferredTags.add(String(tg).toLowerCase());
                        }
                    }
                    if (preferredTags.size > 0) {
                        filtered = [...filtered].sort((a, b) => {
                            const score = (item) => {
                                const iTags = Array.isArray(item.tags) ? item.tags : [];
                                return iTags.reduce((acc, t) => acc + (preferredTags.has(String(t).toLowerCase()) ? 10 : 0), 0)
                                    + Number(item.boostsCount || 0);
                            };
                            return score(b) - score(a);
                        });
                    }
                }
            } catch {}
        }

        return reply.send(filtered);
    };

    const getTemplateHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { code } = req.params;
        if (!code) return reply.status(400).send({ message: 'Template code is required' });

        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_colony_templates WHERE code = $1 LIMIT 1',
                    [code]
                );
                if (rows && rows.length > 0) {
                    const r = rows[0];
                    return reply.send({
                        code: r.code,
                        hubId: r.hub_id,
                        name: r.name,
                        description: r.description,
                        creatorName: r.creator_name,
                        usageCount: Number(r.usage_count || 0),
                        blueprint: typeof r.blueprint === 'string' ? JSON.parse(r.blueprint) : r.blueprint,
                        createdAt: r.created_at,
                        updatedAt: r.updated_at
                    });
                }
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error getting template');
            }
        }
        const kvTpl = await getTemplateKv(code, false);
        if (kvTpl) return reply.send(kvTpl);
        return reply.status(404).send({ message: 'Template tidak ditemukan' });
    };

    const createOrSyncTemplateHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, colonyId } = req.params;
        const targetHubId = hubId || colonyId;
        const body = req.body || {};
        const templateName = body.name || 'Server Template';
        const templateDesc = body.description || '';
        const code = body.code || `tpl-${targetHubId.substring(0, 6)}`;
        const creatorName = req.principal?.name || 'Admin';

        let blueprint = { channels: [], categories: [], roles: [] };

        if (ds && dbReady) {
            try {
                const channels = await ds.query(
                    'SELECT id, name, description, category, type FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC',
                    [targetHubId]
                );
                const roles = await ds.query(
                    'SELECT id, name, color, permissions, position FROM anticeil_community_roles WHERE hub_id = $1 ORDER BY position ASC',
                    [targetHubId]
                );
                blueprint = {
                    name: templateName,
                    description: templateDesc,
                    channels: (channels || []).map(c => ({
                        name: c.name,
                        description: c.description || '',
                        category: c.category || 'CHANNELS',
                        type: c.type || 'text'
                    })),
                    roles: (roles || []).map(r => ({
                        name: r.name,
                        color: r.color,
                        permissions: typeof r.permissions === 'string' ? JSON.parse(r.permissions || '[]') : r.permissions,
                        position: r.position
                    }))
                };

                const templateSettings = {
                    name: templateName,
                    description: templateDesc,
                    code,
                    lastSyncedAt: new Date().toISOString()
                };

                await ds.query(
                    `INSERT INTO anticeil_colony_templates (code, hub_id, name, description, creator_name, blueprint, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
                     ON CONFLICT (code) DO UPDATE SET
                        name = EXCLUDED.name,
                        description = EXCLUDED.description,
                        blueprint = EXCLUDED.blueprint,
                        updated_at = NOW()`,
                    [code, targetHubId, templateName, templateDesc, creatorName, JSON.stringify(blueprint)]
                );

                await ds.query(
                    'UPDATE anticeil_community_hubs SET template_settings = $1, updated_at = NOW() WHERE id = $2',
                    [JSON.stringify(templateSettings), targetHubId]
                );

                await auditAction(req, ds, targetHubId, 'TEMPLATE_SYNC', templateName, { code });

                return reply.send({
                    success: true,
                    code,
                    templateSettings,
                    blueprint
                });
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error syncing template');
            }
        }

        const hubMem = memoryHubs.find(h => h.id === targetHubId);
        const chMem = memoryChannels.filter(c => (c.hubId === targetHubId || c.colonyId === targetHubId) && !c.isDirectMessage);
        const roleMem = memoryRoles[targetHubId] || [];
        blueprint = {
            name: templateName,
            description: templateDesc,
            channels: chMem.map(c => ({ name: c.name, description: c.description || '', category: c.category || 'CHANNELS', type: c.type || 'text' })),
            roles: roleMem.map(r => ({ name: r.name, color: r.color || '#6366f1', permissions: r.permissions || [], position: r.position || 0 }))
        };
        const templateSettings = { name: templateName, description: templateDesc, code, lastSyncedAt: new Date().toISOString() };
        await upsertTemplateKv({ code, hubId: targetHubId, name: templateName, description: templateDesc, creatorName, usageCount: 0, blueprint, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        if (hubMem) {
            hubMem.templateSettings = templateSettings;
            await persistCoreStoreKv('hubs', memoryHubs);
        }
        await auditAction(req, ds, targetHubId, 'TEMPLATE_SYNC', templateName, { code });
        return reply.send({ success: true, code, templateSettings, blueprint });
    };

    const deleteTemplateHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, colonyId } = req.params;
        const targetHubId = hubId || colonyId;

        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_colony_templates WHERE hub_id = $1', [targetHubId]);
                await ds.query("UPDATE anticeil_community_hubs SET template_settings = '{}', updated_at = NOW() WHERE id = $1", [targetHubId]);
                await auditAction(req, ds, targetHubId, 'TEMPLATE_DELETE', await resolveHubDisplayName(ds, targetHubId), { _targetId: targetHubId });
                return reply.send({ success: true });
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error deleting template');
            }
        }
        await deleteTemplateKv(targetHubId);
        const hubMem = memoryHubs.find(h => h.id === targetHubId);
        if (hubMem) {
            hubMem.templateSettings = {};
            await persistCoreStoreKv('hubs', memoryHubs);
        }
        await auditAction(req, ds, targetHubId, 'TEMPLATE_DELETE', targetHubId, { _targetId: targetHubId });
        return reply.send({ success: true });
    };

    const useTemplateHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { code } = req.params;
        const body = req.body || {};
        const newServerName = body.name || 'Server Baru';
        const platformId = await resolvePlatformId(req, ds);
        const creatorId = req.principal?.id || 'admin';

        if (ds && dbReady) {
            try {
                const tRows = await ds.query('SELECT * FROM anticeil_colony_templates WHERE code = $1 LIMIT 1', [code]);
                if (!tRows || tRows.length === 0) {
                    return reply.status(404).send({ message: 'Template tidak ditemukan' });
                }
                const tpl = tRows[0];
                const blueprint = typeof tpl.blueprint === 'string' ? JSON.parse(tpl.blueprint) : tpl.blueprint;

                // Create new hub
                const newHubId = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                const initials = (newServerName || 'SV').slice(0, 2).toUpperCase();
                const inviteCode = await generateUniqueInviteCode(ds);

                await ds.query(
                    `INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, invite_code, color, tags, emojis, boosts_count, boost_tier, platform_id)
                     VALUES ($1, $2, $3, 'code', $4, $5, 'bg-emerald-600', '["komunitas","template"]', '[]', 0, 0, $6)`,
                    [newHubId, newServerName, tpl.description || '', initials, inviteCode, platformId]
                );

                // Add creator as owner member
                await ds.query(
                    `INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id)
                     VALUES ($1, $2, $3, 'owner', 'Pemilik', $4)`,
                    [`mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, newHubId, creatorId, platformId]
                );

                // Create blueprint channels
                const createdChannels = [];
                const bChannels = blueprint.channels && blueprint.channels.length > 0 ? blueprint.channels : [{ name: 'general', category: 'CHANNELS', type: 'text' }];

                for (let i = 0; i < bChannels.length; i++) {
                    const ch = bChannels[i];
                    const chId = `ch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`;
                    await ds.query(
                        `INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, type, platform_id)
                         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)`,
                        [chId, ch.name, ch.description || '', ch.category || 'CHANNELS', newHubId, ch.type || 'text', platformId]
                    );
                    createdChannels.push({
                        id: chId,
                        name: ch.name,
                        description: ch.description || '',
                        category: ch.category || 'CHANNELS',
                        hubId: newHubId,
                        type: ch.type || 'text'
                    });
                }

                // Increment usage count
                await ds.query('UPDATE anticeil_colony_templates SET usage_count = usage_count + 1 WHERE code = $1', [code]);

                const newHub = {
                    id: newHubId,
                    name: newServerName,
                    description: tpl.description || '',
                    initials,
                    inviteCode,
                    color: 'bg-emerald-600',
                    role: 'owner',
                    channels: createdChannels
                };

                if (app.io) {
                    app.io.emit('COMMUNITY_HUB_CREATED', newHub);
                }

                return reply.status(201).send(newHub);
            } catch (e) {
                app.log.error({ e }, '[Colony Template] Error instantiating server from template');
            }
        }

        const kvTpl = await getTemplateKv(code, false);
        if (!kvTpl) {
            return reply.status(404).send({ message: 'Template tidak ditemukan' });
        }
        const newHubId = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const initials = (newServerName || 'SV').slice(0, 2).toUpperCase();
        const inviteCode = await generateUniqueInviteCode(ds);
        const bp = kvTpl.blueprint || { channels: [] };
        const createdChannels = (bp.channels && bp.channels.length > 0 ? bp.channels : [{ name: 'general', category: 'CHANNELS', type: 'text' }]).map((ch, i) => ({
            id: `ch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
            name: ch.name,
            description: ch.description || '',
            category: ch.category || 'CHANNELS',
            hubId: newHubId,
            colonyId: newHubId,
            type: ch.type || 'text',
            isDirectMessage: false,
        }));
        const newHub = {
            id: newHubId,
            name: newServerName,
            description: kvTpl.description || '',
            initials,
            inviteCode,
            color: 'bg-emerald-600',
            ownerId: creatorId,
            role: 'owner',
            channels: createdChannels,
        };
        memoryHubs.push(newHub);
        memoryChannels.push(...createdChannels);
        if (!memoryHubMembers[newHubId]) memoryHubMembers[newHubId] = {};
        memoryHubMembers[newHubId][creatorId] = 'owner';
        await persistCoreStoreKv('hubs', memoryHubs);
        await persistCoreStoreKv('channels', memoryChannels);
        await persistCoreStoreKv('members', memoryHubMembers);
        await upsertTemplateKv({ ...kvTpl, usageCount: Number(kvTpl.usageCount || 0) + 1 });
        if (app.io) app.io.emit('COMMUNITY_HUB_CREATED', newHub);
        return reply.status(201).send(newHub);
    };

    const createHubHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        const platformId = await resolvePlatformId(req, ds);
        const { name, description = '', color = 'bg-indigo-600', icon = 'code', iconUrl = null, tags = [], emojis = [] } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Nama server wajib diisi' });

        const id = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const initials = (name || 'SV').slice(0, 2).toUpperCase();
        const inviteCode = await generateUniqueInviteCode(ds);
        const isPublic = req.body?.isPublic !== undefined ? Boolean(req.body.isPublic) : (req.body?.visibility === 'public');
        const hub = {
            id,
            name,
            description,
            iconType: icon || 'code',
            initials,
            inviteCode,
            color,
            iconUrl,
            role: 'owner',
            ownerId: userId,
            isPublic,
            visibility: isPublic ? 'public' : 'private',
            tags: tags.length ? tags : ['komunitas'],
            emojis: emojis.length ? emojis : [{ id: '1', name: 'rocket', char: '🚀' }],
            boostsCount: 0,
            boostTier: 0,
            platformId
        };

        const defaultChannelId = `ch-${Date.now().toString(36)}-general`;
        const defaultChannel = {
            id: defaultChannelId,
            name: 'general',
            description: `Saluran obrolan umum untuk server ${name}`,
            category: 'CHANNELS',
            hubId: id,
            type: 'text',
            isDirectMessage: false,
            platformId
        };
        const initialEngagement = normalizeEngagementSettings({
            ...req.body?.engagementSettings,
            systemChannelId: req.body?.engagementSettings?.systemChannelId || defaultChannelId,
        });
        hub.engagementSettings = initialEngagement;
        const defaultVoiceId = `ch-${Date.now().toString(36)}-voice`;
        const defaultVoiceChannel = {
            id: defaultVoiceId,
            name: 'General',
            description: `Saluran suara & video untuk server ${name}`,
            category: 'CHANNELS',
            hubId: id,
            type: 'voice',
            isDirectMessage: false,
            platformId
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, icon_url, invite_code, color, tags, emojis, boosts_count, boost_tier, platform_id, owner_id, is_public, visibility, engagement_settings) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)',
                    [hub.id, hub.name, hub.description, hub.iconType, hub.initials, hub.iconUrl, hub.inviteCode, hub.color, JSON.stringify(hub.tags), JSON.stringify(hub.emojis), 0, 0, platformId, userId, isPublic, hub.visibility, JSON.stringify(initialEngagement)]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                    [defaultChannel.id, defaultChannel.name, defaultChannel.description, defaultChannel.category, defaultChannel.hubId, false, platformId, 'text', false]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING',
                    [defaultVoiceChannel.id, defaultVoiceChannel.name, defaultVoiceChannel.description, defaultVoiceChannel.category, defaultVoiceChannel.hubId, false, platformId, 'voice', false]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING',
                    [`${id}_${userId}`, id, userId, 'owner', 'Pemilik', platformId]
                );
            } catch (e) {
                console.error('[createHubHandler] Error inserting hub & member:', e);
            }
        }
        memoryHubs.push(hub);
        if (!memoryHubMembers[id]) memoryHubMembers[id] = {};
        if (userId && userId !== 'default-user') {
            memoryHubMembers[id][userId] = 'owner';
        }
        memoryChannels.push(defaultChannel, defaultVoiceChannel);
        await persistCoreStoreKv('hubs', memoryHubs);
        await persistCoreStoreKv('channels', memoryChannels);
        await persistCoreStoreKv('members', memoryHubMembers);
        await dispatchColonySystemMessage(ds, {
            hub,
            kind: 'tips',
            actorId: userId,
            actorName: hub.name,
            explicitChannelId: defaultChannel.id,
        }).catch(() => {});
        await auditAction(req, ds, id, 'HUB_CREATED', name, { _targetId: id });
        if (app.io && isPublic) {
            app.io.emit('COMMUNITY_COLONY_DISCOVER_UPDATED', { colony: hub });
        }
        return reply.status(201).send({
            ...hub,
            defaultChannel
        });
    };

    const updateHubHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id } = req.params;
        const body = req.body || {};
        const permHub = await requireHubPerm(
            req,
            reply,
            id,
            'manage_colony',
            body.safetySettings !== undefined ? { require2faCheck: true } : undefined
        );
        if (!permHub) return;
        const platformId = await resolvePlatformId(req, ds);
        const {
            name, description, color, icon, iconUrl, serverBannerUrl, bannerUrl,
            inviteBackgroundUrl, showBoostProgressBar, customInviteVanity, tags, emojis,
            stickers, sounds, onboarding, safetySettings,
            serverTag, accessSettings, installedApps, engagementSettings, communitySettings,
            integrations, isPublic, visibility, tier, ssoEnabled, ssoProvider,
            allowedEmailDomains, defaultChannelId, domainVerificationToken, domainVerified, ssoEnforced,
        } = body;
        const boostsCount = undefined;
        const boostTier = undefined;

        const hasServerBanner = serverBannerUrl !== undefined;
        const effectiveServerBanner = hasServerBanner ? (serverBannerUrl || null) : undefined;
        const hasProfileBanner = bannerUrl !== undefined;
        const effectiveProfileBanner = hasProfileBanner ? (bannerUrl || null) : undefined;
        const derivedIsPublic = typeof isPublic === 'boolean'
            ? isPublic
            : (visibility === 'public' ? true : visibility === 'private' ? false : undefined);
        const derivedVisibility = visibility !== undefined
            ? visibility
            : (typeof isPublic === 'boolean' ? (isPublic ? 'public' : 'private') : undefined);

        const existingHubEng = (() => {
            const mem = memoryHubs.find(h => h.id === id);
            return mem?.engagementSettings;
        })();
        const effectiveEngagementSettings = engagementSettings !== undefined
            ? normalizeEngagementSettings({
                ...(existingHubEng && typeof existingHubEng === 'object' ? existingHubEng : {}),
                ...(typeof engagementSettings === 'string' ? JSON.parse(engagementSettings) : engagementSettings),
            })
            : undefined;

        let effectiveTier = typeof boostTier === 'number' ? boostTier : (memoryHubs.find(h => h.id === id)?.boostTier || 0);
        let effectivePlanTier = tier || memoryHubs.find(h => h.id === id)?.tier || 'free';
        if (ds && dbReady) {
            try {
                const hr = await ds.query('SELECT boost_tier, tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                if (hr[0]) {
                    effectiveTier = typeof boostTier === 'number' ? boostTier : Number(hr[0].boost_tier || 0);
                    effectivePlanTier = tier || hr[0].tier || 'free';
                }
            } catch {}
        }

        if (tier === 'royal') {
            const callerId = permHub.callerId;
            let currentHubTier = memoryHubs.find(h => h.id === id)?.tier || 'free';
            if (ds && dbReady) {
                try {
                    const hr = await ds.query('SELECT tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                    if (hr[0]?.tier) currentHubTier = hr[0].tier;
                } catch {}
            }
            if (currentHubTier !== 'royal') {
                const callerPlan = await getEffectiveUserPlan(callerId);
                const isPlatformAdmin = await isOfficialPlatformAdmin(callerId);
                if (callerPlan !== 'royal_enterprise' && !isPlatformAdmin) {
                    return reply.status(403).send({
                        error: 'ROYAL_SUBSCRIPTION_REQUIRED',
                        message: 'Mengaktifkan Tier Royal memerlukan langganan Royal Enterprise aktif.',
                    });
                }
            }
        }

        const bannerSlotGates = [
            {
                provided: hasProfileBanner,
                val: effectiveProfileBanner,
                lv1Code: 'BANNER_REQUIRES_BOOST_LV1',
                lv1Msg: 'Upload gambar banner Profil Colony membutuhkan Colony Boost Level 1 (Level 0 hanya warna/gradien).',
                lv2Code: 'BANNER_GIF_REQUIRES_BOOST_LV2',
                lv2Msg: 'Banner animasi (GIF) pada Profil Colony membutuhkan Colony Boost Level 2.',
            },
            {
                provided: hasServerBanner,
                val: effectiveServerBanner,
                lv1Code: 'SERVER_BANNER_REQUIRES_BOOST_LV1',
                lv1Msg: 'Colony Banner Background membutuhkan Colony Boost Level 1.',
                lv2Code: 'SERVER_BANNER_GIF_REQUIRES_BOOST_LV2',
                lv2Msg: 'Animasi GIF untuk Colony Banner Background membutuhkan Colony Boost Level 2.',
            },
            {
                provided: inviteBackgroundUrl !== undefined,
                val: inviteBackgroundUrl || null,
                lv1Code: 'INVITE_BG_REQUIRES_BOOST_LV1',
                lv1Msg: 'Latar Belakang Undangan Colony membutuhkan Colony Boost Level 1.',
                lv2Code: 'INVITE_BG_GIF_REQUIRES_BOOST_LV2',
                lv2Msg: 'Animasi GIF untuk Latar Belakang Undangan Colony membutuhkan Colony Boost Level 2.',
            },
        ];
        for (const gate of bannerSlotGates) {
            if (gate.provided && gate.val) {
                if (effectiveTier < 1) {
                    return reply.status(403).send({ error: gate.lv1Code, message: gate.lv1Msg });
                }
                if (isAnimatedGifMedia(gate.val) && effectiveTier < 2) {
                    return reply.status(403).send({ error: gate.lv2Code, message: gate.lv2Msg });
                }
            }
        }

        let normalizedVanity;
        if (customInviteVanity !== undefined) {
            const cleaned = String(customInviteVanity || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
            if (cleaned) {
                if (effectiveTier < 3 && effectivePlanTier !== 'royal') {
                    return reply.status(403).send({
                        error: 'VANITY_REQUIRES_BOOST_LV3',
                        message: 'Custom Vanity URL (.gg/nama) terbuka pada Colony Boost Level 3 atau Royal Enterprise.',
                    });
                }
                if (cleaned.length < 3 || cleaned.length > 32) {
                    return reply.status(400).send({ error: 'INVALID_VANITY', message: 'Vanity invite harus 3-32 karakter huruf, angka, atau strip (-).' });
                }
                if (await isInviteCodeTaken(ds, cleaned, id)) {
                    return reply.status(409).send({ error: 'INVITE_CODE_TAKEN', message: `Kode vanity "${cleaned}" sudah digunakan colony lain.` });
                }
            }
            normalizedVanity = cleaned || null;
        }

        const toJsonParam = (v) => v !== undefined ? (typeof v === 'string' ? v : JSON.stringify(v)) : null;

        let prevHubSnapshot = memoryHubs.find(h => h.id === id) ? { ...memoryHubs.find(h => h.id === id) } : null;
        if (!prevHubSnapshot && ds && dbReady) {
            try {
                const prevRows = await ds.query('SELECT id, name, description, icon_url, color, tags, custom_invite_vanity, is_public, visibility FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                if (prevRows?.[0]) {
                    const p = prevRows[0];
                    prevHubSnapshot = {
                        id: p.id,
                        name: p.name,
                        description: p.description,
                        iconUrl: p.icon_url,
                        color: p.color,
                        tags: p.tags,
                        customInviteVanity: p.custom_invite_vanity,
                        isPublic: p.is_public,
                        visibility: p.visibility,
                    };
                }
            } catch {}
        }

        if (ds && dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs SET
                        name = COALESCE($1, name),
                        description = COALESCE($2, description),
                        color = COALESCE($3, color),
                        icon_type = COALESCE($4, icon_type),
                        icon_url = COALESCE($5, icon_url),
                        server_banner_url = CASE WHEN $17::boolean THEN $18::text ELSE server_banner_url END,
                        banner_url = CASE WHEN $40::boolean THEN $41::text ELSE banner_url END,
                        custom_invite_vanity = CASE WHEN $19::boolean THEN $20::text ELSE custom_invite_vanity END,
                        invite_background_url = CASE WHEN $21::boolean THEN $22::text ELSE invite_background_url END,
                        show_boost_progress_bar = COALESCE($23, show_boost_progress_bar),
                        tags = CASE WHEN $6::text IS NOT NULL THEN $6 ELSE tags END,
                        emojis = CASE WHEN $7::text IS NOT NULL THEN $7 ELSE emojis END,
                        stickers = CASE WHEN $24::text IS NOT NULL THEN $24 ELSE stickers END,
                        sounds = CASE WHEN $25::text IS NOT NULL THEN $25 ELSE sounds END,
                        boosts_count = COALESCE($8, boosts_count),
                        boost_tier = COALESCE($9, boost_tier),
                        onboarding = CASE WHEN $10::text IS NOT NULL THEN $10 ELSE onboarding END,
                        safety_settings = CASE WHEN $11::text IS NOT NULL THEN $11 ELSE safety_settings END,
                        server_tag = CASE WHEN $12::text IS NOT NULL THEN $12 ELSE server_tag END,
                        access_settings = CASE WHEN $13::text IS NOT NULL THEN $13 ELSE access_settings END,
                        installed_apps = CASE WHEN $14::text IS NOT NULL THEN $14 ELSE installed_apps END,
                        engagement_settings = CASE WHEN $26::text IS NOT NULL THEN $26 ELSE engagement_settings END,
                        community_settings = CASE WHEN $27::text IS NOT NULL THEN $27 ELSE community_settings END,
                        integrations = CASE WHEN $28::text IS NOT NULL THEN $28 ELSE integrations END,
                        is_public = COALESCE($29, is_public),
                        visibility = COALESCE($30, visibility),
                        tier = COALESCE($31, tier),
                        sso_enabled = COALESCE($32, sso_enabled),
                        sso_provider = COALESCE($33, sso_provider),
                        allowed_email_domains = CASE WHEN $34::text IS NOT NULL THEN $34 ELSE allowed_email_domains END,
                        default_channel_id = CASE WHEN $35::boolean THEN $36::text ELSE default_channel_id END,
                        domain_verification_token = COALESCE($37, domain_verification_token),
                        domain_verified = COALESCE($38, domain_verified),
                        sso_enforced = COALESCE($39, sso_enforced),
                        updated_at = NOW()
                     WHERE id = $15 AND (platform_id = $16 OR platform_id IS NULL)`,
                    [
                        name || null,
                        description !== undefined ? description : null,
                        color || null,
                        icon || null,
                        iconUrl !== undefined ? iconUrl : null,
                        tags ? JSON.stringify(tags) : null,
                        emojis ? JSON.stringify(emojis) : null,
                        typeof boostsCount === 'number' ? boostsCount : null,
                        typeof boostTier === 'number' ? boostTier : null,
                        toJsonParam(onboarding),
                        toJsonParam(safetySettings),
                        toJsonParam(serverTag),
                        toJsonParam(accessSettings),
                        toJsonParam(installedApps),
                        id,
                        platformId,
                        hasServerBanner,
                        effectiveServerBanner ?? null,
                        customInviteVanity !== undefined,
                        normalizedVanity ?? null,
                        inviteBackgroundUrl !== undefined,
                        inviteBackgroundUrl ? inviteBackgroundUrl : null,
                        typeof showBoostProgressBar === 'boolean' ? showBoostProgressBar : null,
                        toJsonParam(stickers),
                        toJsonParam(sounds),
                        toJsonParam(effectiveEngagementSettings),
                        toJsonParam(communitySettings),
                        toJsonParam(integrations),
                        derivedIsPublic !== undefined ? derivedIsPublic : null,
                        derivedVisibility || null,
                        tier || null,
                        typeof ssoEnabled === 'boolean' ? ssoEnabled : null,
                        ssoProvider || null,
                        toJsonParam(allowedEmailDomains),
                        defaultChannelId !== undefined,
                        defaultChannelId || null,
                        domainVerificationToken || null,
                        typeof domainVerified === 'boolean' ? domainVerified : null,
                        typeof ssoEnforced === 'boolean' ? ssoEnforced : null,
                        hasProfileBanner,
                        effectiveProfileBanner ?? null,
                    ]
                );
            } catch (e) {}
        }

        const idx = memoryHubs.findIndex(h => h.id === id);
        if (idx >= 0) {
            if (name) memoryHubs[idx].name = name;
            if (description !== undefined) memoryHubs[idx].description = description;
            if (color) memoryHubs[idx].color = color;
            if (iconUrl !== undefined) memoryHubs[idx].iconUrl = iconUrl;
            if (hasServerBanner) memoryHubs[idx].serverBannerUrl = effectiveServerBanner;
            if (hasProfileBanner) memoryHubs[idx].bannerUrl = effectiveProfileBanner;
            if (inviteBackgroundUrl !== undefined) memoryHubs[idx].inviteBackgroundUrl = inviteBackgroundUrl || null;
            if (typeof showBoostProgressBar === 'boolean') memoryHubs[idx].showBoostProgressBar = showBoostProgressBar;
            if (customInviteVanity !== undefined) memoryHubs[idx].customInviteVanity = normalizedVanity ?? null;
            if (tags) memoryHubs[idx].tags = tags;
            if (emojis) memoryHubs[idx].emojis = emojis;
            if (stickers) memoryHubs[idx].stickers = stickers;
            if (sounds) memoryHubs[idx].sounds = sounds;
            if (typeof boostsCount === 'number') memoryHubs[idx].boostsCount = boostsCount;
            if (typeof boostTier === 'number') memoryHubs[idx].boostTier = boostTier;
            if (onboarding !== undefined) memoryHubs[idx].onboarding = onboarding;
            if (safetySettings !== undefined) memoryHubs[idx].safetySettings = safetySettings;
            if (serverTag !== undefined) memoryHubs[idx].serverTag = serverTag;
            if (accessSettings !== undefined) memoryHubs[idx].accessSettings = accessSettings;
            if (installedApps !== undefined) memoryHubs[idx].installedApps = installedApps;
            if (effectiveEngagementSettings !== undefined) memoryHubs[idx].engagementSettings = effectiveEngagementSettings;
            if (communitySettings !== undefined) memoryHubs[idx].communitySettings = communitySettings;
            if (integrations !== undefined) memoryHubs[idx].integrations = integrations;
            if (derivedIsPublic !== undefined) memoryHubs[idx].isPublic = derivedIsPublic;
            if (derivedVisibility !== undefined) memoryHubs[idx].visibility = derivedVisibility;
            if (tier !== undefined) memoryHubs[idx].tier = tier;
            if (typeof ssoEnabled === 'boolean') memoryHubs[idx].ssoEnabled = ssoEnabled;
            if (ssoProvider !== undefined) memoryHubs[idx].ssoProvider = ssoProvider;
            if (allowedEmailDomains !== undefined) memoryHubs[idx].allowedEmailDomains = allowedEmailDomains;
            if (defaultChannelId !== undefined) memoryHubs[idx].defaultChannelId = defaultChannelId;
            if (domainVerificationToken !== undefined) memoryHubs[idx].domainVerificationToken = domainVerificationToken;
            if (typeof domainVerified === 'boolean') memoryHubs[idx].domainVerified = domainVerified;
            if (typeof ssoEnforced === 'boolean') memoryHubs[idx].ssoEnforced = ssoEnforced;
        }

        const hubDiff = buildHubUpdateChanges(prevHubSnapshot, { ...body, ...(normalizedVanity !== undefined ? { customInviteVanity: normalizedVanity } : {}) });
        const resolvedHubTarget = name || prevHubSnapshot?.name || await resolveHubDisplayName(ds, id);
        await auditAction(req, ds, id, 'HUB_UPDATED', resolvedHubTarget, {
            _targetId: id,
            changes: hubDiff.changes,
            summaryFields: hubDiff.summaryFields,
            ...(name ? { name } : {}),
            ...(normalizedVanity !== undefined ? { customInviteVanity: normalizedVanity } : {}),
        });
        if (typeof boostTier === 'number' || typeof boostsCount === 'number') {
            void syncMediaPauseStates({ colonyId: id });
        }
        let updated = null;
        if (ds && dbReady) {
            try {
                const freshRows = await ds.query(
                    `SELECT h.*, (SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) as members_count
                     FROM anticeil_community_hubs h WHERE h.id = $1 LIMIT 1`,
                    [id]
                );
                if (freshRows && freshRows[0]) {
                    const r = freshRows[0];
                    const realCount = Number(r.members_count || 0) > 0 ? Number(r.members_count) : (r.owner_id ? 1 : 0);
                    updated = formatHubSummary(r, realCount, 'owner');
                }
            } catch {}
        }
        if (!updated) {
            updated = idx >= 0 ? memoryHubs[idx] : formatHubSummary({ id, ...body, customInviteVanity: normalizedVanity, isPublic: derivedIsPublic, visibility: derivedVisibility }, 1, 'owner');
        }
        if (idx < 0 && updated?.id) memoryHubs.push(updated);
        await persistCoreStoreKv('hubs', memoryHubs);
        if (app.io) app.io.emit('COMMUNITY_HUB_UPDATED', updated);
        return updated;
    };

    const testEngagementSystemMessageHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const hubId = req.params?.id || req.params?.hubId || req.params?.colonyId;
        const body = req.body || {};
        const kind = body.kind === 'boost' || body.kind === 'tips' ? body.kind : 'welcome';
        const hub = await loadHubRecordById(ds, hubId);
        if (!hub) {
            return reply.status(404).send({ message: 'Colony tidak ditemukan' });
        }
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady,
            getDbUserProfile,
            getReqUserId,
            fallbackName: 'Admin Colony',
        });
        const msg = await dispatchColonySystemMessage(ds, {
            hub,
            kind,
            actorId: actor.actorId || 'system',
            actorName: actor.actorName,
            actorAvatar: actor.actorAvatar,
            boostsCount: hub.boostsCount || 1,
            boostTier: hub.boostTier || 1,
            explicitChannelId: body.systemChannelId || undefined,
            force: body.force !== undefined ? Boolean(body.force) : true,
        });
        if (!msg) {
            return reply.status(400).send({ message: 'Tidak ada saluran teks tujuan untuk mengirim pesan sistem.' });
        }
        return reply.status(201).send({ success: true, message: msg });
    };

    const getHubOnboardingHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        if (ds && dbReady) {
            try {
                const res = await ds.query('SELECT onboarding FROM anticeil_community_hubs WHERE id = $1', [targetId]);
                if (res && res.length > 0 && res[0].onboarding) {
                    const parsed = typeof res[0].onboarding === 'string' ? JSON.parse(res[0].onboarding) : res[0].onboarding;
                    return reply.send(parsed);
                }
            } catch (e) {}
        }
        const kvOnb = await kvGet(`colony_onboarding_${targetId}`, null);
        if (kvOnb) return reply.send(kvOnb);
        const hub = memoryHubs.find(h => h.id === targetId);
        return reply.send(hub?.onboarding || { enabled: false });
    };

    const updateHubOnboardingHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        const onboarding = req.body || {};
        const onboardingJson = JSON.stringify(onboarding);

        if (ds && dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_hubs SET onboarding = $1, updated_at = NOW() WHERE id = $2',
                    [onboardingJson, targetId]
                );
            } catch (e) {}
        }
        const idx = memoryHubs.findIndex(h => h.id === targetId);
        if (idx >= 0) {
            memoryHubs[idx].onboarding = onboarding;
        }
        await kvSet(`colony_onboarding_${targetId}`, onboarding);
        await persistCoreStoreKv('hubs', memoryHubs);
        await auditAction(req, ds, targetId, 'ONBOARDING_UPDATED', await resolveHubDisplayName(ds, targetId), { _targetId: targetId, questionsCount: Array.isArray(onboarding?.questions) ? onboarding.questions.length : 0, enabled: Boolean(onboarding?.enabled) });
        if (app.io) {
            app.io.emit('COMMUNITY_ONBOARDING_UPDATED', { hubId: targetId, onboarding });
            if (idx >= 0) app.io.emit('COMMUNITY_HUB_UPDATED', memoryHubs[idx]);
        }
        return reply.send({ success: true, onboarding });
    };

    const completeHubOnboardingHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        const userId = req.principal?.id || req.body?.userId || 'guest';
        const userName = req.principal?.name || req.body?.userName || 'Member';
        const { answers, agreedRules } = req.body || {};

        await kvSet(`colony_onboarded_${targetId}_${userId}`, { userId, userName, answers, agreedRules, completedAt: new Date().toISOString() });
        await auditAction(req, ds, targetId, 'MEMBER_ONBOARDED', userName, { _targetId: userId, answers, agreedRules });
        if (app.io) {
            app.io.emit('COMMUNITY_MEMBER_ONBOARDED', { hubId: targetId, userId, userName, answers });
        }
        return reply.send({ success: true, message: 'Onboarding completed successfully' });
    };

    const getHubSafetyHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const ctx = await loadColonySafetyContext(buildModerationCtx(ds), { hubId: targetHubId });
        return reply.send(ctx.safety);
    };

    const updateHubSafetyHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, targetHubId, 'manage_colony', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        const prevCtx = await loadColonySafetyContext(modCtx, { hubId: targetHubId });
        const safetyPayload = normalizeSafetySettings(req.body || {});

        if (ds && dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs 
                     SET safety_settings = $1, updated_at = NOW() 
                     WHERE id = $2`,
                    [JSON.stringify(safetyPayload), targetHubId]
                );
            } catch (e) {}
        }

        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            memoryHubs[idx].safetySettings = safetyPayload;
        }
        await kvSet(`colony_safety_${targetHubId}`, safetyPayload);
        await persistCoreStoreKv('hubs', memoryHubs);

        const { changes, summaryFields } = buildSafetyUpdateChanges(prevCtx.safety, safetyPayload);
        await auditAction(req, ds, targetHubId, 'SAFETY_SETTINGS_UPDATED', await resolveHubDisplayName(ds, targetHubId), {
            _targetId: targetHubId,
            changes,
            summaryFields,
            captchaOnJoin: safetyPayload.raidProtection.captchaOnJoin,
            raidAlerts: safetyPayload.raidProtection.raidAlerts,
            autoPauseInvites: safetyPayload.raidProtection.autoPauseInvites,
            customKeywordsCount: safetyPayload.autoMod.customBlocklist.length,
            require2faModeration: safetyPayload.permissions.require2faModeration,
        });
        if (app.io) {
            app.io.emit('COMMUNITY_SAFETY_UPDATED', { hubId: targetHubId, safetySettings: safetyPayload });
        }
        return reply.send(safetyPayload);
    };

    const testAutoModHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, targetHubId, 'manage_colony');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const body = req.body || {};
        const decision = await evaluateColonySafetyContent(modCtx, {
            hubId: targetHubId,
            channelId: body.channelId || null,
            senderId: 'simulator_member',
            senderName: 'Simulasi Anggota',
            senderRole: body.senderRole || 'member',
            content: String(body.content || ''),
            attachments: Array.isArray(body.attachments) ? body.attachments : [],
            draftSafety: body.draftSafety || undefined,
            dryRun: true,
        });
        return reply.send(
            decision.allowed
                ? { allowed: true }
                : { allowed: false, rule: decision.rule, matchedKeyword: decision.matchedKeyword, reason: decision.message }
        );
    };

    const getHubSafetyIncidentsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const safetyActions = [
            'AUTOMOD_BLOCK',
            'SAFETY_SETTINGS_UPDATED',
            'RAID_ALERT',
            'INVITES_PAUSED',
            'INVITES_RESUMED',
            'MEMBER_WARN',
            'MODERATOR_WARN',
            'MESSAGE_REPORTED',
            'REPORT_RESOLVED',
            'MEMBER_TIMEOUT',
            'MEMBER_BAN',
            'MEMBER_PRUNE',
        ];
        const { items } = await queryColonyAuditLogs({
            ds,
            dbReady,
            memoryAuditLog,
            memoryHubs,
            hubId: targetHubId,
            limit: 100,
            offset: 0,
        });
        const safetySet = new Set(safetyActions);
        return reply.send((items || []).filter(r => safetySet.has(r.action)));
    };

    const getHubTagHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT server_tag FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (rows && rows.length > 0 && rows[0].server_tag) {
                    const parsed = typeof rows[0].server_tag === 'string' ? JSON.parse(rows[0].server_tag) : rows[0].server_tag;
                    if (parsed && parsed.name) return reply.send(parsed);
                }
            } catch (e) {}
        }
        const kvTag = await kvGet(`colony_tag_${targetHubId}`, null);
        if (kvTag?.name) return reply.send(kvTag);
        const memHub = memoryHubs.find((h) => h.id === targetHubId);
        if (memHub?.serverTag?.name) return reply.send(memHub.serverTag);
        return reply.send({ name: 'ATLA', badge: 'sword', color: '#14b8a6' });
    };

    const updateHubTagHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const tagPayload = req.body || {};

        if (ds && dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs 
                     SET server_tag = $1, updated_at = NOW() 
                     WHERE id = $2`,
                    [JSON.stringify(tagPayload), targetHubId]
                );
            } catch (e) {}
        }

        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            memoryHubs[idx].serverTag = tagPayload;
        }
        await kvSet(`colony_tag_${targetHubId}`, tagPayload);
        await persistCoreStoreKv('hubs', memoryHubs);

        await auditAction(req, ds, targetHubId, 'SERVER_TAG_UPDATED', tagPayload?.name || await resolveHubDisplayName(ds, targetHubId), { _targetId: targetHubId, tag: tagPayload?.name, badge: tagPayload?.badge });
        if (app.io) {
            app.io.emit('COMMUNITY_TAG_UPDATED', { hubId: targetHubId, serverTag: tagPayload });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId, serverTag: tagPayload });
        }
        return reply.send({ success: true, serverTag: tagPayload });
    };

    const getHubAccessHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        const defaultAccess = {
            joinMethod: 'invite_only',
            ageRestricted: false,
            rulesEnabled: true,
            rules: [
                'Be civil and respectful to all members.',
                'No spamming, advertising, or self-promotion without permission.',
                'Keep discussions in relevant channels.'
            ],
            questions: [
                'Kenapa Anda ingin bergabung dengan komunitas ini?',
                'Dari mana Anda mengetahui server kami?'
            ]
        };

        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT access_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (rows && rows.length > 0 && rows[0].access_settings) {
                    const parsed = typeof rows[0].access_settings === 'string' ? JSON.parse(rows[0].access_settings) : rows[0].access_settings;
                    const qs = parsed.screeningQuestions || parsed.questions || defaultAccess.questions;
                    return reply.send({ ...defaultAccess, ...parsed, questions: qs, screeningQuestions: qs });
                }
            } catch (e) {}
        }
        const kvAccess = await kvGet(`colony_access_${targetHubId}`, null);
        const memAccessHub = memoryHubs.find(h => h.id === targetHubId);
        const merged = kvAccess || memAccessHub?.accessSettings;
        if (merged) {
            const qs = merged.screeningQuestions || merged.questions || defaultAccess.questions;
            return reply.send({ ...defaultAccess, ...merged, questions: qs, screeningQuestions: qs });
        }
        return reply.send({ ...defaultAccess, screeningQuestions: defaultAccess.questions });
    };

    const updateHubAccessHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const rawAccessBody = req.body || {};
        const syncedQuestions = rawAccessBody.screeningQuestions || rawAccessBody.questions;
        const accessPayload = {
            ...rawAccessBody,
            ...(syncedQuestions ? { questions: syncedQuestions, screeningQuestions: syncedQuestions } : {}),
        };
        const derivedPublic = accessPayload.joinMethod === 'discoverable';
        const derivedVis = derivedPublic ? 'public' : 'private';

        if (ds && dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_community_hubs 
                     SET access_settings = $1, is_public = $2, visibility = $3, updated_at = NOW() 
                     WHERE id = $4`,
                    [JSON.stringify(accessPayload), derivedPublic, derivedVis, targetHubId]
                );
            } catch (e) {}
        }

        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            memoryHubs[idx].accessSettings = accessPayload;
            memoryHubs[idx].ageRestricted = Boolean(accessPayload.ageRestricted);
            memoryHubs[idx].isPublic = derivedPublic;
            memoryHubs[idx].visibility = derivedVis;
        } else if (targetHubId) {
            memoryHubs.push({
                id: targetHubId,
                name: targetHubId,
                accessSettings: accessPayload,
                ageRestricted: Boolean(accessPayload.ageRestricted),
                isPublic: derivedPublic,
                visibility: derivedVis,
            });
        }

        await kvSet(`colony_access_${targetHubId}`, accessPayload);
        await persistCoreStoreKv('hubs', memoryHubs);
        await auditAction(req, ds, targetHubId, 'ACCESS_SETTINGS_UPDATED', await resolveHubDisplayName(ds, targetHubId), { _targetId: targetHubId, visibility: derivedVis, isPublic: derivedPublic });
        if (app.io) {
            app.io.emit('COMMUNITY_ACCESS_UPDATED', { hubId: targetHubId, accessSettings: accessPayload });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId, accessSettings: accessPayload, isPublic: derivedPublic, visibility: derivedVis });
        }
        return reply.send({ success: true, accessSettings: accessPayload, isPublic: derivedPublic, visibility: derivedVis });
    };

    const getHubApplicationsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await requireHubPerm(req, reply, targetHubId, 'kick_members');
        if (!perm) return;

        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_applications WHERE hub_id = $1 ORDER BY created_at DESC',
                    [targetHubId]
                );
                const list = (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    userId: r.user_id,
                    userName: r.user_name,
                    userAvatar: r.user_avatar,
                    answers: typeof r.answers === 'string' ? JSON.parse(r.answers) : (r.answers || {}),
                    status: r.status,
                    createdAt: r.created_at
                }));
                return reply.send(list);
            } catch (e) {}
        }
        return reply.send(await listApplicationsKv(targetHubId));
    };

    const createHubApplicationHandler = async (req, reply) => {
        await ensureTables();
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const userId = callerId;
        const userName = req.principal?.name || req.body?.userName || 'Calon Anggota';
        const userAvatar = req.body?.userAvatar || null;
        const answers = req.body?.answers || {};

        const appId = `app_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        if (ds && dbReady) {
            try {
                await ds.query(
                    `INSERT INTO anticeil_community_applications (id, hub_id, user_id, user_name, user_avatar, answers, status, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, 'pending', NOW(), NOW())`,
                    [appId, targetHubId, userId, userName, userAvatar, JSON.stringify(answers)]
                );
            } catch (e) {}
        }

        const appItem = {
            id: appId,
            hubId: targetHubId,
            userId,
            userName,
            userAvatar,
            answers,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        await upsertApplicationKv(targetHubId, appItem);
        if (app.io) {
            app.io.emit('COMMUNITY_APPLICATION_SUBMITTED', appItem);
        }
        return reply.send({ success: true, application: appItem });
    };

    const approveHubApplicationHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await requireHubPerm(req, reply, targetHubId, 'kick_members');
        if (!perm) return;

        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_applications WHERE id = $1 AND hub_id = $2 LIMIT 1',
                    [appId, targetHubId]
                );
                if (rows && rows.length > 0) {
                    const applicant = rows[0];
                    await ds.query(
                        'UPDATE anticeil_community_applications SET status = $1, updated_at = NOW() WHERE id = $2',
                        ['approved', appId]
                    );

                    const memId = `mem_${targetHubId}_${applicant.user_id}`;
                    await ds.query(
                        'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING',
                        [memId, targetHubId, applicant.user_id, 'member', 'Anggota']
                    );

                    await auditAction(req, ds, targetHubId, 'APPLICATION_APPROVED', applicant.user_name || appId, { _targetId: appId, appId });
                    if (app.io) {
                        app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'approved' });
                        app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: targetHubId, userId: applicant.user_id });
                    }
                    return reply.send({ success: true, message: 'Permohonan berhasil disetujui' });
                }
            } catch (e) {}
        }
        const apps = await listApplicationsKv(targetHubId);
        const applicant = apps.find(a => a.id === appId);
        if (!applicant) {
            return reply.status(404).send({ success: false, message: 'Permohonan tidak ditemukan' });
        }
        await upsertApplicationKv(targetHubId, { ...applicant, status: 'approved', updatedAt: new Date().toISOString() });
        if (!memoryHubMembers[targetHubId]) memoryHubMembers[targetHubId] = {};
        memoryHubMembers[targetHubId][applicant.userId] = 'member';
        await persistCoreStoreKv('members', memoryHubMembers);
        await auditAction(req, ds, targetHubId, 'APPLICATION_APPROVED', applicant.userName || appId, { _targetId: appId, appId });
        if (app.io) {
            app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'approved' });
            app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: targetHubId, userId: applicant.userId });
        }
        return reply.send({ success: true, message: 'Permohonan berhasil disetujui' });
    };

    const rejectHubApplicationHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await requireHubPerm(req, reply, targetHubId, 'kick_members');
        if (!perm) return;

        if (ds && dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_applications SET status = $1, updated_at = NOW() WHERE id = $2',
                    ['rejected', appId]
                );
                await auditAction(req, ds, targetHubId, 'APPLICATION_REJECTED', appId, { _targetId: appId, appId });
                if (app.io) {
                    app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'rejected' });
                }
                return reply.send({ success: true, message: 'Permohonan berhasil ditolak' });
            } catch (e) {}
        }
        const apps = await listApplicationsKv(targetHubId);
        const applicant = apps.find(a => a.id === appId);
        if (applicant) {
            await upsertApplicationKv(targetHubId, { ...applicant, status: 'rejected', updatedAt: new Date().toISOString() });
        }
        await auditAction(req, ds, targetHubId, 'APPLICATION_REJECTED', applicant?.userName || appId, { _targetId: appId, appId });
        if (app.io) {
            app.io.emit('COMMUNITY_APPLICATION_RESOLVED', { hubId: targetHubId, appId, status: 'rejected' });
        }
        return reply.send({ success: true, message: 'Permohonan berhasil ditolak' });
    };

    const getColonyAppsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;

        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_colony_apps WHERE hub_id = $1 ORDER BY installed_at DESC',
                    [targetHubId]
                );
                if (rows && rows.length > 0) {
                    const apps = rows.map(r => ({
                        id: r.app_id,
                        name: r.name,
                        description: r.description || '',
                        category: r.category || 'Utilities',
                        icon: r.icon,
                        banner: r.banner,
                        badge: r.badge,
                        verified: Boolean(r.verified),
                        slashCommands: r.slash_commands ? (typeof r.slash_commands === 'string' ? JSON.parse(r.slash_commands) : r.slash_commands) : [],
                        permissions: r.permissions ? (typeof r.permissions === 'string' ? JSON.parse(r.permissions) : r.permissions) : [],
                        allowedChannels: r.allowed_channels ? (typeof r.allowed_channels === 'string' ? JSON.parse(r.allowed_channels) : r.allowed_channels) : [],
                        settings: r.settings ? (typeof r.settings === 'string' ? JSON.parse(r.settings) : r.settings) : {},
                        enabled: r.enabled !== false,
                        installedBy: r.installed_by || 'Admin',
                        installedAt: r.installed_at
                    }));
                    return reply.send(apps);
                }

                // Fallback to installed_apps in anticeil_community_hubs
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    const parsed = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        return reply.send(parsed);
                    }
                }
            } catch (e) {}
        }

        const kvApps = await kvGet(`colony_apps_${targetHubId}`, null);
        if (Array.isArray(kvApps)) {
            return reply.send(kvApps);
        }
        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(memoryHubs[idx].installedApps)) {
            return reply.send(memoryHubs[idx].installedApps);
        }
        return reply.send([]);
    };

    const installColonyAppHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;
        const body = req.body || {};

        const appData = {
            id: appId,
            name: body.name || appId,
            description: body.description || '',
            category: body.category || 'Utilities',
            icon: body.icon || '🤖',
            banner: body.banner || '',
            badge: body.badge || 'Colony Bot',
            verified: body.verified !== undefined ? Boolean(body.verified) : true,
            slashCommands: Array.isArray(body.slashCommands) ? body.slashCommands : (body.commands || []),
            permissions: Array.isArray(body.permissions) ? body.permissions : ['Send Messages', 'Embed Links', 'Use Slash Commands'],
            allowedChannels: Array.isArray(body.allowedChannels) ? body.allowedChannels : [],
            settings: body.settings || {},
            enabled: true,
            installedBy: req.principal?.name || 'Admin',
            installedAt: new Date().toISOString()
        };

        if (ds && dbReady) {
            try {
                const rowId = `app_${targetHubId}_${appId}`;
                await ds.query(
                    `INSERT INTO anticeil_colony_apps (
                        id, hub_id, app_id, name, description, category, icon, banner, badge, verified,
                        slash_commands, permissions, allowed_channels, settings, enabled, installed_by, installed_at, updated_at
                    ) VALUES (
                        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
                        $11, $12, $13, $14, true, $15, NOW(), NOW()
                    )
                    ON CONFLICT (hub_id, app_id) DO UPDATE SET
                        name = EXCLUDED.name,
                        description = EXCLUDED.description,
                        category = EXCLUDED.category,
                        icon = EXCLUDED.icon,
                        banner = EXCLUDED.banner,
                        badge = EXCLUDED.badge,
                        verified = EXCLUDED.verified,
                        slash_commands = EXCLUDED.slash_commands,
                        permissions = EXCLUDED.permissions,
                        enabled = true,
                        updated_at = NOW()`,
                    [
                        rowId,
                        targetHubId,
                        appId,
                        appData.name,
                        appData.description,
                        appData.category,
                        appData.icon,
                        appData.banner,
                        appData.badge,
                        appData.verified,
                        JSON.stringify(appData.slashCommands),
                        JSON.stringify(appData.permissions),
                        JSON.stringify(appData.allowedChannels),
                        JSON.stringify(appData.settings),
                        appData.installedBy
                    ]
                );

                // Sync to anticeil_community_hubs.installed_apps
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                let currApps = [];
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    try {
                        currApps = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                        if (!Array.isArray(currApps)) currApps = [];
                    } catch (e) {}
                }
                const filtered = currApps.filter(a => a.id !== appId);
                filtered.push(appData);
                await ds.query(
                    'UPDATE anticeil_community_hubs SET installed_apps = $1, updated_at = NOW() WHERE id = $2',
                    [JSON.stringify(filtered), targetHubId]
                );

                // Add bot as colony member
                const botUserId = `bot_${appId}`;
                const botMemberId = `mem_${targetHubId}_${botUserId}`;
                await ds.query(
                    `INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label)
                     VALUES ($1, $2, $3, 'bot', 'Bot')
                     ON CONFLICT (hub_id, user_id) DO UPDATE SET role = 'bot', role_label = 'Bot'`,
                    [botMemberId, targetHubId, botUserId]
                );
            } catch (e) {}
        }

        const existingKvApps = await kvGet(`colony_apps_${targetHubId}`, []);
        const nextKvApps = (Array.isArray(existingKvApps) ? existingKvApps : []).filter(a => a.id !== appId);
        nextKvApps.push(appData);
        await kvSet(`colony_apps_${targetHubId}`, nextKvApps);
        if (!memoryHubMembers[targetHubId]) memoryHubMembers[targetHubId] = {};
        memoryHubMembers[targetHubId][`bot_${appId}`] = 'bot';

        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0) {
            const list = Array.isArray(memoryHubs[idx].installedApps) ? memoryHubs[idx].installedApps : [];
            const filtered = list.filter(a => a.id !== appId);
            filtered.push(appData);
            memoryHubs[idx].installedApps = filtered;
        }

        await auditAction(req, ds, targetHubId, 'APP_INSTALLED', appData.name, { _targetId: appId, appId, permissions: appData.permissions });
        if (app.io) {
            app.io.emit('COLONY_APP_INSTALLED', { hubId: targetHubId, app: appData });
            app.io.emit('COMMUNITY_MEMBER_JOINED', {
                hubId: targetHubId,
                member: {
                    id: `bot_${appId}`,
                    name: appData.name,
                    role: 'bot',
                    roleLabel: 'Bot',
                    avatarUrl: appData.icon,
                    isBot: true
                }
            });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId });
        }

        return reply.send({ success: true, app: appData });
    };

    const uninstallColonyAppHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;

        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_colony_apps WHERE hub_id = $1 AND app_id = $2', [targetHubId, appId]);

                // Sync to anticeil_community_hubs.installed_apps
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    try {
                        const currApps = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                        if (Array.isArray(currApps)) {
                            const filtered = currApps.filter(a => a.id !== appId);
                            await ds.query('UPDATE anticeil_community_hubs SET installed_apps = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(filtered), targetHubId]);
                        }
                    } catch (e) {}
                }

                // Remove bot member
                const botUserId = `bot_${appId}`;
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [targetHubId, botUserId]);
            } catch (e) {}
        }

        const existingKvApps = await kvGet(`colony_apps_${targetHubId}`, []);
        await kvSet(`colony_apps_${targetHubId}`, (Array.isArray(existingKvApps) ? existingKvApps : []).filter(a => a.id !== appId));
        if (memoryHubMembers[targetHubId]) delete memoryHubMembers[targetHubId][`bot_${appId}`];

        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(memoryHubs[idx].installedApps)) {
            memoryHubs[idx].installedApps = memoryHubs[idx].installedApps.filter(a => a.id !== appId);
        }

        await auditAction(req, ds, targetHubId, 'APP_UNINSTALLED', appId, { _targetId: appId, appId });
        if (app.io) {
            app.io.emit('COLONY_APP_UNINSTALLED', { hubId: targetHubId, appId });
            app.io.emit('COMMUNITY_MEMBER_REMOVED', { hubId: targetHubId, userId: `bot_${appId}` });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId });
        }

        return reply.send({ success: true, appId });
    };

    const updateColonyAppPermissionsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id, hubId, colonyId, appId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const perm = await requireHubPerm(req, reply, targetHubId, 'manage_colony');
        if (!perm) return;
        const { permissions, allowedChannels, enabled, settings } = req.body || {};

        if (ds && dbReady) {
            try {
                await ds.query(
                    `UPDATE anticeil_colony_apps
                     SET permissions = CASE WHEN $1::text IS NOT NULL THEN $1 ELSE permissions END,
                         allowed_channels = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE allowed_channels END,
                         enabled = COALESCE($3, enabled),
                         settings = CASE WHEN $4::text IS NOT NULL THEN $4 ELSE settings END,
                         updated_at = NOW()
                     WHERE hub_id = $5 AND app_id = $6`,
                    [
                        permissions ? JSON.stringify(permissions) : null,
                        allowedChannels ? JSON.stringify(allowedChannels) : null,
                        typeof enabled === 'boolean' ? enabled : null,
                        settings ? JSON.stringify(settings) : null,
                        targetHubId,
                        appId
                    ]
                );

                // Update hub installed_apps json
                const hubRows = await ds.query('SELECT installed_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [targetHubId]);
                if (hubRows && hubRows.length > 0 && hubRows[0].installed_apps) {
                    try {
                        const curr = typeof hubRows[0].installed_apps === 'string' ? JSON.parse(hubRows[0].installed_apps) : hubRows[0].installed_apps;
                        if (Array.isArray(curr)) {
                            const updated = curr.map(a => {
                                if (a.id === appId) {
                                    return {
                                        ...a,
                                        permissions: permissions !== undefined ? permissions : a.permissions,
                                        allowedChannels: allowedChannels !== undefined ? allowedChannels : a.allowedChannels,
                                        enabled: enabled !== undefined ? enabled : a.enabled,
                                        settings: settings !== undefined ? settings : a.settings
                                    };
                                }
                                return a;
                            });
                            await ds.query('UPDATE anticeil_community_hubs SET installed_apps = $1, updated_at = NOW() WHERE id = $2', [JSON.stringify(updated), targetHubId]);
                        }
                    } catch (e) {}
                }
            } catch (e) {}
        }

        const existingKvApps = await kvGet(`colony_apps_${targetHubId}`, []);
        if (Array.isArray(existingKvApps)) {
            await kvSet(`colony_apps_${targetHubId}`, existingKvApps.map(a => {
                if (a.id === appId) {
                    return {
                        ...a,
                        permissions: permissions !== undefined ? permissions : a.permissions,
                        allowedChannels: allowedChannels !== undefined ? allowedChannels : a.allowedChannels,
                        enabled: enabled !== undefined ? enabled : a.enabled,
                        settings: settings !== undefined ? settings : a.settings
                    };
                }
                return a;
            }));
        }

        const idx = memoryHubs.findIndex(h => h.id === targetHubId);
        if (idx >= 0 && Array.isArray(memoryHubs[idx].installedApps)) {
            memoryHubs[idx].installedApps = memoryHubs[idx].installedApps.map(a => {
                if (a.id === appId) {
                    return {
                        ...a,
                        permissions: permissions !== undefined ? permissions : a.permissions,
                        allowedChannels: allowedChannels !== undefined ? allowedChannels : a.allowedChannels,
                        enabled: enabled !== undefined ? enabled : a.enabled,
                        settings: settings !== undefined ? settings : a.settings
                    };
                }
                return a;
            });
        }

        await auditAction(req, ds, targetHubId, 'APP_PERMISSIONS_UPDATED', appId, { _targetId: appId, permissions, allowedChannels, enabled });
        if (app.io) {
            app.io.emit('COLONY_APP_UPDATED', { hubId: targetHubId, appId, permissions, allowedChannels, enabled });
            app.io.emit('COMMUNITY_HUB_UPDATED', { id: targetHubId });
        }

        return reply.send({ success: true, appId, permissions, allowedChannels, enabled });
    };

    const deleteHubHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        const { id } = req.params;
        const platformId = await resolvePlatformId(req, ds);

        if (id === 'anticeil') {
            return reply.status(403).send({ message: 'Colony resmi Anticeil tidak dapat dihapus.' });
        }

        if (ds && dbReady) {
            try {
                const hubRows = await ds.query('SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                if (!hubRows || hubRows.length === 0) {
                    return reply.status(404).send({ message: 'Colony tidak ditemukan.' });
                }
                const ownerId = hubRows[0].owner_id;
                if (ownerId && ownerId !== userId) {
                    return reply.status(403).send({ message: 'Hanya Pemilik Colony yang berhak menghapus Colony ini.' });
                }
                await ds.query('DELETE FROM anticeil_colony_apps WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_assignments WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_calendar_events WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_messages WHERE channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id = $1)', [id]);
                await ds.query('DELETE FROM anticeil_community_channels WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_roles WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_invites WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_bans WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_audit_log WHERE hub_id = $1', [id]);
                await ds.query('DELETE FROM anticeil_community_hubs WHERE id = $1 AND (platform_id = $2 OR platform_id IS NULL)', [id, platformId]);
            } catch (e) {
                console.error('[deleteHubHandler] Error deleting hub:', e);
            }
        }
        const idx = memoryHubs.findIndex(h => h.id === id);
        if (idx >= 0) memoryHubs.splice(idx, 1);
        for (let i = memoryChannels.length - 1; i >= 0; i--) {
            if (memoryChannels[i]?.hubId === id) memoryChannels.splice(i, 1);
        }
        delete memoryHubMembers[id];
        delete memoryRoles[id];
        delete memoryInvites[id];
        delete memoryBans[id];
        await persistCoreStoreKv('hubs', memoryHubs);
        await persistCoreStoreKv('channels', memoryChannels);
        await persistCoreStoreKv('members', memoryHubMembers);
        await persistCoreStoreKv('roles', memoryRoles);
        await persistCoreStoreKv('invites', memoryInvites);
        await persistCoreStoreKv('bans', memoryBans);
        if (app.io) app.io.emit('COMMUNITY_HUB_DELETED', { id });
        return reply.send({ success: true, id });
    };

    const getColonyMembersHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const hubId = req.params?.hubId || req.params?.id;
        if (!hubId || hubId === 'anticeil') {
            return reply.send([]);
        }
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    `SELECT DISTINCT ON (m.user_id)
                        m.user_id as id,
                        m.role,
                        m.role_label as "roleLabel",
                        m.nickname,
                        m.join_method as "joinMethod",
                        m.created_at as "joinedAt",
                        ui."firstName",
                        ui."lastName",
                        ui.email,
                        ui."imageUrl" as avatar,
                        u."platformRole",
                        u.created as "accountCreatedAt",
                        p.avatar_url AS profile_avatar,
                        p.widgets AS profile_widgets
                     FROM anticeil_community_members m
                     LEFT JOIN "user" u ON u.id = m.user_id
                     LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                     LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = m.user_id OR p.user_id = u.id OR p.user_id = ui.id)
                     WHERE m.hub_id = $1
                     ORDER BY m.user_id, CASE WHEN m.role = 'owner' THEN 1 WHEN m.role = 'admin' THEN 2 ELSE 3 END ASC`,
                    [hubId]
                );
                const enriched = [];
                for (const r of rows || []) {
                    const name = `${r.firstName || ''} ${r.lastName || ''}`.trim() || r.email?.split('@')[0] || 'Pengguna Anticeil';
                    let widgets = {};
                    try {
                        widgets = typeof r.profile_widgets === 'string' ? JSON.parse(r.profile_widgets) : (r.profile_widgets || {});
                    } catch {}
                    const resolvedAvatar =
                        (r.profile_avatar && !String(r.profile_avatar).includes('logo.'))
                            ? r.profile_avatar
                            : (r.avatar || null);
                    const colProf = await kvGet(`colony_member_profile_${hubId}_${r.id}`, null);
                    enriched.push({
                        id: r.id,
                        name,
                        nickname: colProf?.nickname || r.nickname || null,
                        email: r.email || '',
                        avatar: colProf?.avatar || resolvedAvatar,
                        username: r.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') || null,
                        role: r.role || 'member',
                        roleLabel: r.roleLabel || (r.role === 'owner' ? 'Pemilik' : r.role === 'admin' ? 'Admin' : undefined),
                        platformRole: r.platformRole || undefined,
                        displayNameStyle: widgets.displayNameStyle || 'default',
                        avatarDecoration: widgets.avatarDecoration || 'none',
                        nameplate: widgets.nameplate || 'none',
                        customCosmeticUrls: widgets.customCosmeticUrls || undefined,
                        joinedAt: r.joinedAt || null,
                        accountCreatedAt: r.accountCreatedAt || null,
                        joinMethod: r.joinMethod || (r.role === 'owner' ? 'Pembuat Colony' : 'Tautan Undangan'),
                        status: resolvePublicPresenceStatus(r.id, getReqUserId(req)),
                    });
                }
                return reply.send(enriched);
            } catch (e) {
                console.error('[getColonyMembersHandler] Error:', e);
            }
        }
        return reply.send(await buildOfflineColonyMembers({ hubId, memoryHubs, memoryHubMembers }));
    };

    const joinColonyHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const platformId = await resolvePlatformId(req, ds);
        const { colonyId, inviteCode, user: joinUser, userId: bodyUserId } = req.body || {};
        const authUserId = getReqUserId(req);
        const reqUserId = authUserId && authUserId !== 'default-user' ? authUserId : (bodyUserId || joinUser?.id);
        if (!reqUserId || reqUserId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Silakan login terlebih dahulu untuk bergabung ke colony.' });
        }

        const rawInviteCode = typeof inviteCode === 'string' ? inviteCode.trim() : '';

        if (ds && dbReady) {
            try {
                let h = null;
                let matchedInvite = null;

                if (rawInviteCode) {
                    const resolved = await resolveInviteTarget(ds, rawInviteCode);
                    if (!resolved) {
                        return reply.status(404).send({
                            error: 'INVITE_NOT_FOUND',
                            message: 'Kode undangan tidak valid, sudah kedaluwarsa, atau telah dicabut.',
                        });
                    }
                    h = resolved.hub;
                    matchedInvite = resolved.invite;
                } else if (colonyId) {
                    const hubRows = await ds.query(
                        "SELECT * FROM anticeil_community_hubs WHERE id = $1 AND id != 'anticeil' LIMIT 1",
                        [colonyId]
                    );
                    h = hubRows?.[0] || null;
                }

                if (!h) {
                    return reply.status(404).send({
                        error: 'COLONY_NOT_FOUND',
                        message: 'Colony atau kode undangan tidak ditemukan.',
                    });
                }

                const eqIds = await resolveEquivalentUserIds(ds, reqUserId);
                const banRows = await ds.query(
                    'SELECT reason FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) LIMIT 1',
                    [h.id, eqIds]
                );
                if (banRows && banRows.length > 0) {
                    return reply.status(403).send({
                        error: 'USER_BANNED',
                        message: 'Anda diblokir dari colony ini dan tidak dapat bergabung.',
                    });
                }

                const existingMem = await ds.query(
                    'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) LIMIT 1',
                    [h.id, eqIds]
                );
                const isOwner = Boolean(h.owner_id && eqIds.includes(String(h.owner_id)));
                const isAlreadyMember = isOwner || Boolean(existingMem && existingMem.length > 0);

                if (!isAlreadyMember) {
                    const isPrivateHub = h.is_public === false || h.visibility === 'private';
                    if (!rawInviteCode && isPrivateHub) {
                        return reply.status(403).send({
                            error: 'INVITE_REQUIRED',
                            message: 'Colony ini bersifat privat dan memerlukan tautan atau kode undangan yang valid.',
                        });
                    }

                    if (rawInviteCode) {
                        const pauseState = await getColonyInvitePauseState(ds, h.id, h);
                        if (pauseState.paused) {
                            return reply.status(403).send({
                                error: 'INVITES_PAUSED',
                                message: pauseState.reason,
                            });
                        }

                        if (matchedInvite) {
                            const expMs = matchedInvite.expires_at ? new Date(matchedInvite.expires_at).getTime() : NaN;
                            if (matchedInvite.expires_at && !Number.isNaN(expMs) && expMs <= Date.now()) {
                                return reply.status(410).send({
                                    error: 'INVITE_EXPIRED',
                                    message: 'Tautan undangan ini sudah kedaluwarsa.',
                                });
                            }

                            const incRows = await ds.query(
                                `UPDATE anticeil_community_invites
                                 SET uses = COALESCE(uses, 0) + 1
                                 WHERE id = $1
                                   AND (expires_at IS NULL OR expires_at > NOW())
                                   AND (COALESCE(max_uses, 0) = 0 OR COALESCE(uses, 0) < max_uses)
                                 RETURNING *`,
                                [matchedInvite.id]
                            );
                            if (!incRows || incRows.length === 0) {
                                const latestRows = await ds.query(
                                    'SELECT expires_at FROM anticeil_community_invites WHERE id = $1 LIMIT 1',
                                    [matchedInvite.id]
                                );
                                const latest = latestRows?.[0];
                                const expiredNow = latest?.expires_at && new Date(latest.expires_at).getTime() <= Date.now();
                                return reply.status(410).send({
                                    error: expiredNow ? 'INVITE_EXPIRED' : 'INVITE_MAX_USES',
                                    message: expiredNow
                                        ? 'Tautan undangan ini sudah kedaluwarsa.'
                                        : 'Batas pemakaian tautan undangan ini sudah habis.',
                                });
                            }
                            if (app.io) {
                                app.io.emit('COMMUNITY_INVITE_USED', {
                                    hubId: h.id,
                                    inviteId: matchedInvite.id,
                                    uses: Number(incRows[0].uses || 0),
                                });
                            }
                        }
                    }

                    const raidCheckDb = await evaluateJoinRaidAndChallenge(buildModerationCtx(ds), {
                        hubId: h.id,
                        hubName: h.name,
                        ownerId: h.owner_id,
                        userId: reqUserId,
                        req,
                    });
                    if (!raidCheckDb.allowed) {
                        return reply.status(raidCheckDb.status).send({
                            error: raidCheckDb.error,
                            message: raidCheckDb.message,
                            ...(raidCheckDb.challenge ? { challenge: raidCheckDb.challenge } : {}),
                        });
                    }

                    await ds.query(
                        'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (hub_id, user_id) DO NOTHING',
                        [`${h.id}_${reqUserId}`, h.id, reqUserId, isOwner ? 'owner' : 'member', isOwner ? 'Pemilik' : 'Anggota', platformId]
                    );
                    await kvSet(`colony_member_joined_${h.id}_${reqUserId}`, new Date().toISOString()).catch(() => {});

                    await auditAction(req, ds, h.id, 'MEMBER_JOIN_INVITE', rawInviteCode || h.name, { _targetId: reqUserId });
                    if (app.io) {
                        app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: h.id, userId: reqUserId });
                    }
                    const joinActor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId, fallbackName: joinUser?.name || await resolveMemberDisplayName(ds, reqUserId) });
                    await dispatchColonySystemMessage(ds, {
                        hub: formatHubSummary(h, 1, 'member'),
                        kind: 'welcome',
                        actorId: reqUserId,
                        actorName: joinActor.actorName,
                        actorAvatar: joinActor.actorAvatar || joinUser?.avatar || null,
                    }).catch(() => {});
                }
                if (!memoryHubMembers[h.id]) memoryHubMembers[h.id] = {};
                memoryHubMembers[h.id][reqUserId] = isOwner ? 'owner' : (existingMem?.[0]?.role || 'member');

                const countRows = await ds.query('SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1', [h.id]);
                const membersCount = Math.max(Number(countRows?.[0]?.cnt || 0), 1);
                const resolvedRole = isOwner ? 'owner' : (existingMem?.[0]?.role || 'member');
                return reply.send({
                    success: true,
                    alreadyMember: isAlreadyMember,
                    colony: formatHubSummary(h, membersCount, resolvedRole),
                });
            } catch (e) {
                console.error('[joinColonyHandler] Error:', e);
                return reply.status(500).send({ error: 'JOIN_COLONY_ERROR', message: 'Gagal bergabung ke colony' });
            }
        }
        let memHub = null;
        if (rawInviteCode) {
            const normCode = rawInviteCode.toUpperCase();
            memHub = memoryHubs.find(
                h =>
                    h.id !== 'anticeil' &&
                    ((h.inviteCode && h.inviteCode.toUpperCase() === normCode) ||
                        (h.customInviteVanity && h.customInviteVanity.toUpperCase() === normCode)),
            );
            if (!memHub) {
                for (const [hid, invList] of Object.entries(memoryInvites || {})) {
                    const matched = (Array.isArray(invList) ? invList : []).find(
                        inv => inv && inv.code && String(inv.code).toUpperCase() === normCode,
                    );
                    if (matched) {
                        if (matched.expiresAt && new Date(matched.expiresAt).getTime() <= Date.now()) {
                            return reply.status(404).send({
                                error: 'INVITE_EXPIRED',
                                message: 'Kode undangan sudah kedaluwarsa.',
                            });
                        }
                        if (matched.maxUses && matched.maxUses > 0 && Number(matched.uses || 0) >= matched.maxUses) {
                            return reply.status(404).send({
                                error: 'INVITE_MAX_USES',
                                message: 'Batas pemakaian tautan undangan ini sudah habis.',
                            });
                        }
                        matched.uses = Number(matched.uses || 0) + 1;
                        await persistCoreStoreKv('invites', memoryInvites);
                        memHub = memoryHubs.find(h => h.id === hid && h.id !== 'anticeil') || null;
                        break;
                    }
                }
            }
        } else if (colonyId) {
            memHub = memoryHubs.find(h => h.id === colonyId && h.id !== 'anticeil');
        }
        if (memHub) {
            const modCtxMem = buildModerationCtx(ds);
            const banCheckMem = await isUserBannedFromHub(modCtxMem, memHub.id, reqUserId);
            if (banCheckMem.banned) {
                return reply.status(403).send({
                    error: 'USER_BANNED',
                    message: 'Anda sedang diblokir dari Colony ini dan tidak dapat bergabung kembali.',
                });
            }
            if (!memoryHubMembers[memHub.id]) memoryHubMembers[memHub.id] = {};
            const already = Boolean(memoryHubMembers[memHub.id][reqUserId] || memHub.ownerId === reqUserId);
            if (!already) {
                if (rawInviteCode) {
                    const pauseStateMem = await getColonyInvitePauseState(ds, memHub.id, memHub);
                    if (pauseStateMem.paused) {
                        return reply.status(403).send({
                            error: 'INVITES_PAUSED',
                            message: pauseStateMem.reason,
                        });
                    }
                }
                const raidCheckMem = await evaluateJoinRaidAndChallenge(modCtxMem, {
                    hubId: memHub.id,
                    hubName: memHub.name,
                    ownerId: memHub.ownerId,
                    userId: reqUserId,
                    req,
                });
                if (!raidCheckMem.allowed) {
                    return reply.status(raidCheckMem.status).send({
                        error: raidCheckMem.error,
                        message: raidCheckMem.message,
                        ...(raidCheckMem.challenge ? { challenge: raidCheckMem.challenge } : {}),
                    });
                }
                await kvSet(`colony_member_joined_${memHub.id}_${reqUserId}`, new Date().toISOString()).catch(() => {});
            }
            memoryHubMembers[memHub.id][reqUserId] = memHub.ownerId === reqUserId ? 'owner' : (memoryHubMembers[memHub.id][reqUserId] || 'member');
            await persistCoreStoreKv('members', memoryHubMembers);
            if (!already) {
                const joinActor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId, fallbackName: joinUser?.name || 'Anggota Baru' });
                if (app.io) {
                    app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: memHub.id, userId: reqUserId });
                }
                await dispatchColonySystemMessage(ds, {
                    hub: memHub,
                    kind: 'welcome',
                    actorId: reqUserId,
                    actorName: joinActor.actorName,
                    actorAvatar: joinActor.actorAvatar || joinUser?.avatar || null,
                }).catch(() => {});
            }
            const memCnt = Math.max(Object.keys(memoryHubMembers[memHub.id]).length, 1);
            return reply.send({
                success: true,
                alreadyMember: already,
                colony: { ...memHub, membersCount: memCnt, role: memoryHubMembers[memHub.id][reqUserId] },
            });
        }
        return reply.status(404).send({ error: 'COLONY_NOT_FOUND', message: 'Colony tidak ditemukan' });
    };

    const resetAllColoniesHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        if (process.env.ALLOW_ADMIN_RESET !== 'true') {
            return reply.status(403).send({ error: 'RESET_DISABLED', message: 'Reset massal dinonaktifkan demi keamanan produksi.' });
        }
        await ensureTables();
        const ds = await getDb();
        let dbRowsRemoved = 0;
        if (ds && dbReady) {
            try {
                const tables = [
                    "DELETE FROM anticeil_colony_apps WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_assignments WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_calendar_events WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_messages WHERE channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id != 'anticeil')",
                    "DELETE FROM anticeil_community_channels WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_members WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_roles WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_invites WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_bans WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_audit_log WHERE hub_id != 'anticeil'",
                    "DELETE FROM anticeil_community_hubs WHERE id != 'anticeil'",
                ];
                for (const sql of tables) {
                    const res = await ds.query(sql);
                    if (Array.isArray(res) && typeof res[1] === 'number') dbRowsRemoved += res[1];
                }
            } catch (e) {
                console.error('[resetAllColoniesHandler] Error:', e);
                return reply.status(500).send({ error: 'Gagal menghapus database colony' });
            }
        }
        const beforeMem = memoryHubs.length;
        for (let i = memoryHubs.length - 1; i >= 0; i--) {
            if (memoryHubs[i]?.id !== 'anticeil') memoryHubs.splice(i, 1);
        }
        for (let i = memoryChannels.length - 1; i >= 0; i--) {
            if (memoryChannels[i]?.hubId !== 'anticeil') memoryChannels.splice(i, 1);
        }
        await persistCoreStoreKv('hubs', memoryHubs);
        await persistCoreStoreKv('channels', memoryChannels);
        return reply.send({ success: true, memoryKeysRemoved: beforeMem - memoryHubs.length, dbRowsRemoved });
    };

    const leaveHubHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id } = req.params;
        const userId = requireAuth(req, reply);
        if (!userId) return;

        if (id === 'anticeil') {
            return reply.status(400).send({ message: 'Anda tidak dapat meninggalkan server resmi Anticeil.' });
        }

        if (ds && dbReady) {
            try {
                // If sole owner, prevent leave; must delete or transfer
                const hubRows = await ds.query('SELECT owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [id]);
                if (hubRows && hubRows[0] && hubRows[0].owner_id === userId) {
                    return reply.status(400).send({ message: 'Pemilik tidak dapat meninggalkan Colony. Silakan hapus Colony atau alihkan kepemilikan terlebih dahulu.' });
                }
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {
                console.error('[leaveHubHandler] Error leaving hub:', e);
            }
        }

        if (memoryHubMembers[id] && memoryHubMembers[id][userId]) {
            delete memoryHubMembers[id][userId];
            await persistCoreStoreKv('members', memoryHubMembers);
        }
        if (app.io) {
            app.io.emit('COMMUNITY_MEMBER_REMOVED', { hubId: id, userId });
        }

        return reply.send({ success: true, message: 'Berhasil keluar dari Colony.', hubId: id });
    };

    const boostHubHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { id } = req.params;
        const currentUserId = requireAuth(req, reply);
        if (!currentUserId) return;
        const now = new Date();
        let count = 1;
        let tier = 0;
        let remainingBoostSlots = 0;
        let expiresAt = addCalendarMonthsUTC(now, 1).toISOString();
        let nextResetAt = expiresAt;
        let handledInDb = false;

        if (ds && dbReady) {
            try {
                let hasUnlimited = false;
                const subRows = await ds.query('SELECT plan_id, status, boost_slots FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (subRows && subRows[0]) {
                    remainingBoostSlots = Number(subRows[0].boost_slots) || 0;
                }
                if (remainingBoostSlots <= 0) {
                    if (await isOfficialPlatformAdmin(currentUserId)) {
                        hasUnlimited = true;
                        remainingBoostSlots = 99;
                    } else {
                        return reply.status(403).send({
                            success: false,
                            error: 'NO_BOOST_SLOTS',
                            message: 'Anda tidak memiliki slot Colony Boost. Beli Slot Boost atau berlangganan Nectar/Royal terlebih dahulu!'
                        });
                    }
                }

                await syncExpiredColonyBoosts({
                    hubId: id,
                    now,
                    io: app.io,
                    onTierChanged: (cid) => syncMediaPauseStates({ colonyId: cid }),
                }).catch(() => {});

                const rows = await ds.query('SELECT boosts_count FROM anticeil_community_hubs WHERE id = $1', [id]);
                if (rows && rows[0]) {
                    const grantResult = await recordBoostGrant({
                        hubId: id,
                        userId: currentUserId,
                        count: 1,
                        startedAt: now,
                        expiresAt,
                        source: hasUnlimited ? 'manual' : 'subscription',
                    });
                    count = grantResult.boostsCount;
                    tier = grantResult.boostTier;
                    expiresAt = grantResult.grantedRecord.expiresAt;
                    nextResetAt = grantResult.nextResetAt;
                    handledInDb = true;

                    if (!hasUnlimited) {
                        await ds.query('UPDATE anticeil_user_subscriptions SET boost_slots = GREATEST(0, boost_slots - 1), updated_at = NOW() WHERE user_id = $1', [currentUserId]);
                        remainingBoostSlots = Math.max(0, remainingBoostSlots - 1);
                    }
                }
            } catch (e) {}
        }

        if (!handledInDb) {
            const subKey = `user_subscription_${currentUserId}`;
            const kvSub = await kvGet(subKey, null);
            const kvSlots = Number(kvSub?.boostSlots || 0);
            const isAdmin = await isOfficialPlatformAdmin(currentUserId);
            if (kvSlots <= 0 && !isAdmin) {
                return reply.status(403).send({
                    success: false,
                    error: 'NO_BOOST_SLOTS',
                    message: 'Anda tidak memiliki slot Colony Boost. Beli Slot Boost atau berlangganan Nectar/Royal terlebih dahulu!',
                });
            }
            if (kvSlots > 0 && kvSub) {
                remainingBoostSlots = kvSlots - 1;
                await kvSet(subKey, { ...kvSub, boostSlots: remainingBoostSlots });
            } else if (isAdmin) {
                remainingBoostSlots = 99;
            }
            if (!Array.isArray(memoryBoosters[id])) memoryBoosters[id] = [];
            memoryBoosters[id].push({
                id: `bst_${id}_${currentUserId}_${Date.now()}`,
                hubId: id,
                userId: currentUserId,
                boostCount: 1,
                startedAt: now.toISOString(),
                expiresAt,
                status: 'active',
                source: isAdmin ? 'manual' : 'subscription',
            });
            const evaluated = syncMemoryHubBoosts(id, now);
            if (evaluated) {
                count = evaluated.activeBoostsCount;
                tier = evaluated.activeBoostTier;
                nextResetAt = evaluated.nextResetAt;
            }
        } else {
            const idx = memoryHubs.findIndex(h => h.id === id);
            if (idx >= 0) {
                memoryHubs[idx].boostsCount = count;
                memoryHubs[idx].boostTier = tier;
            }
        }

        await auditAction(req, ds, id, 'SERVER_BOOST', `Tingkat ${tier}`, { _targetId: id, boostsCount: count, boostTier: tier, expiresAt });
        void syncMediaPauseStates({ colonyId: id });
        if (app.io) app.io.emit('COMMUNITY_SERVER_BOOSTED', { id, boostsCount: count, boostTier: tier, userId: currentUserId, nextResetAt });
        const boostActor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId, fallbackName: await resolveMemberDisplayName(ds, currentUserId) });
        await dispatchColonySystemMessage(ds, {
            hubId: id,
            kind: 'boost',
            actorId: currentUserId,
            actorName: boostActor.actorName,
            actorAvatar: boostActor.actorAvatar || null,
            boostsCount: count,
            boostTier: tier,
        }).catch(() => {});
        return { success: true, boostsCount: count, boostTier: tier, remainingBoostSlots, expiresAt, nextResetAt };
    };

    const getHubBoostStatusHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const targetId = req.params?.id || req.params?.hubId || req.params?.colonyId;
        if (!targetId) return reply.status(400).send({ message: 'Hub ID wajib diisi' });

        if (ds && dbReady) {
            try {
                const status = await getColonyBoostStatus(targetId, { io: app.io });
                return reply.send(status);
            } catch (e) {}
        }

        const evaluated = syncMemoryHubBoosts(targetId);
        return reply.send({
            hubId: targetId,
            boostsCount: evaluated?.activeBoostsCount || 0,
            boostTier: evaluated?.activeBoostTier || 0,
            nextResetAt: evaluated?.nextResetAt || null,
            activeBoosts: evaluated?.activeRecords || [],
            schedule: evaluated?.schedule || [],
        });
    };

    const updateMemberRoleHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, userId } = req.params;
        const { role } = req.body || {};
        if (!role) return reply.status(400).send({ message: 'Role is required' });
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        if (ds && dbReady) {
            try {
                const id = `mem_${hubId}_${userId}`;
                await ds.query(
                    'INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (hub_id, user_id) DO UPDATE SET role = $4',
                    [id, hubId, userId, role]
                );
            } catch (e) {}
        }
        if (!memoryHubMembers[hubId]) memoryHubMembers[hubId] = {};
        memoryHubMembers[hubId][userId] = role;
        await persistCoreStoreKv('members', memoryHubMembers);
        await auditAction(req, ds, hubId, 'MEMBER_ROLE_CHANGE', await resolveMemberDisplayName(ds, userId), { _targetId: userId, newRole: role });
        if (app.io) app.io.emit('COMMUNITY_MEMBER_ROLE_UPDATED', { hubId, userId, role });
        return { success: true, userId, role };
    };

    const kickMemberHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, userId } = req.params;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'kick_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [hubId, userId]);
            } catch (e) {}
        }
        if (memoryHubMembers[hubId]) {
            delete memoryHubMembers[hubId][userId];
            await persistCoreStoreKv('members', memoryHubMembers);
        }
        await auditAction(req, ds, hubId, 'MEMBER_KICK', await resolveMemberDisplayName(ds, userId), { _targetId: userId });
        if (app.io) app.io.emit('COMMUNITY_MEMBER_KICKED', { hubId, userId });
        return { success: true, userId };
    };

    const getRolesHandler = async (req) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 ORDER BY position ASC, created_at ASC', [hubId]);
                if (rows && rows.length > 0) {
                    return rows.map(r => {
                        let parsedPerms = ['SEND_MESSAGES'];
                        try {
                            parsedPerms = typeof r.permissions === 'string' ? JSON.parse(r.permissions) : (r.permissions || ['SEND_MESSAGES']);
                        } catch (e) {}
                        let parsedReqs = {};
                        try {
                            parsedReqs = typeof r.requirements === 'string' ? JSON.parse(r.requirements) : (r.requirements || {});
                        } catch (e) {}
                        return {
                            id: r.id,
                            hubId: r.hub_id,
                            name: r.name,
                            color: r.color || '#6366f1',
                            permissions: parsedPerms,
                            position: r.position || 0,
                            hoist: Boolean(r.hoist),
                            mentionable: r.mentionable !== false,
                            icon: r.icon || undefined,
                            style: r.style || 'solid',
                            requirements: parsedReqs,
                        };
                    });
                }
            } catch (e) {}
        }
        if (memoryRoles[hubId] && memoryRoles[hubId].length > 0) return memoryRoles[hubId];
        return [
            { id: 'role-owner', hubId, name: 'Owner', color: '#ef4444', permissions: ['ADMINISTRATOR', 'MANAGE_CHANNELS', 'KICK_MEMBERS', 'BAN_MEMBERS'] },
            { id: 'role-admin', hubId, name: 'Admin', color: '#8b5cf6', permissions: ['MANAGE_CHANNELS', 'KICK_MEMBERS', 'MANAGE_WEBHOOKS'] },
            { id: 'role-mod', hubId, name: 'Moderator', color: '#3b82f6', permissions: ['KICK_MEMBERS', 'MANAGE_MESSAGES'] },
            { id: 'role-member', hubId, name: 'Member', color: '#64748b', permissions: ['SEND_MESSAGES', 'ATTACH_FILES', 'ADD_REACTIONS'] }
        ];
    };

    const createRoleHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        const { name, color = '#6366f1', permissions = ['SEND_MESSAGES'], hoist = false, mentionable = true, icon = null, style = 'solid', requirements = {} } = req.body || {};
        if (!name) return reply.status(400).send({ message: 'Nama peran wajib diisi' });

        let existingRoleCount = (memoryRoles[hubId] || []).length;
        if (ds && dbReady) {
            try {
                const cntRows = await ds.query(
                    'SELECT COUNT(*)::int AS cnt FROM anticeil_community_roles WHERE hub_id = $1',
                    [hubId]
                );
                if (cntRows && cntRows[0]) existingRoleCount = Math.max(existingRoleCount, Number(cntRows[0].cnt || 0));
            } catch (e) {}
        }
        if (existingRoleCount >= MAX_COLONY_ROLES) {
            return reply.status(400).send({
                error: 'COLONY_ROLE_LIMIT_REACHED',
                message: `Maksimal ${MAX_COLONY_ROLES} role per Colony telah tercapai.`,
            });
        }

        const id = `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const newRole = { id, hubId, name, color, permissions, position: existingRoleCount, hoist: Boolean(hoist), mentionable: mentionable !== false, icon: icon || undefined, style: style || 'solid', requirements: requirements || {} };
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position, hoist, mentionable, icon, style, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
                    [id, hubId, name, color, JSON.stringify(permissions), newRole.position, newRole.hoist, newRole.mentionable, icon || null, newRole.style, JSON.stringify(newRole.requirements)]
                );
            } catch (e) {}
        }
        if (!memoryRoles[hubId]) memoryRoles[hubId] = [];
        memoryRoles[hubId].push(newRole);
        await persistCoreStoreKv('roles', memoryRoles);
        await auditAction(req, ds, hubId, 'ROLE_CREATED', name, { _targetId: id, color });
        if (app.io) app.io.emit('COMMUNITY_ROLE_CREATED', { hubId, role: newRole });
        return reply.status(201).send(newRole);
    };

    const updateRoleHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, roleId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        const { name, color, permissions, position, hoist, mentionable, icon, style, requirements } = req.body || {};

        let updatedRole = null;
        if (ds && dbReady) {
            try {
                const permsJson = permissions !== undefined ? (typeof permissions === 'string' ? permissions : JSON.stringify(permissions)) : null;
                const reqsJson = requirements !== undefined ? (typeof requirements === 'string' ? requirements : JSON.stringify(requirements)) : null;
                const iconProvided = icon !== undefined;
                await ds.query(`
                    UPDATE anticeil_community_roles
                    SET name = COALESCE($1, name),
                        color = COALESCE($2, color),
                        permissions = CASE WHEN $3 IS NOT NULL THEN $3 ELSE permissions END,
                        position = COALESCE($4, position),
                        hoist = COALESCE($7, hoist),
                        mentionable = COALESCE($8, mentionable),
                        icon = CASE WHEN $9::boolean THEN NULLIF($10::text, '') ELSE icon END,
                        style = COALESCE($11, style),
                        requirements = CASE WHEN $12 IS NOT NULL THEN $12 ELSE requirements END
                    WHERE hub_id = $5 AND id = $6
                `, [
                    name || null,
                    color || null,
                    permsJson,
                    position !== undefined && position !== null ? position : null,
                    hubId,
                    roleId,
                    typeof hoist === 'boolean' ? hoist : null,
                    typeof mentionable === 'boolean' ? mentionable : null,
                    iconProvided,
                    icon ?? '',
                    style || null,
                    reqsJson,
                ]);

                let rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
                if (!rows || rows.length === 0) {
                    await ds.query(`
                        INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position, hoist, mentionable, icon, style, requirements)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                        ON CONFLICT (id) DO UPDATE
                        SET name = COALESCE(EXCLUDED.name, anticeil_community_roles.name),
                            color = COALESCE(EXCLUDED.color, anticeil_community_roles.color),
                            permissions = COALESCE(EXCLUDED.permissions, anticeil_community_roles.permissions),
                            position = COALESCE(EXCLUDED.position, anticeil_community_roles.position),
                            hoist = COALESCE(EXCLUDED.hoist, anticeil_community_roles.hoist),
                            mentionable = COALESCE(EXCLUDED.mentionable, anticeil_community_roles.mentionable),
                            icon = COALESCE(EXCLUDED.icon, anticeil_community_roles.icon),
                            style = COALESCE(EXCLUDED.style, anticeil_community_roles.style),
                            requirements = COALESCE(EXCLUDED.requirements, anticeil_community_roles.requirements)
                    `, [
                        roleId,
                        hubId,
                        name || (roleId === 'everyone' ? '@everyone' : 'Role'),
                        color || '#6366f1',
                        permsJson || JSON.stringify(['SEND_MESSAGES']),
                        position !== undefined && position !== null ? position : 0,
                        Boolean(hoist),
                        mentionable !== false,
                        icon || null,
                        style || 'solid',
                        reqsJson || '{}',
                    ]);
                    rows = await ds.query('SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
                }
                if (rows && rows.length > 0) {
                    const r = rows[0];
                    let parsedPerms = ['SEND_MESSAGES'];
                    let parsedReqs = {};
                    try { parsedPerms = typeof r.permissions === 'string' ? JSON.parse(r.permissions) : (r.permissions || ['SEND_MESSAGES']); } catch (e) {}
                    try { parsedReqs = typeof r.requirements === 'string' ? JSON.parse(r.requirements) : (r.requirements || {}); } catch (e) {}
                    updatedRole = {
                        id: r.id,
                        hubId: r.hub_id,
                        name: r.name,
                        color: r.color || '#6366f1',
                        permissions: parsedPerms,
                        position: r.position || 0,
                        hoist: Boolean(r.hoist),
                        mentionable: r.mentionable !== false,
                        icon: r.icon || undefined,
                        style: r.style || 'solid',
                        requirements: parsedReqs,
                    };
                }
            } catch (e) {}
        }
        if (!updatedRole) {
            if (!memoryRoles[hubId]) memoryRoles[hubId] = [];
            let r = memoryRoles[hubId].find(x => x.id === roleId);
            if (!r) {
                r = {
                    id: roleId,
                    hubId,
                    name: name || 'Role',
                    color: color || '#6366f1',
                    permissions: permissions || ['SEND_MESSAGES'],
                    position: position || 0,
                    hoist: Boolean(hoist),
                    mentionable: mentionable !== false,
                    icon: icon || undefined,
                    style: style || 'solid',
                    requirements: requirements || {},
                };
                memoryRoles[hubId].push(r);
            } else {
                if (name) r.name = name;
                if (color) r.color = color;
                if (permissions) r.permissions = permissions;
                if (position !== undefined) r.position = position;
                if (hoist !== undefined) r.hoist = Boolean(hoist);
                if (mentionable !== undefined) r.mentionable = Boolean(mentionable);
                if (icon !== undefined) r.icon = icon || undefined;
                if (style !== undefined) r.style = style || 'solid';
                if (requirements !== undefined) r.requirements = requirements || {};
            }
            updatedRole = r;
        }
        await persistCoreStoreKv('roles', memoryRoles);
        await auditAction(req, ds, hubId, 'ROLE_UPDATED', updatedRole?.name || name || roleId, { _targetId: roleId, color, permissions });
        if (app.io) app.io.emit('COMMUNITY_ROLE_UPDATED', { hubId, role: updatedRole });
        return reply.send(updatedRole);
    };

    const deleteRoleHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, roleId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony', { require2faCheck: true });
        if (!perm) return;
        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2', [hubId, roleId]);
            } catch (e) {}
        }
        if (memoryRoles[hubId]) {
            memoryRoles[hubId] = memoryRoles[hubId].filter(r => r.id !== roleId);
            await persistCoreStoreKv('roles', memoryRoles);
        }
        await auditAction(req, ds, hubId, 'ROLE_DELETED', roleId, { _targetId: roleId });
        if (app.io) app.io.emit('COMMUNITY_ROLE_DELETED', { hubId, roleId });
        return { success: true, id: roleId };
    };

    const resolveInviteHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const rawCode = String(req.params?.code || '').trim();
        if (!rawCode) {
            return reply.status(400).send({ valid: false, errorCode: 'INVALID_CODE', message: 'Kode undangan wajib diisi.' });
        }

        try {
            const target = await resolveInviteTarget(ds, rawCode);
            if (!target || !target.hub) {
                return reply.status(404).send({
                    valid: false,
                    errorCode: 'INVITE_NOT_FOUND',
                    message: 'Kode undangan tidak ditemukan, kedaluwarsa, atau sudah dicabut.',
                });
            }

            const { hub: h, invite, kind } = target;
            const pauseState = await getColonyInvitePauseState(ds, h.id, h);
            let membersCount = 1;
            let alreadyMember = false;
            let isBanned = false;
            const reqUserId = getReqUserId(req);
            const modCtx = buildModerationCtx(ds);

            if (ds && dbReady) {
                const countRows = await ds.query(
                    'SELECT COUNT(DISTINCT user_id)::int as cnt FROM anticeil_community_members WHERE hub_id = $1',
                    [h.id]
                );
                membersCount = Math.max(Number(countRows?.[0]?.cnt || 0), 1);

                if (reqUserId && reqUserId !== 'default-user') {
                    const [memRows, banCheck] = await Promise.all([
                        ds.query('SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1', [h.id, reqUserId]),
                        isUserBannedFromHub(modCtx, h.id, reqUserId),
                    ]);
                    alreadyMember = Boolean((h.owner_id && h.owner_id === reqUserId) || (memRows && memRows.length > 0));
                    isBanned = banCheck.banned;
                }
            } else {
                const memMap = memoryHubMembers[h.id] || {};
                membersCount = Math.max(Object.keys(memMap).length, 1);
                if (reqUserId && reqUserId !== 'default-user') {
                    alreadyMember = Boolean((h.ownerId && h.ownerId === reqUserId) || memMap[reqUserId]);
                    const banCheck = await isUserBannedFromHub(modCtx, h.id, reqUserId);
                    isBanned = banCheck.banned;
                }
            }

            const expIso = invite?.expires_at || invite?.expiresAt || null;
            const isExpired = Boolean(expIso && new Date(expIso).getTime() <= Date.now());
            const maxUsesVal = Number(invite?.max_uses ?? invite?.maxUses ?? 0);
            const usesVal = Number(invite?.uses ?? 0);
            const isMaxed = Boolean(invite && maxUsesVal > 0 && usesVal >= maxUsesVal);

            let errorCode = null;
            let message = null;
            if (isBanned) {
                errorCode = 'USER_BANNED';
                message = 'Anda diblokir dari colony ini.';
            } else if (!alreadyMember && pauseState.paused) {
                errorCode = 'INVITES_PAUSED';
                message = pauseState.reason;
            } else if (isExpired) {
                errorCode = 'INVITE_EXPIRED';
                message = 'Tautan undangan ini sudah kedaluwarsa.';
            } else if (isMaxed) {
                errorCode = 'INVITE_MAX_USES';
                message = 'Batas pemakaian tautan undangan ini sudah habis.';
            }

            return reply.send({
                valid: !errorCode,
                code: invite?.code || (kind === 'vanity' ? h.custom_invite_vanity : h.invite_code) || rawCode,
                kind,
                colony: formatHubSummary(h, membersCount, alreadyMember ? 'member' : 'guest'),
                inviterName: invite?.inviter_name || invite?.inviterName || `${h.name} (Colony Link)`,
                uses: usesVal,
                maxUses: maxUsesVal,
                expiresAt: expIso,
                isPaused: pauseState.paused,
                alreadyMember,
                isBanned,
                errorCode,
                message,
            });
        } catch (e) {
            console.error('[resolveInviteHandler] Error:', e);
            return reply.status(500).send({ valid: false, errorCode: 'INTERNAL_ERROR', message: 'Gagal memvalidasi kode undangan.' });
        }
    };

    const getInvitesHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        if (!hubId || hubId === 'anticeil') {
            return [];
        }
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_community_invites WHERE hub_id = $1 ORDER BY created_at DESC',
                    [hubId]
                );
                return (rows || []).map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    colonyId: r.hub_id,
                    code: r.code,
                    inviterId: r.inviter_id || null,
                    inviterName: r.inviter_name || 'Anggota',
                    channelId: r.channel_id || null,
                    uses: Number(r.uses || 0),
                    maxUses: Number(r.max_uses || 0),
                    expiresAt: r.expires_at || null,
                    createdAt: r.created_at,
                }));
            } catch (e) {
                console.error('[getInvitesHandler] Error:', e);
                return reply.status(500).send({ error: 'Gagal memuat daftar undangan' });
            }
        }
        return Array.isArray(memoryInvites[hubId]) ? memoryInvites[hubId] : [];
    };

    const createInviteHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan untuk membuat tautan undangan.' });
        }
        if (!hubId || hubId === 'anticeil') {
            return reply.status(400).send({ error: 'INVALID_COLONY', message: 'Tidak dapat membuat kode undangan untuk ruang pesan langsung.' });
        }

        const { maxUses = 0, expiresAt = null, channelId = null } = req.body || {};

        if (ds && dbReady) {
            try {
                const hubRows = await ds.query('SELECT id, owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                if (!hubRows || !hubRows[0]) {
                    return reply.status(404).send({ error: 'COLONY_NOT_FOUND', message: 'Colony tidak ditemukan.' });
                }
                const isOwner = hubRows[0].owner_id === userId;
                if (!isOwner) {
                    const memRows = await ds.query(
                        'SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
                        [hubId, userId]
                    );
                    if (!memRows || memRows.length === 0) {
                        return reply.status(403).send({ error: 'FORBIDDEN', message: 'Hanya anggota colony yang dapat membuat tautan undangan.' });
                    }
                }
            } catch (e) {
                return reply.status(500).send({ error: 'Gagal memverifikasi keanggotaan colony.' });
            }
        }

        const code = await generateUniqueInviteCode(ds);
        const id = `inv_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
        const actorProfile = await getDbUserProfile(ds, userId).catch(() => null);
        const inviterName = actorProfile?.name || req.principal?.name || 'Anggota';
        const newInvite = {
            id,
            hubId,
            colonyId: hubId,
            code,
            inviterId: userId,
            inviterName,
            channelId: channelId || null,
            uses: 0,
            maxUses: Math.max(0, Number(maxUses) || 0),
            expiresAt: expiresAt || null,
            createdAt: new Date().toISOString(),
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    `INSERT INTO anticeil_community_invites
                        (id, hub_id, code, inviter_id, inviter_name, channel_id, max_uses, uses, expires_at, created_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                    [id, hubId, code, userId, inviterName, newInvite.channelId, newInvite.maxUses, 0, newInvite.expiresAt, newInvite.createdAt]
                );
            } catch (e) {
                console.error('[createInviteHandler] Error inserting invite:', e);
                return reply.status(500).send({ error: 'INVITE_CREATE_FAILED', message: 'Gagal menyimpan tautan undangan ke database.' });
            }
        }
        if (!memoryInvites[hubId]) memoryInvites[hubId] = [];
        memoryInvites[hubId].unshift(newInvite);
        await persistCoreStoreKv('invites', memoryInvites);
        await auditAction(req, ds, hubId, 'INVITE_CREATE', code, { _targetId: id, maxUses: newInvite.maxUses, expiresAt: newInvite.expiresAt });
        if (app.io) app.io.emit('COMMUNITY_INVITE_CREATED', newInvite);
        return reply.status(201).send(newInvite);
    };

    const deleteInviteHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, inviteId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const userId = perm.callerId;

        let deletedCode = inviteId;
        if (ds && dbReady) {
            try {
                const deleted = await ds.query(
                    'DELETE FROM anticeil_community_invites WHERE hub_id = $1 AND (id = $2 OR LOWER(code) = LOWER($2)) RETURNING id, code',
                    [hubId, inviteId]
                );
                if (!deleted || deleted.length === 0) {
                    return reply.status(404).send({ error: 'INVITE_NOT_FOUND', message: 'Tautan undangan tidak ditemukan.' });
                }
                deletedCode = deleted[0].code || inviteId;
            } catch (e) {
                console.error('[deleteInviteHandler] Error deleting invite:', e);
                return reply.status(500).send({ error: 'INVITE_DELETE_FAILED', message: 'Gagal mencabut undangan.' });
            }
        }
        if (memoryInvites[hubId]) {
            memoryInvites[hubId] = memoryInvites[hubId].filter(
                i => i.id !== inviteId && String(i.code || '').toLowerCase() !== String(inviteId).toLowerCase()
            );
            await persistCoreStoreKv('invites', memoryInvites);
        }
        await auditAction(req, ds, hubId, 'INVITE_REVOKE', deletedCode, { _targetId: inviteId });
        if (app.io) app.io.emit('COMMUNITY_INVITE_DELETED', { hubId, inviteId });
        return { success: true, id: inviteId, code: deletedCode };
    };

    const regeneratePrimaryInviteHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan.' });
        }
        if (!hubId || hubId === 'anticeil') {
            return reply.status(400).send({ error: 'INVALID_COLONY', message: 'Colony utama tidak mendukung reset kode undangan.' });
        }

        if (ds && dbReady) {
            const hubRows = await ds.query('SELECT id, owner_id FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
            if (!hubRows || !hubRows[0]) {
                return reply.status(404).send({ error: 'COLONY_NOT_FOUND', message: 'Colony tidak ditemukan.' });
            }
            const isOwner = hubRows[0].owner_id === userId;
            if (!isOwner && hubRows[0].owner_id) {
                const memRows = await ds.query(
                    'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
                    [hubId, userId]
                );
                const role = memRows?.[0]?.role;
                if (role !== 'owner' && role !== 'admin') {
                    return reply.status(403).send({ error: 'FORBIDDEN', message: 'Hanya Pemilik atau Admin colony yang dapat mengatur ulang kode undangan utama.' });
                }
            }
        }

        const newCode = await generateUniqueInviteCode(ds);
        if (ds && dbReady) {
            await ds.query('UPDATE anticeil_community_hubs SET invite_code = $1, updated_at = NOW() WHERE id = $2', [newCode, hubId]);
        }
        const idx = memoryHubs.findIndex(h => h.id === hubId);
        if (idx >= 0) memoryHubs[idx].inviteCode = newCode;

        await auditAction(req, ds, hubId, 'INVITE_PRIMARY_REGENERATED', newCode, { _targetId: hubId });
        if (app.io) app.io.emit('COMMUNITY_HUB_UPDATED', { id: hubId, inviteCode: newCode });
        return { success: true, inviteCode: newCode };
    };

    const getBansHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_bans WHERE hub_id = $1 ORDER BY created_at DESC', [hubId]);
                if (rows) {
                    return rows.map(r => ({
                        id: r.id,
                        hubId: r.hub_id,
                        userId: r.user_id,
                        userName: r.user_name || 'Pengguna',
                        userEmail: r.user_email || '',
                        reason: r.reason || '',
                        bannedByName: r.banned_by_name || 'Admin',
                        createdAt: r.created_at
                    }));
                }
            } catch (e) {}
        }
        return memoryBans[hubId] || [];
    };

    const createBanHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const { userId, userName, userEmail, reason = 'Melanggar aturan komunitas', deleteMessageDays = 0 } = req.body || {};
        if (!userId) return reply.status(400).send({ message: 'User ID is required' });
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }

        const banActor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId });
        const targetDisplay = userName || await resolveMemberDisplayName(ds, userId);
        const id = `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const cleanDeleteDays = Math.max(0, Math.min(7, Number(deleteMessageDays || 0)));
        const newBan = {
            id,
            hubId,
            userId,
            userName: targetDisplay,
            userEmail: userEmail || '',
            reason,
            bannedByName: banActor.actorName,
            deleteMessageDays: cleanDeleteDays,
            createdAt: new Date().toISOString()
        };

        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_community_bans (id, hub_id, user_id, user_name, user_email, reason, banned_by_name, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (hub_id, user_id) DO UPDATE SET reason = $6',
                    [id, hubId, userId, newBan.userName, newBan.userEmail, reason, newBan.bannedByName, newBan.createdAt]
                );
                await ds.query('DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2', [hubId, userId]);
            } catch (e) {}
        }
        if (!memoryBans[hubId]) memoryBans[hubId] = [];
        memoryBans[hubId] = [newBan, ...memoryBans[hubId].filter(b => b.userId !== userId)];
        if (memoryHubMembers[hubId]) {
            delete memoryHubMembers[hubId][userId];
            await persistCoreStoreKv('members', memoryHubMembers);
        }
        await persistCoreStoreKv('bans', memoryBans);

        const deletedMessagesCount = cleanDeleteDays > 0
            ? await deleteUserMessagesInHub(modCtx, { hubId, userId, deleteMessageDays: cleanDeleteDays })
            : 0;

        await auditAction(req, ds, hubId, 'MEMBER_BAN', newBan.userName, {
            _targetId: userId,
            reason,
            deleteMessageDays: cleanDeleteDays,
            deletedMessagesCount,
        });
        if (app.io) app.io.emit('COMMUNITY_USER_BANNED', { hubId, userId });
        return reply.status(201).send({ ...newBan, deletedMessagesCount });
    };

    const deleteBanHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, userId } = req.params;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'ban_members', { require2faCheck: true });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_community_bans WHERE hub_id = $1 AND (user_id = $2 OR id = $2)', [hubId, userId]);
            } catch (e) {}
        }
        if (memoryBans[hubId]) {
            memoryBans[hubId] = memoryBans[hubId].filter(b => b.userId !== userId && b.id !== userId);
            await persistCoreStoreKv('bans', memoryBans);
        }
        await auditAction(req, ds, hubId, 'MEMBER_UNBAN', await resolveMemberDisplayName(ds, userId), { _targetId: userId });
        if (app.io) app.io.emit('COMMUNITY_USER_UNBANNED', { hubId, userId });
        return { success: true, userId };
    };

    const getTimeoutsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'timeout_members');
        if (!perm) return;
        return listActiveHubTimeouts(buildModerationCtx(ds), hubId);
    };

    const timeoutMemberHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, userId } = req.params;
        const { durationSeconds = 300, reason = '' } = req.body || {};
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'timeout_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const actor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId });
        const targetName = await resolveMemberDisplayName(ds, userId);
        const timeout = await setMemberTimeoutInHub(modCtx, {
            hubId,
            userId,
            durationSeconds: durationSeconds === null ? 0 : Number(durationSeconds),
            reason: String(reason || ''),
            moderatorId: perm.callerId,
            moderatorName: actor.actorName,
            targetName,
        });
        return { success: true, hubId, userId, timeout };
    };

    const removeTimeoutHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId, userId } = req.params;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'timeout_members', {
            targetUserId: userId,
            require2faCheck: true,
        });
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const actor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId });
        const targetName = await resolveMemberDisplayName(ds, userId);
        await setMemberTimeoutInHub(modCtx, {
            hubId,
            userId,
            durationSeconds: 0,
            moderatorId: perm.callerId,
            moderatorName: actor.actorName,
            targetName,
        });
        return { success: true, hubId, userId, timeout: null };
    };

    const getAuditLogHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'view_audit_log');
        if (!perm.ok) {
            return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
        const { userId, action, q, limit = 50, offset = 0, paginated } = req.query || {};
        const { items, total } = await queryColonyAuditLogs({
            ds,
            dbReady,
            memoryAuditLog,
            memoryHubs,
            hubId,
            userId: userId ? String(userId) : undefined,
            action: action ? String(action) : undefined,
            q: q ? String(q) : undefined,
            limit: Number(limit) || 50,
            offset: Number(offset) || 0,
        });
        if (reply && typeof reply.header === 'function') {
            reply.header('X-Total-Count', String(total));
        }
        if (String(paginated) === 'true') {
            return { items, total, hasMore: Number(offset || 0) + items.length < total };
        }
        return items;
    };

    const getStatsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        if (hubId && hubId !== 'anticeil') {
            const perm = await requireHubPerm(req, reply, hubId, 'view_audit_log');
            if (!perm) return;
        }
        let totalMessages = 0;
        let totalChannels = 0;
        let totalMembers = 0;
        let totalBots = 0;
        let botMessages = 0;
        const channelActivity = [];

        if (ds && dbReady) {
            try {
                const chRows = await ds.query('SELECT id, name FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)', [hubId]);
                totalChannels = chRows ? chRows.length : 0;
                const mRows = await ds.query('SELECT COUNT(DISTINCT user_id)::int AS cnt FROM anticeil_community_members WHERE hub_id = $1', [hubId]);
                totalMembers = Number(mRows?.[0]?.cnt || 0);
                const appRows = await ds.query('SELECT COUNT(*)::int AS cnt FROM anticeil_colony_apps WHERE hub_id = $1 AND enabled = true', [hubId]).catch(() => [{ cnt: 0 }]);
                totalBots = Number(appRows?.[0]?.cnt || 0);
                if (chRows && chRows.length > 0) {
                    const chIds = chRows.map(c => c.id);
                    const msgCounts = await ds.query('SELECT channel_id, sender_role, count(*)::int as count FROM anticeil_community_messages WHERE channel_id = ANY($1) GROUP BY channel_id, sender_role', [chIds]);
                    const map = {};
                    for (const m of (msgCounts || [])) {
                        const cnt = Number(m.count || 0);
                        totalMessages += cnt;
                        if (m.sender_role === 'bot') botMessages += cnt;
                        map[m.channel_id] = (map[m.channel_id] || 0) + cnt;
                    }
                    for (const ch of chRows) {
                        channelActivity.push({
                            channelId: ch.id,
                            channelName: ch.name,
                            messageCount: map[ch.id] || 0
                        });
                    }
                }
                channelActivity.sort((a, b) => b.messageCount - a.messageCount);
                return {
                    totalMessages,
                    totalChannels,
                    totalMembers,
                    totalBots,
                    botMessages,
                    channelActivity
                };
            } catch (e) {}
        }

        const offline = buildRealOfflineStatsAndInsights({
            hubId,
            days: 14,
            memoryChannels,
            memoryMessages,
            memoryHubMembers,
            memoryHubs,
        });
        return {
            ...offline.stats,
            channelActivity: offline.insights.channelBreakdown.map(c => ({
                channelId: c.channelId,
                channelName: c.channelName,
                messageCount: c.messageCount,
            })),
        };
    };

    const getInsightsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const { hubId } = req.params;
        if (hubId && hubId !== 'anticeil') {
            const perm = await requireHubPerm(req, reply, hubId, 'view_audit_log');
            if (!perm) return;
        } else if (!requireAuth(req, reply)) {
            return;
        }
        const days = Math.min(Math.max(Number(req.query?.days) || 30, 7), 90);

        let totalMessages = 0;
        let totalChannels = 0;
        let totalMembers = 1;
        let communicators = 0;
        const channelBreakdown = [];
        const dailyActivityMap = {};
        const hourlyBuckets = new Array(24).fill(0);

        const now = new Date();
        for (let i = days - 1; i >= 0; i--) {
            const d = new Date(now.getTime() - i * 86400000);
            const dateStr = d.toISOString().split('T')[0];
            dailyActivityMap[dateStr] = {
                date: dateStr,
                messages: 0,
                activeMembers: 0,
                voiceMinutes: 0
            };
        }

        if (ds && dbReady) {
            try {
                const chRows = await ds.query('SELECT id, name, type, is_announcement FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)', [hubId]);
                totalChannels = chRows ? chRows.length : 0;

                const mRows = await ds.query('SELECT user_id, created_at FROM anticeil_community_members WHERE hub_id = $1', [hubId]);
                totalMembers = mRows ? mRows.length : 0;

                if (chRows && chRows.length > 0) {
                    const chIds = chRows.map(c => c.id);
                    const msgRows = await ds.query(
                        `SELECT channel_id, sender_id, created_at 
                         FROM anticeil_community_messages 
                         WHERE channel_id = ANY($1) 
                           AND created_at >= NOW() - ($2::text || ' days')::interval
                         ORDER BY created_at ASC`,
                        [chIds, String(days)]
                    );

                    const channelMap = {};
                    const communicatorsSet = new Set();
                    const dailyUsersMap = {};

                    for (const m of (msgRows || [])) {
                        totalMessages++;
                        channelMap[m.channel_id] = (channelMap[m.channel_id] || 0) + 1;
                        if (m.sender_id) communicatorsSet.add(m.sender_id);

                        const mDate = new Date(m.created_at);
                        const dayKey = mDate.toISOString().split('T')[0];
                        if (dailyActivityMap[dayKey]) {
                            dailyActivityMap[dayKey].messages += 1;
                            if (!dailyUsersMap[dayKey]) dailyUsersMap[dayKey] = new Set();
                            if (m.sender_id) dailyUsersMap[dayKey].add(m.sender_id);
                        }

                        const hour = mDate.getHours();
                        if (hour >= 0 && hour < 24) {
                            hourlyBuckets[hour] += 1;
                        }
                    }

                    communicators = communicatorsSet.size;
                    for (const dayKey of Object.keys(dailyUsersMap)) {
                        if (dailyActivityMap[dayKey]) {
                            dailyActivityMap[dayKey].activeMembers = dailyUsersMap[dayKey].size;
                        }
                    }

                    for (const ch of chRows) {
                        channelBreakdown.push({
                            channelId: ch.id,
                            channelName: ch.name,
                            channelType: ch.type || 'text',
                            messageCount: channelMap[ch.id] || 0
                        });
                    }
                }

                channelBreakdown.sort((a, b) => b.messageCount - a.messageCount);
                const dailyActivity = Object.values(dailyActivityMap);
                const maxHourVal = Math.max(...hourlyBuckets);
                const maxHourIdx = maxHourVal > 0 ? hourlyBuckets.indexOf(maxHourVal) : null;
                const peakSummary = maxHourIdx !== null
                    ? `${maxHourIdx.toString().padStart(2, '0')}:00 - ${((maxHourIdx + 3) % 24).toString().padStart(2, '0')}:00 WIB`
                    : 'Belum ada aktivitas';

                const totalChMsg = channelBreakdown.reduce((sum, c) => sum + c.messageCount, 0);
                channelBreakdown.forEach(c => {
                    c.percent = totalChMsg > 0 ? Math.round((c.messageCount / totalChMsg) * 100) : 0;
                });

                const annChannels = chRows.filter(c => c.is_announcement || c.type === 'announcement').map(c => c.id);
                const annMsgs = channelBreakdown.filter(c => annChannels.includes(c.channelId)).reduce((s, c) => s + c.messageCount, 0);
                const retentionPct = totalMembers > 0 ? Math.round((communicators / totalMembers) * 100) : 0;
                const midpoint = Math.floor(dailyActivity.length / 2);
                const prevMsgs = dailyActivity.slice(0, midpoint).reduce((s, d) => s + d.messages, 0);
                const currMsgs = dailyActivity.slice(midpoint).reduce((s, d) => s + d.messages, 0);
                const msgTrend = prevMsgs > 0 ? `${currMsgs >= prevMsgs ? '+' : ''}${Math.round(((currMsgs - prevMsgs) / prevMsgs) * 100)}%` : (currMsgs > 0 ? '+100%' : '0%');

                return {
                    hubId,
                    timeRangeDays: days,
                    overview: {
                        totalMembers,
                        communicators,
                        communicatorsTrend: msgTrend,
                        memberRetention: `${retentionPct}%`,
                        memberRetentionTrend: msgTrend,
                        welcomeCompletion: totalMembers > 0 ? `${Math.min(100, retentionPct)}%` : '0%',
                        welcomeCompletionTrend: '0%',
                        announcementViews: annMsgs,
                        announcementViewsTrend: '0%',
                        engagementScore: totalMembers > 0 ? Math.min(100, Math.round((communicators / totalMembers) * 100)) : 0
                    },
                    dailyActivity,
                    hourlyDistribution: hourlyBuckets.map((count, hour) => ({
                        hour,
                        hourLabel: `${hour}:00`,
                        count
                    })),
                    channelBreakdown: channelBreakdown.slice(0, 8),
                    peakHoursSummary: peakSummary
                };
            } catch (e) {
                console.warn('[getInsightsHandler error]', e?.message);
            }
        }

        return buildRealOfflineStatsAndInsights({
            hubId,
            days,
            memoryChannels,
            memoryMessages,
            memoryHubMembers,
            memoryHubs,
        }).insights;
    };

    const webhookDocHandler = async (req, reply) => {
        return reply.send({
            name: 'Anticeil Realtime Chat Bot Webhook API',
            status: 'online',
            description: 'Kirim pesan instan langsung ke saluran Anticeil Chat / Messages via webhook HTTP POST.',
            endpoints: [
                'POST /api/v1/community/webhook',
                'POST /api/v1/messages/webhook',
                'POST /api/v1/community/bot/message',
                'POST /api/v1/messages/bot/message'
            ],
            payloadExample: {
                content: 'Halo! Pesan ini dikirim secara otomatis dari workflow Anticeil. 🤖',
                channel: 'general',
                botName: 'Activepieces Flow Bot',
                botAvatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=FlowBot',
                attachments: []
            }
        });
    };

    function getReqUserId(req) {
        return verifiedGetReqUserId(req) || '';
    }

    const userEconomyLocks = new Map();
    async function withUserEconomyLock(userId, fn) {
        const key = String(userId || 'anon');
        const prev = userEconomyLocks.get(key) || Promise.resolve();
        const next = prev.then(fn, fn);
        userEconomyLocks.set(key, next.catch(() => undefined));
        try {
            return await next;
        } finally {
            if (userEconomyLocks.get(key) === next) {
                userEconomyLocks.delete(key);
            }
        }
    }

    function requireAuth(req, reply) {
        const uid = verifiedGetReqUserId(req);
        if (!uid || uid === 'default-user' || uid === 'me') {
            reply.status(401).send({ ok: false, error: 'UNAUTHORIZED', message: 'Autentikasi diperlukan.' });
            return null;
        }
        return uid;
    }

    async function requireOfficialAdmin(req, reply) {
        const uid = requireAuth(req, reply);
        if (!uid) return null;
        const ok = await isOfficialPlatformAdmin(uid);
        if (!ok) {
            reply.status(403).send({ ok: false, error: 'FORBIDDEN', message: 'Khusus administrator resmi Anticeil.' });
            return null;
        }
        return uid;
    }

    async function requireHubPerm(req, reply, hubId, requiredPerm = 'manage_colony', opts = undefined) {
        const uid = requireAuth(req, reply);
        if (!uid) return null;
        const ds = await getDb();
        const modCtx = buildModerationCtx(ds);
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, requiredPerm, opts);
        if (!perm.ok) {
            reply.status(perm.status).send({ error: perm.error, message: perm.message });
            return null;
        }
        return perm;
    }

    async function requireChannelMembership(req, reply, channelId, opts = undefined) {
        const uid = requireAuth(req, reply);
        if (!uid) return null;
        const ds = await getDb();
        const modCtx = buildModerationCtx(ds);
        const access = await verifyChannelAccess(modCtx, uid, channelId, opts);
        if (!access.ok) {
            reply.status(access.status || 403).send({ error: access.error, message: access.message });
            return null;
        }
        return { userId: uid, ...access };
    }

    // Database user profile lookup helper (fullstack real profile from DB)
    async function getDbUserProfile(ds, userId) {
        if (!ds || !userId) return null;
        try {
            const rows = await ds.query(`
                SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", p.avatar_url, p.widgets
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1 OR ui.id = $1 OR LOWER(ui.email) = LOWER($1)
                LIMIT 1
            `, [userId]);
            if (rows && rows[0]) {
                const u = rows[0];
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                let widgets = {};
                try {
                    widgets = typeof u.widgets === 'string' ? JSON.parse(u.widgets) : (u.widgets || {});
                } catch {}
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar: avatar,
                    displayNameStyle: widgets.displayNameStyle || 'default',
                    avatarDecoration: widgets.avatarDecoration || 'none',
                    nameplate: widgets.nameplate || 'none',
                };
            }
        } catch (e) {}
        return null;
    }

    async function findDbUser(ds, query) {
        if (!ds || !query) return null;
        const raw = String(query).trim();
        const clean = raw.replace(/^@/, '').toLowerCase();
        if (!clean) return null;
        try {
            const rows = await ds.query(`
                SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl", p.avatar_url
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1
                   OR ui.id = $1
                   OR LOWER(ui.email) = $2
                   OR LOWER(ui.email) LIKE $3
                   OR REGEXP_REPLACE(LOWER(SPLIT_PART(ui.email, '@', 1)), '[^a-z0-9_]', '', 'g') = $2
                   OR LOWER(ui."firstName") = $2
                   OR LOWER(ui."lastName") = $2
                   OR LOWER(TRIM(CONCAT(COALESCE(ui."firstName", ''), ' ', COALESCE(ui."lastName", '')))) = $2
                LIMIT 1
            `, [raw, clean, `${clean}@%`]);
            if (rows && rows[0]) {
                const u = rows[0];
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar
                };
            }
        } catch (e) {}
        return null;
    }

    const searchUsersHandler = async (req, reply) => {
        await ensureTables();
        const rawQuery = String(req.query?.q || req.query?.query || '').trim();
        const clean = rawQuery.replace(/^@/, '').toLowerCase();
        if (!clean) return reply.send([]);
        const ds = await getDb();
        if (!ds || !dbReady) return reply.send(await listOfflineUsers(clean, 50));
        try {
            const pattern = `%${clean}%`;
            const rows = await ds.query(`
                SELECT DISTINCT ON (COALESCE(NULLIF(LOWER(ui.email), ''), u.id))
                    u.id,
                    ui."firstName",
                    ui."lastName",
                    ui.email,
                    ui."imageUrl",
                    p.avatar_url
                FROM "user" u
                LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                LEFT JOIN "anticeil_user_profiles" p ON (p.user_id = u.id OR p.user_id = ui.id)
                WHERE u.id = $1
                   OR ui.id = $1
                   OR LOWER(ui.email) LIKE $2
                   OR REGEXP_REPLACE(LOWER(SPLIT_PART(ui.email, '@', 1)), '[^a-z0-9_]', '', 'g') LIKE $2
                   OR LOWER(ui."firstName") LIKE $2
                   OR LOWER(ui."lastName") LIKE $2
                   OR LOWER(TRIM(CONCAT(COALESCE(ui."firstName", ''), ' ', COALESCE(ui."lastName", '')))) LIKE $2
                ORDER BY COALESCE(NULLIF(LOWER(ui.email), ''), u.id), p.avatar_url NULLS LAST, u.id
                LIMIT 50
            `, [rawQuery, pattern]);
            const results = (rows || []).map((u) => {
                const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
                const username = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null;
                let avatar = u.avatar_url || u.imageUrl || null;
                if (avatar && (avatar.includes('logo.png') || avatar.includes('logo.svg') || avatar.includes('brand-assets'))) {
                    avatar = null;
                }
                return {
                    id: u.id,
                    name,
                    username,
                    email: u.email || '',
                    avatar,
                    status: 'online'
                };
            });
            return reply.send(results);
        } catch (e) {
            console.error('[searchUsersHandler] Error:', e);
            return reply.send([]);
        }
    };

    // ── FRIENDS HANDLERS ──
    const resolveEquivalentUserIds = async (ds, userId) => {
        const cleanId = String(userId || '').trim();
        if (!cleanId) return [];
        if (!ds || !dbReady || cleanId === 'default-user') return [cleanId];
        try {
            const rows = await ds.query(
                `SELECT u2.id, u1."identityId"
                 FROM "user" u1
                 JOIN "user" u2 ON u1."identityId" = u2."identityId"
                 WHERE u1.id = $1 OR u1."identityId" = $1`,
                [cleanId]
            );
            const ids = new Set([cleanId]);
            for (const r of rows || []) {
                if (r?.id) ids.add(String(r.id));
                if (r?.identityId) ids.add(String(r.identityId));
            }
            return Array.from(ids);
        } catch {
            return [cleanId];
        }
    };

    const mergeKvFriendsForIds = async (ids, existing = []) => {
        const map = new Map();
        const mySet = new Set(ids.map(String));
        const pushFriend = (item) => {
            const id = String(item?.id || '');
            if (!id || mySet.has(id) || map.has(id)) return;
            map.set(id, item);
        };
        for (const item of existing) pushFriend(item);
        for (const uid of ids) {
            const kvList = await kvGetFriends(uid);
            for (const f of kvList || []) pushFriend(f);
        }
        return Array.from(map.values());
    };

    const getFriendsHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        let myIds = [String(userId)];
        let dbFriends = null;
        if (ds && dbReady && userId && userId !== 'default-user') {
            try {
                myIds = await resolveEquivalentUserIds(ds, userId);
                const rows = await ds.query(`
                    SELECT DISTINCT ON (COALESCE(NULLIF(LOWER(ui.email), ''), CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END))
                        CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END as other_user_id,
                        COALESCE(
                            NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''),
                            ui.email,
                            CASE WHEN f.user_id = ANY($1) THEN NULLIF(f.friend_name, '') ELSE NULL END,
                            CASE WHEN f.user_id = ANY($1) THEN NULLIF(f.friend_username, '') ELSE NULL END,
                            CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END
                        ) as real_name,
                        ui.email as real_email,
                        COALESCE(ui."imageUrl", CASE WHEN f.user_id = ANY($1) THEN f.friend_avatar ELSE NULL END) as real_avatar,
                        f.status,
                        f.created_at
                    FROM anticeil_friends f
                    LEFT JOIN "user" u ON (CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END) = u.id
                    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                    WHERE (f.user_id = ANY($1) OR f.friend_id = ANY($1))
                      AND NOT ((CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END) = ANY($1))
                    ORDER BY COALESCE(NULLIF(LOWER(ui.email), ''), CASE WHEN f.user_id = ANY($1) THEN f.friend_id ELSE f.user_id END), f.created_at DESC
                `, [myIds]);

                dbFriends = (rows || []).map(r => ({
                    id: r.other_user_id,
                    name: r.real_name || 'Pengguna Anticeil',
                    username: r.real_email ? r.real_email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null,
                    avatar: r.real_avatar || null,
                    email: r.real_email || '',
                    status: resolvePublicPresenceStatus(r.other_user_id, userId),
                    createdAt: r.created_at
                }));
            } catch (e) {
                console.error('[getFriendsHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user') {
            return reply.send(await mergeKvFriendsForIds(myIds, dbFriends || []));
        }
        return reply.send([]);
    };

    const getFriendRequestsHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        const viewerFull = (userId && userId !== 'default-user')
            ? await loadUserFullSettings(buildPolicyCtx(ds), userId)
            : { permissions: DEFAULT_PERMISSIONS_SETTINGS, privacy: DEFAULT_PRIVACY_SETTINGS };
        const viewerPerms = viewerFull.permissions || DEFAULT_PERMISSIONS_SETTINGS;
        const allowPersonalizedNotes =
            viewerPerms.showPersonalizedFriendRequests !== false &&
            viewerFull.privacy?.useDataForPersonalization !== false;

        if (ds && dbReady && userId && userId !== 'default-user') {
            try {
                const myIds = await resolveEquivalentUserIds(ds, userId);
                const rows = await ds.query(`
                    SELECT 
                        fr.id,
                        fr.sender_id,
                        fr.receiver_id,
                        fr.note,
                        fr.status,
                        fr.created_at,
                        -- sender live info
                        COALESCE(NULLIF(TRIM(CONCAT(s_ui."firstName", ' ', s_ui."lastName")), ''), s_ui.email, fr.sender_name) as s_name,
                        s_ui.email as s_email,
                        COALESCE(s_ui."imageUrl", fr.sender_avatar) as s_avatar,
                        -- receiver live info
                        COALESCE(NULLIF(TRIM(CONCAT(r_ui."firstName", ' ', r_ui."lastName")), ''), r_ui.email, fr.receiver_name) as r_name,
                        r_ui.email as r_email,
                        r_ui."imageUrl" as r_avatar
                    FROM anticeil_friend_requests fr
                    LEFT JOIN "user" su ON fr.sender_id = su.id
                    LEFT JOIN "user_identity" s_ui ON su."identityId" = s_ui.id
                    LEFT JOIN "user" ru ON fr.receiver_id = ru.id
                    LEFT JOIN "user_identity" r_ui ON ru."identityId" = r_ui.id
                    WHERE fr.receiver_id = ANY($1) OR fr.sender_id = ANY($1)
                    ORDER BY fr.created_at DESC
                `, [myIds]);

                return reply.send((rows || []).map(r => {
                    const isIncoming = myIds.includes(r.receiver_id);
                    const targetName = isIncoming ? r.s_name : r.r_name;
                    const targetEmail = isIncoming ? r.s_email : r.r_email;
                    const targetAvatar = isIncoming ? r.s_avatar : r.r_avatar;
                    const targetUsername = targetEmail 
                        ? targetEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') 
                        : null;
                    const rawNote = r.note || null;

                    return {
                        id: r.id,
                        name: targetName || 'Pengguna Anticeil',
                        username: targetUsername,
                        avatar: targetAvatar || null,
                        direction: isIncoming ? 'incoming' : 'outgoing',
                        status: r.status,
                        createdAt: r.created_at,
                        senderId: r.sender_id,
                        receiverId: r.receiver_id,
                        note: isIncoming && !allowPersonalizedNotes ? null : rawNote,
                        personalizedNoteHidden: Boolean(isIncoming && rawNote && !allowPersonalizedNotes),
                    };
                }));
            } catch (e) {
                console.error('[getFriendRequestsHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user') {
            const kvReqs = await kvGetFriendRequests();
            const mine = kvReqs.filter(r => r.receiverId === userId || r.senderId === userId);
            return reply.send(mine.map(r => {
                const isIncoming = r.receiverId === userId;
                const rawNote = r.note || null;
                return {
                    id: r.id,
                    name: (isIncoming ? r.senderName : r.receiverName) || 'Pengguna Anticeil',
                    username: isIncoming ? r.senderUsername : (r.receiverUsername || null),
                    avatar: (isIncoming ? r.senderAvatar : r.receiverAvatar) || null,
                    direction: isIncoming ? 'incoming' : 'outgoing',
                    status: r.status || 'pending',
                    createdAt: r.createdAt,
                    senderId: r.senderId,
                    receiverId: r.receiverId,
                    note: isIncoming && !allowPersonalizedNotes ? null : rawNote,
                    personalizedNoteHidden: Boolean(isIncoming && rawNote && !allowPersonalizedNotes),
                };
            }));
        }
        return reply.send([]);
    };

    const sendFriendRequestHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { targetUsername, targetUserId } = req.body || {};
        if (!targetUsername && !targetUserId) {
            return reply.status(400).send({ message: 'Target username atau user ID wajib diisi' });
        }
        const ds = await getDb();
        const id = `freq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        let sender = null;
        let receiver = null;

        if (ds && dbReady) {
            sender = await getDbUserProfile(ds, userId);
            if (targetUserId) receiver = await getDbUserProfile(ds, targetUserId);
            if (!receiver && targetUsername) receiver = await findDbUser(ds, targetUsername);
        }

        const senderName = sender?.name || req.body?.senderName || req.principal?.name || 'Pengguna Anticeil';
        const senderUsername = sender?.username || req.body?.senderUsername || req.principal?.username || 'user';
        const senderAvatar = sender?.avatar || req.body?.senderAvatar || req.principal?.imageUrl || null;

        const resolvedReceiverId = receiver?.id || targetUserId || targetUsername;
        const resolvedReceiverName = receiver?.name || targetUsername || 'Teman';

        if (resolvedReceiverId === userId) {
            return reply.status(400).send({ message: 'Tidak bisa menambahkan diri sendiri sebagai teman' });
        }

        const rawNote = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 300) : '';
        const frPolicy = await evaluateFriendRequestPermission(buildPolicyCtx(ds), userId, resolvedReceiverId);
        if (!frPolicy.allowed) {
            return reply.status(frPolicy.status || 403).send({
                error: frPolicy.error || 'FRIEND_REQUEST_RESTRICTED',
                message: frPolicy.message || 'Pengguna ini tidak menerima permintaan pertemanan sesuai pengaturan privasi mereka.',
            });
        }

        if (ds && dbReady) {
            try {
                const senderIds = await resolveEquivalentUserIds(ds, userId);
                const receiverIds = await resolveEquivalentUserIds(ds, resolvedReceiverId);

                // Check if either user has blocked the other
                const blockedRows = await ds.query(
                    'SELECT 1 FROM anticeil_blocked_users WHERE (user_id = ANY($1) AND blocked_user_id = ANY($2)) OR (user_id = ANY($2) AND blocked_user_id = ANY($1))',
                    [senderIds, receiverIds]
                );
                if (blockedRows && blockedRows.length > 0) {
                    return reply.status(403).send({ message: 'Tidak dapat mengirim permintaan pertemanan karena salah satu pengguna memblokir' });
                }

                // Check if already friends
                const existingFriends = await ds.query(
                    'SELECT 1 FROM anticeil_friends WHERE (user_id = ANY($1) AND friend_id = ANY($2)) OR (user_id = ANY($2) AND friend_id = ANY($1))',
                    [senderIds, receiverIds]
                );
                if (existingFriends && existingFriends.length > 0) {
                    return reply.status(400).send({ message: 'Sudah berteman dengan pengguna ini' });
                }

                // Check if friend request already exists
                const existingReqs = await ds.query(
                    'SELECT id, sender_id, receiver_id FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))',
                    [senderIds, receiverIds]
                );
                if (existingReqs && existingReqs.length > 0) {
                    const reverseReq = existingReqs.find((r) => receiverIds.includes(r.sender_id) && senderIds.includes(r.receiver_id));
                    if (reverseReq) {
                        const fId1 = `friend_${Date.now()}_1`;
                        const fId2 = `friend_${Date.now()}_2`;
                        const otherName = resolvedReceiverName;
                        const otherUsername = receiver?.username || targetUsername || 'user';
                        const otherAvatar = receiver?.avatar || null;
                        const otherEmail = receiver?.email || null;
                        await ds.query(
                            'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                            [fId1, userId, resolvedReceiverId, otherName, otherUsername, otherAvatar, otherEmail, 'accepted']
                        );
                        await ds.query(
                            'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                            [fId2, resolvedReceiverId, userId, senderName, senderUsername, senderAvatar, sender?.email || null, 'accepted']
                        );
                        await ds.query(
                            'DELETE FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))',
                            [senderIds, receiverIds]
                        );
                        if (app.io) {
                            app.io.emit('COMMUNITY_FRIEND_REQUEST_ACCEPTED', {
                                userId,
                                friendId: resolvedReceiverId,
                                userIds: senderIds,
                                friendIds: receiverIds,
                            });
                        }
                        return reply.send({ success: true, autoAccepted: true, friendId: resolvedReceiverId, message: `Sekarang berteman dengan ${resolvedReceiverName}` });
                    }
                    return reply.status(400).send({ message: 'Permintaan pertemanan sudah dikirim sebelumnya' });
                }

                await ds.query(
                    'INSERT INTO anticeil_friend_requests (id, sender_id, sender_name, sender_username, sender_avatar, receiver_id, receiver_name, note, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
                    [id, userId, senderName, senderUsername, senderAvatar, resolvedReceiverId, resolvedReceiverName, rawNote || null, 'pending']
                );
                if (app.io) {
                    app.io.emit('COMMUNITY_FRIEND_REQUEST_SENT', {
                        senderId: userId,
                        receiverId: resolvedReceiverId,
                        senderIds,
                        receiverIds,
                    });
                }
                return reply.send({ success: true, id, message: `Permintaan pertemanan dikirim ke ${resolvedReceiverName}` });
            } catch (e) {
                console.error('[sendFriendRequestHandler] Error:', e);
            }
        }
        const kvFriends = await kvGetFriends(userId);
        if (kvFriends.some(f => f.id === resolvedReceiverId)) {
            return reply.status(400).send({ message: 'Sudah berteman dengan pengguna ini' });
        }
        const kvReqs = await kvGetFriendRequests();
        if (kvReqs.some(r => r.senderId === userId && r.receiverId === resolvedReceiverId)) {
            return reply.status(400).send({ message: 'Permintaan pertemanan sudah dikirim sebelumnya' });
        }
        const reverseKv = kvReqs.find(r => r.senderId === resolvedReceiverId && r.receiverId === userId);
        if (reverseKv) {
            await kvAddFriendPair(
                { id: userId, name: senderName, username: senderUsername, avatar: senderAvatar },
                { id: resolvedReceiverId, name: resolvedReceiverName, username: receiver?.username || targetUsername || null, avatar: receiver?.avatar || null }
            );
            await kvSaveFriendRequests(kvReqs.filter(r => r.id !== reverseKv.id));
            return reply.send({ success: true, autoAccepted: true, friendId: resolvedReceiverId, message: `Sekarang berteman dengan ${resolvedReceiverName}` });
        }
        kvReqs.unshift({
            id,
            senderId: userId,
            senderName,
            senderUsername,
            senderAvatar,
            receiverId: resolvedReceiverId,
            receiverName: resolvedReceiverName,
            receiverUsername: receiver?.username || targetUsername || null,
            receiverAvatar: receiver?.avatar || null,
            note: rawNote || null,
            status: 'pending',
            createdAt: new Date().toISOString(),
        });
        await kvSaveFriendRequests(kvReqs);
        return reply.send({ success: true, id, message: `Permintaan pertemanan dikirim ke ${resolvedReceiverName}` });
    };

    const deliverNoteToDmChannel = async (ds, senderInfo, receiverId, noteText) => {
        if (!noteText || !String(noteText).trim()) return;
        const sortedIds = [String(receiverId), String(senderInfo.id)].sort();
        const canonicalDmId = `dm-${sortedIds[0]}-${sortedIds[1]}`;
        const msgId = `msg-fr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const createdAt = new Date().toISOString();
        const noteMsg = {
            id: msgId,
            channelId: canonicalDmId,
            senderId: senderInfo.id,
            senderName: senderInfo.name || 'Pengguna Anticeil',
            senderEmail: senderInfo.email || 'user@anticeil.com',
            senderAvatar: senderInfo.avatar || null,
            senderRole: 'member',
            content: String(noteText).trim(),
            createdAt,
            attachments: [],
            reactions: {},
            replyTo: null,
        };
        await kvMarkDmAccepted(canonicalDmId);
        if (ds && dbReady) {
            try {
                await ds.query(
                    `INSERT INTO anticeil_community_channels (id, name, category, hub_id, is_direct_message, dm_user_id)
                     VALUES ($1, $2, 'DIRECT MESSAGES', 'anticeil', true, $3)
                     ON CONFLICT (id) DO NOTHING`,
                    [canonicalDmId, noteMsg.senderName, senderInfo.id]
                );
                await ds.query(
                    'INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
                    [msgId, canonicalDmId, noteMsg.senderId, noteMsg.senderName, noteMsg.senderEmail, noteMsg.senderAvatar, 'member', noteMsg.content, '[]', '{}', createdAt, null]
                );
            } catch {}
        }
        if (!memoryMessages[canonicalDmId]) memoryMessages[canonicalDmId] = [];
        memoryMessages[canonicalDmId].push(noteMsg);
        if (app.io) app.io.emit('COMMUNITY_CHAT_MESSAGE', noteMsg);
    };

    const acceptFriendRequestHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const reqRows = await ds.query('SELECT * FROM anticeil_friend_requests WHERE id = $1', [id]);
                if (reqRows && reqRows[0]) {
                    const fr = reqRows[0];
                    const myIds = await resolveEquivalentUserIds(ds, userId);
                    if (!myIds.includes(fr.receiver_id)) {
                        return reply.status(403).send({ message: 'Hanya penerima permintaan yang dapat menyetujuinya.' });
                    }
                    const otherUserId = myIds.includes(fr.sender_id) ? fr.receiver_id : fr.sender_id;
                    const otherIds = await resolveEquivalentUserIds(ds, otherUserId);

                    const userMe = await getDbUserProfile(ds, userId);
                    const userOther = await getDbUserProfile(ds, otherUserId);

                    const meName = userMe?.name || 'Pengguna';
                    const meUsername = userMe?.username || 'user';
                    const meAvatar = userMe?.avatar || null;
                    const meEmail = userMe?.email || null;

                    const otherName = userOther?.name || fr.sender_name || 'Teman';
                    const otherUsername = userOther?.username || fr.sender_username || 'user';
                    const otherAvatar = userOther?.avatar || fr.sender_avatar || null;
                    const otherEmail = userOther?.email || null;

                    const fId1 = `friend_${Date.now()}_1`;
                    const fId2 = `friend_${Date.now()}_2`;

                    // Bidirectional friendship
                    await ds.query(
                        'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                        [fId1, userId, otherUserId, otherName, otherUsername, otherAvatar, otherEmail, 'accepted']
                    );
                    await ds.query(
                        'INSERT INTO anticeil_friends (id, user_id, friend_id, friend_name, friend_username, friend_avatar, friend_email, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (user_id, friend_id) DO UPDATE SET friend_name = $4, friend_username = $5, friend_avatar = $6',
                        [fId2, otherUserId, userId, meName, meUsername, meAvatar, meEmail, 'accepted']
                    );

                    if (fr.note) {
                        await deliverNoteToDmChannel(
                            ds,
                            { id: fr.sender_id, name: fr.sender_name, avatar: fr.sender_avatar, email: otherEmail },
                            fr.receiver_id,
                            fr.note
                        );
                    }

                    await ds.query(
                        'DELETE FROM anticeil_friend_requests WHERE id = $1 OR (sender_id = ANY($2) AND receiver_id = ANY($3)) OR (sender_id = ANY($3) AND receiver_id = ANY($2))',
                        [id, myIds, otherIds]
                    );
                    if (app.io) {
                        app.io.emit('COMMUNITY_FRIEND_REQUEST_ACCEPTED', {
                            userId,
                            friendId: otherUserId,
                            userIds: myIds,
                            friendIds: otherIds,
                        });
                    }
                    return reply.send({ success: true, friendId: otherUserId });
                }
            } catch (e) {
                console.error('[acceptFriendRequestHandler] Error:', e);
            }
        }
        const kvReqs = await kvGetFriendRequests();
        const found = kvReqs.find(r => r.id === id);
        if (found) {
            await kvAddFriendPair(
                { id: found.senderId, name: found.senderName, username: found.senderUsername, avatar: found.senderAvatar },
                { id: found.receiverId, name: found.receiverName, username: found.receiverUsername || null, avatar: found.receiverAvatar || null }
            );
            if (found.note) {
                await deliverNoteToDmChannel(
                    null,
                    { id: found.senderId, name: found.senderName, avatar: found.senderAvatar },
                    found.receiverId,
                    found.note
                );
            }
            await kvSaveFriendRequests(kvReqs.filter(r => r.id !== id));
            return reply.send({ success: true, friendId: found.senderId === userId ? found.receiverId : found.senderId });
        }
        return reply.send({ success: true, id });
    };

    const ignoreFriendRequestHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const myIds = await resolveEquivalentUserIds(ds, userId);
                await ds.query(
                    'DELETE FROM anticeil_friend_requests WHERE id = $1 AND (receiver_id = ANY($2) OR sender_id = ANY($2))',
                    [id, myIds]
                );
            } catch (e) {}
        }
        const kvReqs = await kvGetFriendRequests();
        if (kvReqs.some(r => r.id === id && (r.receiverId === userId || r.senderId === userId))) {
            await kvSaveFriendRequests(kvReqs.filter(r => r.id !== id));
        }
        return reply.send({ success: true, id });
    };

    const deleteFriendHandler = async (req, reply) => {
        await ensureTables();
        const { friendId } = req.params;
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        let myIds = [String(userId)];
        let friendIds = [String(friendId)];
        if (ds && dbReady && userId && userId !== 'default-user' && friendId) {
            try {
                myIds = await resolveEquivalentUserIds(ds, userId);
                friendIds = await resolveEquivalentUserIds(ds, friendId);
                await ds.query('DELETE FROM anticeil_friends WHERE (user_id = ANY($1) AND friend_id = ANY($2)) OR (user_id = ANY($2) AND friend_id = ANY($1))', [myIds, friendIds]);
                await ds.query('DELETE FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))', [myIds, friendIds]);
                if (app.io) {
                    app.io.emit('COMMUNITY_FRIEND_REMOVED', { userId, friendId, userIds: myIds, friendIds });
                }
            } catch (e) {}
        }
        if (userId && userId !== 'default-user' && friendId) {
            await removeFriendPairKv(myIds, friendIds);
        }
        return reply.send({ success: true, friendId });
    };

    const getPinnedFriendsHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        const myIds = await resolveEquivalentUserIds(ds, userId);
        const merged = [];
        const seen = new Set();
        for (const uid of myIds) {
            const list = await kvGet(`pinned_friends_${uid}`, []);
            if (Array.isArray(list)) {
                for (const id of list) {
                    const s = String(id);
                    if (!seen.has(s)) {
                        seen.add(s);
                        merged.push(s);
                    }
                }
            }
        }
        return reply.send(merged.slice(0, 3));
    };

    const togglePinFriendHandler = async (req, reply) => {
        const { friendId } = req.params || {};
        const userId = requireAuth(req, reply);
        if (!userId) return;
        if (!friendId) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `pinned_friends_${userId}`;
        const current = await kvGet(key, []);
        const list = Array.isArray(current) ? current.map(String) : [];
        const fid = String(friendId);
        let next;
        let pinned;
        if (list.includes(fid)) {
            next = list.filter((id) => id !== fid);
            pinned = false;
        } else {
            if (list.length >= 3) {
                return reply.status(400).send({ message: 'Maksimal 3 teman yang dapat disematkan.' });
            }
            next = [fid, ...list];
            pinned = true;
        }
        await kvSet(key, next);
        return reply.send({ success: true, pinned, pinnedIds: next });
    };

    const DEFAULT_CHAT_PREFS = {
        archivedIds: [],
        favouriteIds: [],
        unreadIds: [],
        pinnedColonyIds: [],
        muted: {},
        lists: [],
    };

    const normalizeChatPrefs = (raw) => {
        const base = (raw && typeof raw === 'object') ? raw : {};
        const muted = (base.muted && typeof base.muted === 'object') ? { ...base.muted } : {};
        const now = Date.now();
        for (const [k, v] of Object.entries(muted)) {
            if (v && typeof v.until === 'number' && v.until > 0 && v.until <= now) {
                delete muted[k];
            }
        }
        return {
            archivedIds: Array.isArray(base.archivedIds) ? base.archivedIds.map(String) : [],
            favouriteIds: Array.isArray(base.favouriteIds) ? base.favouriteIds.map(String) : [],
            unreadIds: Array.isArray(base.unreadIds) ? base.unreadIds.map(String) : [],
            pinnedColonyIds: Array.isArray(base.pinnedColonyIds) ? base.pinnedColonyIds.map(String) : [],
            muted,
            lists: Array.isArray(base.lists) ? base.lists : [],
        };
    };

    const getChatPrefsHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        const myIds = await resolveEquivalentUserIds(ds, userId);
        for (const uid of myIds) {
            const raw = await kvGet(`chat_prefs_${uid}`, null);
            if (raw && typeof raw === 'object') {
                return reply.send(normalizeChatPrefs(raw));
            }
        }
        return reply.send(normalizeChatPrefs(DEFAULT_CHAT_PREFS));
    };

    const updateChatPrefsActionHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { targetId, action, duration } = req.body || {};
        if (!targetId || !action) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await kvGet(key, DEFAULT_CHAT_PREFS));
        const tid = String(targetId);

        const toggleIn = (arr, add) => add ? (arr.includes(tid) ? arr : [tid, ...arr]) : arr.filter((x) => x !== tid);

        switch (action) {
            case 'archive': prefs.archivedIds = toggleIn(prefs.archivedIds, true); break;
            case 'unarchive': prefs.archivedIds = toggleIn(prefs.archivedIds, false); break;
            case 'favourite': prefs.favouriteIds = toggleIn(prefs.favouriteIds, true); break;
            case 'unfavourite': prefs.favouriteIds = toggleIn(prefs.favouriteIds, false); break;
            case 'mark_unread': prefs.unreadIds = toggleIn(prefs.unreadIds, true); break;
            case 'mark_read': prefs.unreadIds = toggleIn(prefs.unreadIds, false); break;
            case 'pin_colony': prefs.pinnedColonyIds = toggleIn(prefs.pinnedColonyIds, true); break;
            case 'unpin_colony': prefs.pinnedColonyIds = toggleIn(prefs.pinnedColonyIds, false); break;
            case 'mute': {
                const dur = duration === '8h' || duration === '1w' ? duration : 'always';
                const ms = dur === '8h' ? 8 * 3600 * 1000 : dur === '1w' ? 7 * 24 * 3600 * 1000 : null;
                prefs.muted[tid] = {
                    label: dur,
                    until: ms ? Date.now() + ms : null,
                };
                break;
            }
            case 'unmute': {
                delete prefs.muted[tid];
                break;
            }
            default:
                return reply.status(400).send({ message: 'Unknown action' });
        }

        await kvSet(key, prefs);
        return reply.send({ success: true, prefs });
    };

    const createChatListHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { name, itemIds } = req.body || {};
        if (!name || !String(name).trim()) {
            return reply.status(400).send({ message: 'List name is required' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await kvGet(key, DEFAULT_CHAT_PREFS));
        const newList = {
            id: `list_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: String(name).trim(),
            itemIds: Array.isArray(itemIds) ? Array.from(new Set(itemIds.map(String))) : [],
            createdAt: new Date().toISOString(),
        };
        prefs.lists = [...prefs.lists, newList];
        await kvSet(key, prefs);
        return reply.send({ success: true, list: newList, prefs });
    };

    const updateChatListHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { listId } = req.params || {};
        const { name, itemIds, toggleItemId } = req.body || {};
        if (!listId) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await kvGet(key, DEFAULT_CHAT_PREFS));
        let found = false;
        prefs.lists = prefs.lists.map((l) => {
            if (l.id !== listId) return l;
            found = true;
            let nextIds = Array.isArray(l.itemIds) ? l.itemIds.map(String) : [];
            if (Array.isArray(itemIds)) {
                nextIds = Array.from(new Set(itemIds.map(String)));
            } else if (toggleItemId) {
                const tid = String(toggleItemId);
                nextIds = nextIds.includes(tid) ? nextIds.filter((x) => x !== tid) : [...nextIds, tid];
            }
            return {
                ...l,
                name: name && String(name).trim() ? String(name).trim() : l.name,
                itemIds: nextIds,
            };
        });
        if (!found) return reply.status(404).send({ message: 'List not found' });
        await kvSet(key, prefs);
        return reply.send({ success: true, prefs });
    };

    const deleteChatListHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { listId } = req.params || {};
        if (!listId) {
            return reply.status(400).send({ message: 'Invalid request' });
        }
        const key = `chat_prefs_${userId}`;
        const prefs = normalizeChatPrefs(await kvGet(key, DEFAULT_CHAT_PREFS));
        prefs.lists = prefs.lists.filter((l) => l.id !== listId);
        await kvSet(key, prefs);
        return reply.send({ success: true, prefs });
    };

    const getMutualColoniesHandler = async (req, reply) => {
        await ensureTables();
        const currentUserId = getReqUserId(req);
        const { targetUserId } = req.params || {};
        if (!currentUserId || currentUserId === 'default-user' || !targetUserId) {
            return reply.send([]);
        }
        const ds = await getDb();
        if (!ds || !dbReady) {
            const shared = memoryHubs.filter(h =>
                h && h.id !== 'anticeil' &&
                (h.ownerId === currentUserId || memoryHubMembers[h.id]?.[currentUserId]) &&
                (h.ownerId === targetUserId || memoryHubMembers[h.id]?.[targetUserId])
            ).map(h => ({
                id: h.id,
                name: h.name,
                initials: h.initials || (h.name || 'SV').slice(0, 2).toUpperCase(),
                iconUrl: h.iconUrl || null,
                iconType: h.iconType || 'code',
                membersCount: Object.keys(memoryHubMembers[h.id] || {}).length || 1,
            }));
            return reply.send(shared);
        }
        try {
            const rows = await ds.query(`
                SELECT DISTINCT
                    h.id,
                    h.name,
                    h.initials,
                    h.icon_url AS "iconUrl",
                    h.icon_type AS "iconType",
                    (SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) AS "membersCount"
                FROM anticeil_community_hubs h
                INNER JOIN anticeil_community_members m1 ON m1.hub_id = h.id AND m1.user_id = $1
                INNER JOIN anticeil_community_members m2 ON m2.hub_id = h.id AND m2.user_id = $2
                WHERE h.id != 'anticeil'
                ORDER BY h.name ASC
            `, [String(currentUserId), String(targetUserId)]);
            return reply.send(rows || []);
        } catch (e) {
            app.log.error({ e }, '[getMutualColoniesHandler] Error');
            return reply.send([]);
        }
    };

    // ── BLOCK / UNBLOCK HANDLERS ──
    const getBlockedUsersHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const ds = await getDb();
        if (ds && dbReady && userId && userId !== 'default-user') {
            try {
                const rows = await ds.query(
                    'SELECT blocked_user_id, created_at FROM anticeil_blocked_users WHERE user_id = $1 ORDER BY created_at DESC',
                    [userId]
                );
                const results = [];
                for (const r of rows || []) {
                    const u = await getDbUserProfile(ds, r.blocked_user_id);
                    results.push({
                        id: r.blocked_user_id,
                        name: u?.name || 'Pengguna Anticeil',
                        username: u?.username || null,
                        avatar: u?.avatar || null,
                        blockedAt: r.created_at,
                    });
                }
                return reply.send(results);
            } catch (e) {
                console.error('[getBlockedUsersHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user') {
            const blockedIds = await getBlockedUsersKv(userId);
            const offlineResults = [];
            for (const bid of blockedIds) {
                const u = await buildOfflineUserRecord(bid);
                offlineResults.push({ id: bid, name: u.name, username: u.username, avatar: u.avatar, blockedAt: new Date().toISOString() });
            }
            return reply.send(offlineResults);
        }
        return reply.send([]);
    };

    const blockUserHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const targetUserId = req.body?.targetUserId;
        if (!targetUserId) {
            return reply.status(400).send({ message: 'targetUserId wajib diisi' });
        }
        if (!userId || userId === 'default-user') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        if (targetUserId === userId) {
            return reply.status(400).send({ message: 'Tidak bisa memblokir diri sendiri' });
        }
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const id = `blk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                await ds.query(
                    'INSERT INTO anticeil_blocked_users (id, user_id, blocked_user_id) VALUES ($1, $2, $3) ON CONFLICT (user_id, blocked_user_id) DO NOTHING',
                    [id, userId, targetUserId]
                );
                // Blocking automatically unfriends and removes pending friend requests
                await ds.query(
                    'DELETE FROM anticeil_friends WHERE (user_id = $1 AND friend_id = $2) OR (user_id = $2 AND friend_id = $1)',
                    [userId, targetUserId]
                );
                await ds.query(
                    'DELETE FROM anticeil_friend_requests WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)',
                    [userId, targetUserId]
                );
                if (app.io) {
                    app.io.emit('COMMUNITY_USER_BLOCKED', { userId, targetUserId });
                }
                return reply.send({ success: true, targetUserId });
            } catch (e) {
                console.error('[blockUserHandler] Error:', e);
                return reply.status(500).send({ message: 'Gagal memblokir pengguna' });
            }
        }
        await setBlockedUserKv(userId, targetUserId, true);
        await removeFriendPairKv(userId, targetUserId);
        if (app.io) app.io.emit('COMMUNITY_USER_BLOCKED', { userId, targetUserId });
        return reply.send({ success: true, targetUserId });
    };

    const unblockUserHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const { targetUserId } = req.params;
        const ds = await getDb();
        if (ds && dbReady && userId && userId !== 'default-user' && targetUserId) {
            try {
                await ds.query(
                    'DELETE FROM anticeil_blocked_users WHERE user_id = $1 AND blocked_user_id = $2',
                    [userId, targetUserId]
                );
                if (app.io) {
                    app.io.emit('COMMUNITY_USER_UNBLOCKED', { userId, targetUserId });
                }
            } catch (e) {
                console.error('[unblockUserHandler] Error:', e);
            }
        }
        if (userId && userId !== 'default-user' && targetUserId) {
            await setBlockedUserKv(userId, targetUserId, false);
            if (app.io) app.io.emit('COMMUNITY_USER_UNBLOCKED', { userId, targetUserId });
        }
        return reply.send({ success: true, targetUserId });
    };

    // ── SERVER INVITATIONS HANDLERS ──
    const getServerInvitationsHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        let myIds = [String(userId)];
        if (ds && dbReady) {
            try {
                myIds = await resolveEquivalentUserIds(ds, userId);
                const rows = await ds.query(`
                    SELECT 
                        si.id,
                        si.hub_id as "serverId",
                        h.name as "serverName",
                        h.description as "serverDescription",
                        h.icon_url as "serverIconUrl",
                        COALESCE(NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''), ui.email, 'Admin') as "inviterName",
                        ui.email as "inviterEmail",
                        ui."imageUrl" as "inviterAvatar",
                        si.created_at as "createdAt",
                        (SELECT COUNT(*) FROM anticeil_community_members cm WHERE cm.hub_id = si.hub_id) as "membersCount"
                    FROM anticeil_server_invitations si
                    JOIN anticeil_community_hubs h ON si.hub_id = h.id
                    LEFT JOIN "user" u ON si.inviter_id = u.id
                    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
                    WHERE si.invitee_id = ANY($1::varchar[]) AND si.status = 'pending'
                    ORDER BY si.created_at DESC
                `, [myIds]);

                return reply.send((rows || []).map(r => ({
                    id: r.id,
                    serverId: r.serverId,
                    serverName: r.serverName,
                    serverDescription: r.serverDescription || 'Komunitas Anticeil untuk kolaborasi dan obrolan santai.',
                    serverIconUrl: r.serverIconUrl || null,
                    inviterName: r.inviterName,
                    inviterUsername: r.inviterEmail ? r.inviterEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : null,
                    inviterAvatar: r.inviterAvatar || null,
                    createdAt: new Date(r.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
                    membersCount: Number(r.membersCount || 1)
                })));
            } catch (e) {
                console.error('[getServerInvitationsHandler] Error:', e);
            }
        }
        const seen = new Set();
        const kvInvs = [];
        for (const uid of myIds) {
            const list = await listServerInvitesKv(uid);
            for (const inv of list || []) {
                if (inv?.status === 'pending' && inv?.id && !seen.has(inv.id)) {
                    seen.add(inv.id);
                    kvInvs.push(inv);
                }
            }
        }
        return reply.send(kvInvs);
    };

    const inviteUserToHubHandler = async (req, reply) => {
        await ensureTables();
        const { hubId } = req.params;
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const inviterId = perm.callerId;
        const { targetUserId, targetUsername } = req.body || {};
        if (!targetUserId && !targetUsername) {
            return reply.status(400).send({ success: false, message: 'Target user ID atau username wajib diisi' });
        }
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                let targetUser = null;
                if (targetUserId) targetUser = await getDbUserProfile(ds, targetUserId);
                if (!targetUser && targetUsername) targetUser = await findDbUser(ds, targetUsername);

                if (!targetUser) {
                    return reply.status(404).send({ success: false, code: 'USER_NOT_FOUND', message: 'Pengguna tidak ditemukan di database' });
                }

                // Check if already a member of the server
                const memberRows = await ds.query(
                    'SELECT 1 FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2',
                    [hubId, targetUser.id]
                );
                if (memberRows && memberRows.length > 0) {
                    return reply.send({ success: false, alreadyMember: true, message: `Pengguna @${targetUser.username || targetUser.name} sudah menjadi anggota server ini` });
                }

                // Check if already pending invitation
                const pendingRows = await ds.query(
                    'SELECT 1 FROM anticeil_server_invitations WHERE hub_id = $1 AND invitee_id = $2 AND status = $3',
                    [hubId, targetUser.id, 'pending']
                );
                if (pendingRows && pendingRows.length > 0) {
                    return reply.send({ success: false, alreadyInvited: true, message: `Undangan sudah pernah dikirim ke @${targetUser.username || targetUser.name}` });
                }

                const invId = `sinv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                await ds.query(
                    'INSERT INTO anticeil_server_invitations (id, hub_id, inviter_id, invitee_id, status) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, invitee_id) DO UPDATE SET status = $5, created_at = NOW()',
                    [invId, hubId, inviterId, targetUser.id, 'pending']
                );

                if (app.io) {
                    app.io.emit('COMMUNITY_SERVER_INVITATION_RECEIVED', { hubId, inviteeId: targetUser.id });
                }

                return reply.send({ success: true, message: `Undangan ke server berhasil dikirim ke ${targetUser.name}!`, user: targetUser });
            } catch (e) {
                console.error('[inviteUserToHubHandler] Error:', e);
                return reply.status(500).send({ success: false, message: 'Gagal mengirim undangan server' });
            }
        }
        const users = await listOfflineUsers(targetUserId || targetUsername, 10);
        const matched = targetUserId
            ? users.find(u => u.id === targetUserId) || await buildOfflineUserRecord(targetUserId)
            : users[0];
        if (!matched) {
            return reply.status(404).send({ success: false, code: 'USER_NOT_FOUND', message: 'Pengguna tidak ditemukan' });
        }
        const hub = memoryHubs.find(h => h.id === hubId) || { id: hubId, name: hubId, description: '' };
        const actor = await buildOfflineUserRecord(inviterId);
        const invItem = {
            id: `sinv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            serverId: hubId,
            serverName: hub.name || 'Colony',
            serverDescription: hub.description || 'Komunitas Anticeil',
            serverIconUrl: hub.iconUrl || null,
            inviterName: actor.name || 'Admin',
            inviterUsername: actor.username || null,
            inviterAvatar: actor.avatar || null,
            recipientId: matched.id,
            status: 'pending',
            createdAt: new Date().toISOString(),
            membersCount: Object.keys(memoryHubMembers[hubId] || {}).length || 1,
        };
        await addServerInviteKv(invItem);
        if (app.io) app.io.emit('COMMUNITY_SERVER_INVITATION_RECEIVED', { hubId, inviteeId: matched.id });
        return reply.send({ success: true, message: `Undangan ke server berhasil dikirim ke ${matched.name}!`, user: matched });
    };

    const acceptServerInvitationHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const invRows = await ds.query(
                    'SELECT * FROM anticeil_server_invitations WHERE id = $1 AND invitee_id = $2',
                    [id, userId]
                );
                if (!invRows || !invRows[0]) {
                    return reply.status(404).send({ success: false, message: 'Undangan tidak ditemukan' });
                }
                const inv = invRows[0];
                const modCtxInv = buildModerationCtx(ds);
                const banCheckInv = await isUserBannedFromHub(modCtxInv, inv.hub_id, userId);
                if (banCheckInv.banned) {
                    return reply.status(403).send({ success: false, error: 'USER_BANNED', message: 'Anda diblokir dari colony ini dan tidak dapat bergabung.' });
                }
                const pauseStateInv = await getColonyInvitePauseState(ds, inv.hub_id);
                if (pauseStateInv.paused) {
                    return reply.status(403).send({ success: false, error: 'INVITES_PAUSED', message: pauseStateInv.reason });
                }
                const raidCheckInv = await evaluateJoinRaidAndChallenge(modCtxInv, {
                    hubId: inv.hub_id,
                    hubName: inv.hub_name || inv.hub_id,
                    userId,
                    req,
                });
                if (!raidCheckInv.allowed) {
                    return reply.status(raidCheckInv.status).send({
                        success: false,
                        error: raidCheckInv.error,
                        message: raidCheckInv.message,
                        ...(raidCheckInv.challenge ? { challenge: raidCheckInv.challenge } : {}),
                    });
                }
                const memId = `mem_${inv.hub_id}_${userId}`;
                await ds.query(
                    'INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (hub_id, user_id) DO NOTHING',
                    [memId, inv.hub_id, userId, 'member', 'Anggota']
                );
                await kvSet(`colony_member_joined_${inv.hub_id}_${userId}`, new Date().toISOString()).catch(() => {});
                await ds.query('DELETE FROM anticeil_server_invitations WHERE id = $1', [id]);

                // Fetch hub details to return to frontend
                const hubRows = await ds.query('SELECT * FROM anticeil_community_hubs WHERE id = $1', [inv.hub_id]);
                let hub = null;
                if (hubRows && hubRows[0]) {
                    const r = hubRows[0];
                    hub = {
                        id: r.id,
                        name: r.name,
                        iconType: r.icon_type || 'code',
                        initials: r.initials || (r.name || 'SV').slice(0, 2).toUpperCase(),
                        description: r.description || '',
                        inviteCode: r.invite_code,
                        customInviteVanity: r.custom_invite_vanity || null,
                        color: r.color || 'bg-indigo-600',
                        iconUrl: r.icon_url || null,
                        role: 'member'
                    };
                }

                if (app.io) {
                    app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: inv.hub_id, userId });
                }
                const invActor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId, fallbackName: await resolveMemberDisplayName(ds, userId) });
                await dispatchColonySystemMessage(ds, {
                    hub: hubRows?.[0] ? formatHubSummary(hubRows[0], 1, 'member') : hub,
                    kind: 'welcome',
                    actorId: userId,
                    actorName: invActor.actorName,
                    actorAvatar: invActor.actorAvatar || null,
                }).catch(() => {});

                return reply.send({ success: true, hub });
            } catch (e) {
                console.error('[acceptServerInvitationHandler] Error:', e);
                return reply.status(500).send({ success: false, message: 'Gagal menerima undangan server' });
            }
        }
        const inv = await updateServerInviteStatusKv(id, 'accepted');
        if (!inv) {
            return reply.status(404).send({ success: false, message: 'Undangan tidak ditemukan' });
        }
        const modCtxKvInv = buildModerationCtx(ds);
        const banCheckKvInv = await isUserBannedFromHub(modCtxKvInv, inv.serverId, userId);
        if (banCheckKvInv.banned) {
            return reply.status(403).send({ success: false, error: 'USER_BANNED', message: 'Anda diblokir dari colony ini dan tidak dapat bergabung.' });
        }
        const pauseStateKvInv = await getColonyInvitePauseState(ds, inv.serverId);
        if (pauseStateKvInv.paused) {
            return reply.status(403).send({ success: false, error: 'INVITES_PAUSED', message: pauseStateKvInv.reason });
        }
        if (!memoryHubMembers[inv.serverId]) memoryHubMembers[inv.serverId] = {};
        memoryHubMembers[inv.serverId][userId] = 'member';
        await kvSet(`colony_member_joined_${inv.serverId}_${userId}`, new Date().toISOString()).catch(() => {});
        await persistCoreStoreKv('members', memoryHubMembers);
        const hub = memoryHubs.find(h => h.id === inv.serverId) || null;
        if (app.io) app.io.emit('COMMUNITY_MEMBER_JOINED', { hubId: inv.serverId, userId });
        if (hub) {
            const invActor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId, fallbackName: 'Anggota Baru' });
            await dispatchColonySystemMessage(ds, {
                hub,
                kind: 'welcome',
                actorId: userId,
                actorName: invActor.actorName,
                actorAvatar: invActor.actorAvatar || null,
            }).catch(() => {});
        }
        return reply.send({ success: true, hub: hub ? { ...hub, role: 'member' } : { id: inv.serverId, name: inv.serverName, role: 'member' } });
    };

    const rejectServerInvitationHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query(
                    'DELETE FROM anticeil_server_invitations WHERE id = $1 AND invitee_id = $2',
                    [id, userId]
                );
                return reply.send({ success: true, id });
            } catch (e) {
                console.error('[rejectServerInvitationHandler] Error:', e);
            }
        }
        await updateServerInviteStatusKv(id, 'rejected');
        return reply.send({ success: true, id });
    };

    // ── MESSAGE REQUESTS HANDLERS ──
    const getMessageRequestsHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_message_requests WHERE receiver_id = $1 ORDER BY created_at DESC',
                    [userId]
                );
                return reply.send(rows.map(r => ({
                    id: r.id,
                    userId: r.sender_id,
                    name: r.sender_name,
                    username: r.sender_username,
                    avatar: r.sender_avatar,
                    initialMessage: r.initial_message,
                    isSpam: r.is_spam,
                    mutualServers: r.mutual_servers,
                    date: new Date(r.created_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                })));
            } catch (e) {}
        }
        const kvReqs = await kvGetMessageRequests();
        const mine = kvReqs.filter(r => r.receiverId === userId);
        return reply.send(mine.map(r => ({
            id: r.id,
            userId: r.senderId,
            name: r.senderName,
            username: r.senderUsername,
            avatar: r.senderAvatar,
            initialMessage: r.initialMessage,
            isSpam: Boolean(r.isSpam),
            mutualServers: Number(r.mutualServers || 0),
            date: new Date(r.createdAt || Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
        })));
    };

    const createMessageRequestHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const { receiverId, initialMessage, isSpam = false, mutualServers = 0 } = req.body || {};
        if (!receiverId) {
            return reply.status(400).send({ message: 'receiverId is required' });
        }
        const ds = await getDb();
        const policy = await enforceMessageRequestCreatePolicy(buildPolicyCtx(ds), {
            senderId: userId,
            receiverId,
            initialMessage: initialMessage || '',
            explicitSpam: Boolean(isSpam),
            mutualServers: Number(mutualServers || 0),
        });
        if (!policy.allowed) {
            return reply.status(policy.status || 403).send({
                error: policy.error || 'MESSAGE_REQUESTS_DISABLED',
                message: policy.message || 'Permintaan pesan tidak diterima oleh pengguna ini.',
            });
        }

        const id = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        let senderName = req.body?.senderName || req.principal?.name || 'Pengguna Anticeil';
        let senderUsername = req.body?.senderUsername || req.principal?.username || 'pengguna';
        let senderAvatar = req.body?.senderAvatar || req.principal?.imageUrl || null;
        let savedDb = false;
        if (ds && dbReady) {
            try {
                const uRows = await ds.query('SELECT name, email, avatar FROM "user" WHERE id = $1', [userId]);
                if (uRows && uRows[0]) {
                    senderName = uRows[0].name || senderName;
                    senderUsername = (uRows[0].email ? uRows[0].email.split('@')[0] : senderUsername);
                    senderAvatar = uRows[0].avatar || senderAvatar;
                }
                await ds.query(
                    `INSERT INTO anticeil_message_requests (id, receiver_id, sender_id, sender_name, sender_username, sender_avatar, initial_message, is_spam, mutual_servers, created_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
                    [id, receiverId, userId, senderName, senderUsername, senderAvatar, initialMessage || '', Boolean(policy.isSpam), Number(policy.mutualServers || 0)]
                );
                savedDb = true;
            } catch (e) {}
        }
        if (!savedDb) {
            const existing = await kvGetMessageRequests();
            existing.unshift({
                id,
                receiverId,
                senderId: userId,
                senderName,
                senderUsername,
                senderAvatar,
                initialMessage: initialMessage || '',
                isSpam: Boolean(policy.isSpam),
                mutualServers: Number(policy.mutualServers || 0),
                createdAt: new Date().toISOString(),
            });
            await kvSaveMessageRequests(existing);
        }
        return reply.send({ success: true, id, isSpam: Boolean(policy.isSpam) });
    };

    const acceptMessageRequestHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const ds = await getDb();
        let targetDMChannel = null;
        if (ds && dbReady) {
            try {
                const reqRows = await ds.query('SELECT * FROM anticeil_message_requests WHERE id = $1', [id]);
                if (reqRows && reqRows[0]) {
                    const r = reqRows[0];
                    const sortedIds = [String(r.receiver_id), String(r.sender_id)].sort();
                    const chId = `dm-${sortedIds[0]}-${sortedIds[1]}`;
                    await deliverNoteToDmChannel(
                        ds,
                        { id: r.sender_id, name: r.sender_name, avatar: r.sender_avatar },
                        r.receiver_id,
                        r.initial_message || ''
                    );
                    await kvMarkDmAccepted(chId);
                    await ds.query(
                        `INSERT INTO anticeil_community_channels (id, name, category, hub_id, is_direct_message, dm_user_id)
                         VALUES ($1, $2, 'DIRECT MESSAGES', 'anticeil', true, $3)
                         ON CONFLICT (id) DO NOTHING`,
                        [chId, r.sender_name, r.sender_id]
                    );
                    targetDMChannel = { id: chId, name: r.sender_name, isDirectMessage: true, dmUserId: r.sender_id };
                }
                await ds.query('DELETE FROM anticeil_message_requests WHERE id = $1', [id]);
            } catch (e) {}
        }
        if (!targetDMChannel) {
            const kvReqs = await kvGetMessageRequests();
            const found = kvReqs.find(r => r.id === id);
            if (found) {
                const sortedIds = [String(found.receiverId), String(found.senderId)].sort();
                const chId = found.channelId || `dm-${sortedIds[0]}-${sortedIds[1]}`;
                await deliverNoteToDmChannel(
                    null,
                    { id: found.senderId, name: found.senderName, avatar: found.senderAvatar },
                    found.receiverId,
                    found.initialMessage || ''
                );
                await kvMarkDmAccepted(chId);
                targetDMChannel = { id: chId, name: found.senderName, isDirectMessage: true, dmUserId: found.senderId };
                await kvSaveMessageRequests(kvReqs.filter(r => r.id !== id));
            }
        }
        return reply.send({ success: true, id, channel: targetDMChannel });
    };

    const ignoreMessageRequestHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_message_requests WHERE id = $1', [id]);
            } catch (e) {}
        }
        const kvReqs = await kvGetMessageRequests();
        if (kvReqs.some(r => r.id === id)) {
            await kvSaveMessageRequests(kvReqs.filter(r => r.id !== id));
        }
        return reply.send({ success: true, id });
    };

    const spamMessageRequestHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query('UPDATE anticeil_message_requests SET is_spam = TRUE WHERE id = $1', [id]);
            } catch (e) {}
        }
        const kvReqs = await kvGetMessageRequests();
        if (kvReqs.some(r => r.id === id)) {
            await kvSaveMessageRequests(kvReqs.map(r => (r.id === id ? { ...r, isSpam: true } : r)));
        }
        return reply.send({ success: true, id });
    };

    // ── NOTIFICATIONS HANDLERS ──
    const getNotificationsHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const ds = await getDb();
        const eqIds = await resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        const items = await listUserNotifications(ds, dbReady, userId, eqIds);
        return reply.send(items);
    };

    const markNotificationReadHandler = async (req, reply) => {
        await ensureTables();
        const { id } = req.params;
        const userId = getReqUserId(req);
        const ds = await getDb();
        const eqIds = await resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        return reply.send(await markUserNotificationRead(ds, dbReady, app, userId, id, eqIds));
    };

    const markAllNotificationsReadHandler = async (req, reply) => {
        await ensureTables();
        const userId = getReqUserId(req);
        const ds = await getDb();
        const eqIds = await resolveEquivalentUserIds(ds, userId).catch(() => [userId]);
        return reply.send(await markAllUserNotificationsRead(ds, dbReady, app, userId, eqIds));
    };

    const createNotificationHandler = async (req, reply) => {
        await ensureTables();
        const body = req.body || {};
        const ds = await getDb();
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady,
            getDbUserProfile,
            getReqUserId,
            fallbackName: body.actorName || 'Anggota',
        });
        const targets = Array.isArray(body.targetUserIds) && body.targetUserIds.length > 0
            ? body.targetUserIds
            : body.userId && body.userId !== 'all'
                ? [body.userId]
                : [];
        if (targets.length === 0) {
            return reply.status(400).send({ error: 'RECIPIENTS_REQUIRED', message: 'Daftar penerima notifikasi wajib diisi.' });
        }
        const created = await dispatchUserNotifications({
            ds,
            dbReady,
            app,
            recipientIds: targets,
            actorId: body.actorId || actor.actorId,
            actorName: body.actorName || actor.actorName,
            actorUsername: body.actorUsername,
            actorAvatar: body.actorAvatar || actor.actorAvatar,
            type: body.type || 'mention',
            title: body.title || 'Notifikasi Baru',
            summary: body.summary || '',
            channelId: body.channelId || null,
            channelName: body.channelName || 'general',
            colonyId: body.colonyId || body.hubId || null,
            hubName: body.hubName || null,
            messageId: body.messageId || null,
            isMention: (body.type || 'mention') === 'mention' || Boolean(body.isMention),
            isEveryone: Boolean(body.isEveryone),
            isRoleMention: Boolean(body.isRoleMention),
            messageOwnerId: body.messageOwnerId || null,
        });
        return reply.send({ success: true, id: created[0]?.id || null, createdCount: created.length, items: created });
    };

    const emitNotificationActivityHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const body = req.body || {};
        const actor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId });
        const actorId = actor.actorId || getReqUserId(req);
        if (!actorId || actorId === 'default-user') {
            return reply.status(401).send({ error: 'Unauthorized' });
        }

        const activityType = body.activityType;
        let recipientIds = Array.isArray(body.recipientIds) ? body.recipientIds : [];
        let title = body.title || 'Aktivitas Teman';
        let summary = body.summary || '';
        const colonyId = body.colonyId || body.hubId || null;
        let hubName = body.hubName || null;

        const { activityPrivacy } = await loadUserFullSettings(buildPolicyCtx(ds), actorId);
        if (activityPrivacy.shareMyActivity === false) {
            return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'shareMyActivity_disabled' });
        }

        if (activityType === 'stream_started' && colonyId) {
            if (activityPrivacy.shareWhenStreaming === false) {
                return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'shareWhenStreaming_disabled' });
            }
            const explicitColonySetting = activityPrivacy.colonyPrivacyMap?.[colonyId];
            if (explicitColonySetting === false || (activityPrivacy.shareServerScope === 'none' && explicitColonySetting !== true)) {
                return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'colony_activity_disabled' });
            }
            hubName = hubName || await resolveHubDisplayName(ds, colonyId);
            if (recipientIds.length === 0) {
                const membersSet = new Set();
                const scope = activityPrivacy.shareServerScope || 'all';
                const maxMembers = scope === 'small' ? 200 : Number.MAX_SAFE_INTEGER;
                if (ds && dbReady) {
                    try {
                        const rows = await ds.query(
                            scope === 'small'
                                ? 'SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 205'
                                : 'SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 500',
                            [colonyId]
                        );
                        if (rows && rows.length > 0 && (explicitColonySetting === true || rows.length <= maxMembers)) {
                            for (const r of rows) membersSet.add(r.user_id);
                        }
                    } catch {}
                }
                const memObj = memoryHubMembers[colonyId] || {};
                const memKeys = Object.keys(memObj);
                if (memKeys.length > 0 && (explicitColonySetting === true || memKeys.length <= maxMembers)) {
                    for (const k of memKeys) membersSet.add(k);
                }
                const friends = await resolveAcceptedFriendIds(ds, actorId);
                for (const f of friends) membersSet.add(f);
                recipientIds = Array.from(membersSet);
            }
            title = body.title || `Siaran Langsung di ${hubName}`;
            summary = body.summary || `${actor.actorName} mulai berbagi layar di #${body.channelName || 'Voice'}`;
        } else if (activityType === 'friend_online' || activityType === 'friend_profile_update' || activityType === 'friend_anniversary') {
            if (activityType === 'friend_online' && activityPrivacy.shareWhenOnline === false) {
                return reply.send({ success: true, dispatchedCount: 0, items: [], skippedReason: 'shareWhenOnline_disabled' });
            }
            if (recipientIds.length === 0) {
                recipientIds = await resolveAcceptedFriendIds(ds, actorId);
            }
            if (activityType === 'friend_online') {
                title = body.title || `${actor.actorName} Online`;
                summary = body.summary || `Teman Anda ${actor.actorName} baru saja online.`;
            } else if (activityType === 'friend_profile_update') {
                title = body.title || `Pembaruan Profil ${actor.actorName}`;
                summary = body.summary || `${actor.actorName} baru saja memperbarui profilnya.`;
            } else {
                title = body.title || `Hari Jadi Pertemanan`;
                summary = body.summary || `Anda dan ${actor.actorName} merayakan hari jadi pertemanan!`;
            }
        } else {
            return reply.status(400).send({ error: 'INVALID_ACTIVITY_TYPE' });
        }

        const dispatched = await emitFriendActivityNotifications({
            ds,
            dbReady,
            app,
            actorId,
            actorName: actor.actorName,
            actorAvatar: actor.actorAvatar,
            activityType,
            title,
            summary,
            colonyId,
            hubName,
            channelId: body.channelId || null,
            channelName: body.channelName || null,
            recipientIds,
            bypassCooldown: Boolean(body.bypassCooldown),
        });
        return reply.send({ success: true, dispatchedCount: dispatched.length, items: dispatched });
    };

    // ── CALENDAR EVENTS HANDLERS ──
    const getCalendarEventsHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                try {
                    await ds.query(`
                        DELETE FROM anticeil_calendar_events
                        WHERE (channel_id IS NOT NULL AND channel_id != '' AND channel_id NOT IN (SELECT id FROM anticeil_community_channels))
                           OR (hub_id IS NOT NULL AND hub_id != '' AND hub_id != 'anticeil' AND hub_id NOT IN (SELECT id FROM anticeil_community_hubs))
                    `);
                } catch (purgeErr) {}

                const rows = await ds.query(
                    `SELECT DISTINCT e.* FROM anticeil_calendar_events e
                     LEFT JOIN anticeil_community_members m ON m.hub_id = e.hub_id AND m.user_id = $1
                     WHERE e.user_id = $1 OR e.hub_id = 'anticeil' OR m.user_id = $1
                     ORDER BY e.start_time ASC`,
                    [userId]
                );
                return reply.send(rows.map(r => ({
                    id: r.id,
                    hubId: r.hub_id,
                    hubName: r.hub_name,
                    channelId: r.channel_id,
                    channelName: r.channel_name,
                    title: r.title,
                    description: r.description,
                    type: r.type,
                    startTime: r.start_time,
                    endTime: r.end_time,
                    status: r.status,
                    createdAt: r.created_at
                })));
            } catch (e) {}
        }
        const kvAll = await listCollectionKv('colony_calendar_kv');
        return reply.send((Array.isArray(kvAll) ? kvAll : []).filter(e => e.userId === userId || e.hubId === 'anticeil'));
    };

    const createCalendarEventHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { title, description = '', hubId = 'anticeil', hubName = 'Anticeil', channelId, channelName, type = 'meeting', startTime, endTime } = req.body || {};
        if (!title || !startTime) return reply.status(400).send({ message: 'Title and startTime required' });
        if (channelId) {
            const acc = await requireChannelMembership(req, reply, channelId);
            if (!acc) return;
        }
        const id = `cal_ev_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await getDb();
        const event = {
            id,
            userId,
            hubId,
            hubName,
            channelId,
            channelName,
            title,
            description,
            type,
            startTime,
            endTime: endTime || null,
            status: 'scheduled',
            createdAt: new Date().toISOString()
        };
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_calendar_events (id, user_id, hub_id, hub_name, channel_id, channel_name, title, description, type, start_time, end_time, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)',
                    [id, userId, hubId, hubName, channelId || null, channelName || null, title, description, type, startTime, endTime || null, 'scheduled']
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_calendar_kv', event);
        return reply.send(event);
    };

    const updateCalendarEventHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const { title, description, type, startTime, endTime, status, channelId, channelName, hubId, hubName } = req.body || {};
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query(`
                    UPDATE anticeil_calendar_events
                    SET title = COALESCE($1, title),
                        description = COALESCE($2, description),
                        type = COALESCE($3, type),
                        start_time = COALESCE($4, start_time),
                        end_time = COALESCE($5, end_time),
                        status = COALESCE($6, status),
                        channel_id = COALESCE($7, channel_id),
                        channel_name = COALESCE($8, channel_name),
                        hub_id = COALESCE($9, hub_id),
                        hub_name = COALESCE($10, hub_name)
                    WHERE id = $11 AND user_id = $12
                `, [title || null, description || null, type || null, startTime || null, endTime || null, status || null, channelId || null, channelName || null, hubId || null, hubName || null, id, userId]);
            } catch (e) {}
        }
        await upsertCollectionKv('colony_calendar_kv', { id, ...(title ? { title } : {}), ...(description !== undefined ? { description } : {}), ...(type ? { type } : {}), ...(startTime ? { startTime } : {}), ...(endTime !== undefined ? { endTime } : {}), ...(status ? { status } : {}), ...(channelId ? { channelId } : {}), ...(channelName ? { channelName } : {}), ...(hubId ? { hubId } : {}), ...(hubName ? { hubName } : {}) });
        return reply.send({ success: true, id });
    };

    const deleteCalendarEventHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_calendar_events WHERE id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_calendar_kv', id);
        return reply.send({ success: true, id });
    };

    // ── ASSIGNMENTS HANDLERS ──
    const getAssignmentsHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { channelId, hubId } = req.query || {};
        const ds = await getDb();
        if (channelId) {
            const acc = await requireChannelMembership(req, reply, channelId);
            if (!acc) return;
        }
        if (ds && dbReady) {
            try {
                // Auto purge orphaned assignments where channel or colony was deleted
                try {
                    await ds.query(`
                        DELETE FROM anticeil_assignments
                        WHERE (channel_id IS NOT NULL AND channel_id != '' AND channel_id NOT IN (SELECT id FROM anticeil_community_channels))
                           OR (hub_id IS NOT NULL AND hub_id != '' AND hub_id != 'anticeil' AND hub_id NOT IN (SELECT id FROM anticeil_community_hubs))
                    `);
                } catch (purgeErr) {}

                let query = 'SELECT * FROM anticeil_assignments';
                let params = [];
                if (channelId) {
                    query += ' WHERE channel_id = $1 ORDER BY created_at DESC';
                    params = [channelId];
                } else if (hubId) {
                    query += ' WHERE hub_id = $1 ORDER BY created_at DESC';
                    params = [hubId];
                } else {
                    query += ' WHERE (user_id = $1 OR user_id = $2) ORDER BY created_at DESC';
                    params = [userId, 'all'];
                }
                const rows = await ds.query(query, params);
                return reply.send(rows.map(r => ({
                    id: r.id,
                    title: r.title,
                    description: r.description,
                    columnId: r.column_id,
                    channelId: r.channel_id,
                    channelName: r.channel_name,
                    hubId: r.hub_id,
                    hubName: r.hub_name,
                    assigneeId: r.assignee_id || r.user_id,
                    assigneeName: r.assignee_name || 'Member',
                    assigneeAvatar: r.assignee_avatar || null,
                    priority: r.priority,
                    dueDate: r.due_date,
                    tags: typeof r.tags === 'string' ? JSON.parse(r.tags || '[]') : (r.tags || []),
                    completedAt: r.completed_at,
                    createdAt: r.created_at
                })));
            } catch (e) {}
        }
        const kvItems = await listCollectionKv('colony_assignments_kv');
        const filtered = kvItems.filter(a => {
            if (channelId) return a.channelId === channelId;
            if (hubId) return a.hubId === hubId;
            return a.assigneeId === userId || a.userId === userId;
        });
        return reply.send(filtered);
    };

    const createAssignmentHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const {
            id: reqId,
            title,
            description = '',
            columnId = 'todo',
            channelId = 'kanban-dev',
            channelName = 'tugas-tim',
            hubId = 'anticeil',
            hubName = 'Anticeil Official',
            assigneeId,
            assigneeName,
            assigneeAvatar,
            priority = 'medium',
            dueDate,
            tags = []
        } = req.body || {};
        if (!title) return reply.status(400).send({ message: 'Title is required' });
        const id = reqId || `assign_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await getDb();
        const tagsJson = JSON.stringify(tags);
        const now = new Date().toISOString();
        const finalAssigneeId = assigneeId || userId;
        const finalAssigneeName = assigneeName || 'Member';
        const finalAssigneeAvatar = assigneeAvatar || null;
        const assignment = {
            id,
            title,
            description,
            columnId,
            channelId,
            channelName,
            hubId,
            hubName,
            assigneeId: finalAssigneeId,
            assigneeName: finalAssigneeName,
            assigneeAvatar: finalAssigneeAvatar,
            priority,
            dueDate,
            tags,
            createdAt: now
        };
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_assignments (id, user_id, title, description, column_id, channel_id, channel_name, hub_id, hub_name, assignee_id, assignee_name, assignee_avatar, priority, due_date, tags, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)',
                    [id, userId, title, description, columnId, channelId, channelName, hubId, hubName, finalAssigneeId, finalAssigneeName, finalAssigneeAvatar, priority, dueDate || null, tagsJson, now, now]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_assignments_kv', { ...assignment, userId });
        return reply.send(assignment);
    };

    const updateAssignmentHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const { columnId, title, description, priority, dueDate, isCompleted, completedAt: reqCompletedAt } = req.body || {};
        const ds = await getDb();
        const completedAt = reqCompletedAt !== undefined ? reqCompletedAt : (isCompleted || columnId === 'done' ? new Date().toISOString() : null);
        if (ds && dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_assignments SET column_id = COALESCE($1, column_id), title = COALESCE($2, title), description = COALESCE($3, description), priority = COALESCE($4, priority), due_date = COALESCE($5, due_date), completed_at = $6, updated_at = NOW() WHERE id = $7 AND (user_id = $8 OR assignee_id = $8)',
                    [columnId || null, title || null, description || null, priority || null, dueDate || null, completedAt, id, userId]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_assignments_kv', { id, ...(columnId ? { columnId } : {}), ...(title ? { title } : {}), ...(description !== undefined ? { description } : {}), ...(priority ? { priority } : {}), ...(dueDate !== undefined ? { dueDate } : {}), completedAt });
        return reply.send({ success: true, id, columnId, completedAt });
    };

    const deleteAssignmentHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_assignments WHERE id = $1 AND (user_id = $2 OR assignee_id = $2)', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_assignments_kv', id);
        return reply.send({ success: true, id });
    };

    // ── CALL LOGS HANDLERS ──
    const getCallLogsHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    'SELECT * FROM anticeil_call_logs WHERE user_id = $1 OR peer_id = $1 ORDER BY timestamp DESC LIMIT 50',
                    [userId]
                );
                const items = [];
                for (const r of rows) {
                    let avatar = r.peer_avatar;
                    if ((!avatar || avatar.includes('logo.')) && r.peer_id) {
                        const u = await getDbUserProfile(ds, r.peer_id);
                        if (u && u.avatar && !u.avatar.includes('logo.')) {
                            avatar = u.avatar;
                        }
                    }
                    items.push({
                        id: r.id,
                        peerId: r.peer_id,
                        peerName: r.peer_name,
                        peerAvatar: avatar,
                        type: r.type,
                        isVideo: r.is_video,
                        duration: r.duration,
                        timestamp: r.timestamp,
                        colonyId: r.colony_id || null,
                        hubName: r.hub_name || null,
                        hubIcon: r.hub_icon || null,
                        isDm: r.is_dm !== false,
                    });
                }
                return reply.send(items);
            } catch (e) {}
        }
        const kvLogs = await listCollectionKv('colony_call_logs_kv');
        return reply.send((Array.isArray(kvLogs) ? kvLogs : []).filter(l => l.userId === userId || l.peerId === userId).slice(0, 50));
    };

    const createCallLogHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const {
            peerId,
            peerName,
            peerAvatar = null,
            type = 'outgoing',
            isVideo = false,
            duration = null,
            colonyId = null,
            hubName = null,
            hubIcon = null,
            isDm = true,
        } = req.body || {};
        const id = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const ds = await getDb();
        const now = new Date().toISOString();
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_call_logs (id, user_id, peer_id, peer_name, peer_avatar, type, is_video, duration, timestamp, created_at, colony_id, hub_name, hub_icon, is_dm) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)',
                    [id, userId, peerId, peerName, peerAvatar, type, isVideo, duration, now, now, colonyId, hubName, hubIcon, isDm]
                );
            } catch (e) {}
        }
        await upsertCollectionKv('colony_call_logs_kv', { id, userId, peerId, peerName, peerAvatar, type, isVideo, duration, timestamp: now, createdAt: now, colonyId, hubName, hubIcon, isDm });
        return reply.send({ success: true, id });
    };

    const deleteCallLogHandler = async (req, reply) => {
        await ensureTables();
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query('DELETE FROM anticeil_call_logs WHERE id = $1 AND user_id = $2', [id, userId]);
            } catch (e) {}
        }
        await deleteCollectionKv('colony_call_logs_kv', id);
        return reply.send({ success: true, id });
    };

    // --- ZERO-QUOTA YOUTUBE SEARCH & TRENDING SCRAPER (UNLIMITED) ---
    const ytScrapeCache = new Map();
    const getYouTubeSearchHandler = async (req, reply) => {
        const query = (req.query?.q || '').trim();
        const category = (req.query?.category || '').trim();
        const page = Math.max(1, parseInt(req.query?.page || '1', 10) || 1);
        const cacheKey = `${query ? `q:${query.toLowerCase()}` : `cat:${category || 'trending'}`}:p:${page}`;

        const cached = ytScrapeCache.get(cacheKey);
        if (cached && Date.now() - cached.timestamp < 1000 * 60 * 30) {
            return reply.send({ items: cached.items, page, hasMore: cached.items.length > 0 });
        }

        const DISCOVERY_QUERIES = [
            'trending music videos',
            'popular gaming highlights',
            'lofi hip hop beats live',
            'indonesian trending music',
            'tech review documentary',
            'anime ost live concert',
            'street food travel vlog',
            'acoustic chill playlist',
        ];
        const SEARCH_PAGE_SUFFIXES = ['', 'official', 'live', 'mix', 'full', 'highlights'];

        let effectiveQuery = query;
        if (!effectiveQuery && page > 1) {
            effectiveQuery = DISCOVERY_QUERIES[(page - 2) % DISCOVERY_QUERIES.length];
        } else if (effectiveQuery && page > 1) {
            const suffix = SEARCH_PAGE_SUFFIXES[(page - 1) % SEARCH_PAGE_SUFFIXES.length];
            if (suffix) effectiveQuery = `${effectiveQuery} ${suffix}`;
        }

        try {
            const searchUrl = effectiveQuery
                ? `https://www.youtube.com/results?search_query=${encodeURIComponent(effectiveQuery)}`
                : `https://www.youtube.com/feed/trending`;

            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 6500);

            const res = await fetch(searchUrl, {
                signal: controller.signal,
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                }
            });
            clearTimeout(timeoutId);

            if (!res.ok) {
                return reply.send({ items: cached ? cached.items : [] });
            }

            const html = await res.text();
            const match = html.match(/ytInitialData\s*=\s*({.+?});<\/script>/);
            if (!match) {
                return reply.send({ items: cached ? cached.items : [] });
            }

            const json = JSON.parse(match[1]);
            const items = [];

            // 1. Search Results extraction
            const searchContents = json.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
            if (Array.isArray(searchContents)) {
                for (const section of searchContents) {
                    const itemSection = section.itemSectionRenderer?.contents;
                    if (Array.isArray(itemSection)) {
                        for (const item of itemSection) {
                            const v = item.videoRenderer;
                            if (v && v.videoId) {
                                items.push({
                                    id: v.videoId,
                                    title: v.title?.runs?.[0]?.text || 'YouTube Video',
                                    channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
                                    duration: v.lengthText?.simpleText || '',
                                    views: v.viewCountText?.simpleText || '',
                                    uploadedAt: v.publishedTimeText?.simpleText || '',
                                    thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
                                });
                            }
                        }
                    }
                }
            }

            // 2. Trending / Feed extraction
            if (items.length === 0) {
                const tabs = json.contents?.twoColumnBrowseResultsRenderer?.tabs;
                if (Array.isArray(tabs)) {
                    for (const tab of tabs) {
                        const tabContents = tab.tabRenderer?.content?.sectionListRenderer?.contents;
                        if (Array.isArray(tabContents)) {
                            for (const sec of tabContents) {
                                const subItems = sec.itemSectionRenderer?.contents?.[0]?.shelfRenderer?.content?.expandedShelfContentsRenderer?.items;
                                if (Array.isArray(subItems)) {
                                    for (const it of subItems) {
                                        const v = it.videoRenderer;
                                        if (v && v.videoId) {
                                            items.push({
                                                id: v.videoId,
                                                title: v.title?.runs?.[0]?.text || 'YouTube Video',
                                                channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
                                                duration: v.lengthText?.simpleText || '',
                                                views: v.viewCountText?.simpleText || '',
                                                uploadedAt: v.publishedTimeText?.simpleText || '',
                                                thumbnail: v.thumbnail?.thumbnails?.slice(-1)[0]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
                                            });
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            const limitedItems = items.slice(0, 16);
            if (limitedItems.length > 0) {
                ytScrapeCache.set(cacheKey, { timestamp: Date.now(), items: limitedItems });
            }
            return reply.send({ items: limitedItems, page, hasMore: limitedItems.length > 0 && page < 10 });
        } catch (err) {
            const fallbackItems = cached ? cached.items : [];
            return reply.send({ items: fallbackItems, page, hasMore: false });
        }
    };

    // --- COLONY WEBHOOKS & CREATOR INTEGRATIONS SYSTEM ---
    const getColonyWebhooksHandler = async (req, reply) => {
        const colonyId = req.params?.colonyId;
        if (!colonyId) return reply.status(400).send({ error: 'colonyId is required' });
        const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        return reply.send(await listColonyWebhooks(colonyId));
    };

    const createColonyWebhookHandler = async (req, reply) => {
        const colonyId = req.params?.colonyId;
        const { name, channelId, avatarUrl } = req.body || {};
        if (!colonyId || !channelId) {
            return reply.status(400).send({ error: 'colonyId and channelId are required' });
        }
        const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const currentUserId = perm.callerId;
        const created = await createColonyWebhook({
            colonyId,
            channelId,
            name,
            avatarUrl,
            userId: currentUserId,
            actorName: req.principal?.name || 'Admin',
        });
        return reply.send(created);
    };

    const updateColonyWebhookHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const body = req.body || {};
        const updated = await updateColonyWebhook({
            colonyId,
            webhookId,
            updates: {
                name: body.name,
                channelId: body.channelId,
                avatarUrl: body.avatarUrl,
                enabled: body.enabled,
            },
            actorName: req.principal?.name || 'Admin',
        });
        if (!updated) return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
        return reply.send(updated);
    };

    const regenerateWebhookTokenHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        const updated = await regenerateWebhookToken({
            colonyId,
            webhookId,
            actorName: req.principal?.name || 'Admin',
        });
        if (!updated) return reply.status(404).send({ error: 'Webhook tidak ditemukan.' });
        return reply.send(updated);
    };

    const deleteColonyWebhookHandler = async (req, reply) => {
        const { colonyId, webhookId } = req.params || {};
        if (!webhookId) return reply.status(400).send({ success: false, error: 'webhookId is required' });
        const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
        if (!perm) return;
        return reply.send(await deleteColonyWebhook({
            colonyId,
            webhookId,
            actorName: req.principal?.name || 'Admin',
        }));
    };

    const getMyColonyWebhooksHandler = async (req, reply) => {
        const currentUserId = requireAuth(req, reply);
        if (!currentUserId) return;
        return reply.send(await listMyWebhooks(currentUserId));
    };

    const publicWebhookIngestHandler = async (req, reply) => {
        const { webhookId, token } = req.params || {};
        if (!webhookId || !token) {
            return reply.status(400).send({ error: 'Invalid webhook URL' });
        }
        const prep = await preparePublicWebhookIngest({ webhookId, token, body: req.body || {} });
        if (!prep.ok) {
            return reply.status(prep.status).send({ error: prep.error, message: prep.message || prep.error });
        }
        req.body = prep.forwardBody;
        req._webhookAuthorized = true;
        return botWebhookHandler(req, reply);
    };

    const normalizeProviderParam = (raw) => {
        const p = String(raw || '').toLowerCase().trim();
        return (p === 'twitch' || p === 'youtube') ? p : null;
    };

    const putCreatorIntegrationHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const res = await saveCreatorIntegration({
            hubId,
            provider,
            body: req.body || {},
            actorName: req.principal?.name || 'Admin',
        });
        if (!res.ok) return reply.status(res.status).send({ error: res.error, message: res.error });
        return reply.send(res);
    };

    const syncCreatorIntegrationHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const res = await syncCreatorIntegration({
            hubId,
            provider,
            body: req.body || {},
            actorName: req.principal?.name || 'Admin',
        });
        if (!res.ok) return reply.status(res.status).send({ error: res.error, message: res.error });
        return reply.send(res);
    };

    const announceCreatorLiveTestHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        const res = await announceCreatorLiveTest({
            hubId,
            provider,
            body: req.body || {},
            actorName: req.principal?.name || 'Admin',
        });
        if (!res.ok) return reply.status(res.status).send({ error: res.error, message: res.error });
        return reply.send(res);
    };

    const deleteCreatorIntegrationHandler = async (req, reply) => {
        const hubId = req.params?.hubId || req.params?.id || req.params?.colonyId;
        const provider = normalizeProviderParam(req.params?.provider);
        if (!hubId || !provider) return reply.status(400).send({ error: 'Colony dan provider (twitch/youtube) wajib valid.' });
        const perm = await requireHubPerm(req, reply, hubId, 'manage_colony');
        if (!perm) return;
        return reply.send(await disconnectCreatorIntegration({
            hubId,
            provider,
            actorName: req.principal?.name || 'Admin',
        }));
    };

    app.get('/v1/colonies/:colonyId/webhooks', getColonyWebhooksHandler);
    app.post('/v1/colonies/:colonyId/webhooks', createColonyWebhookHandler);
    app.put('/v1/colonies/:colonyId/webhooks/:webhookId', updateColonyWebhookHandler);
    app.post('/v1/colonies/:colonyId/webhooks/:webhookId/regenerate-token', regenerateWebhookTokenHandler);
    app.delete('/v1/colonies/:colonyId/webhooks/:webhookId', deleteColonyWebhookHandler);
    app.put('/v1/colonies/:hubId/integrations/:provider', putCreatorIntegrationHandler);
    app.post('/v1/colonies/:hubId/integrations/:provider/sync', syncCreatorIntegrationHandler);
    app.post('/v1/colonies/:hubId/integrations/:provider/announce-test', announceCreatorLiveTestHandler);
    app.delete('/v1/colonies/:hubId/integrations/:provider', deleteCreatorIntegrationHandler);
    app.put('/v1/hubs/:hubId/integrations/:provider', putCreatorIntegrationHandler);
    app.post('/v1/hubs/:hubId/integrations/:provider/sync', syncCreatorIntegrationHandler);
    app.post('/v1/hubs/:hubId/integrations/:provider/announce-test', announceCreatorLiveTestHandler);
    app.delete('/v1/hubs/:hubId/integrations/:provider', deleteCreatorIntegrationHandler);
    app.get('/v1/colonies/:hubId/apps', getColonyAppsHandler);
    app.post('/v1/colonies/:hubId/apps/:appId/install', installColonyAppHandler);
    app.delete('/v1/colonies/:hubId/apps/:appId', uninstallColonyAppHandler);
    app.put('/v1/colonies/:hubId/apps/:appId/permissions', updateColonyAppPermissionsHandler);
    app.get('/v1/colonies/:hubId/safety', getHubSafetyHandler);
    app.put('/v1/colonies/:hubId/safety', updateHubSafetyHandler);
    app.post('/v1/colonies/:hubId/safety/test', testAutoModHandler);
    app.get('/v1/colonies/:hubId/safety/incidents', getHubSafetyIncidentsHandler);
    app.get('/v1/colonies/:hubId/timeouts', getTimeoutsHandler);
    app.post('/v1/colonies/:hubId/members/:userId/timeout', timeoutMemberHandler);
    app.delete('/v1/colonies/:hubId/members/:userId/timeout', removeTimeoutHandler);
    app.all('/v1/webhooks/:webhookId/:token', publicWebhookIngestHandler);
    app.all('/api/v1/webhooks/:webhookId/:token', publicWebhookIngestHandler);

    // ── SHOP HANDLERS (Anticeil Animated Cosmetics Shop) ──
    const LEGACY_RETIRED_SHOP_IDS = new Set([
        'cyber_headset', 'cyber_hud', 'toxic_skull', 'sakura', 'flame_aura', 'angel_wings',
        'ghost_smoke', 'electric_ring', 'galaxy_vortex', 'rage_veins', 'mystic_fire', 'silver_blade',
        'manga_eyes', 'cosmic_blue', 'purple_singularity', 'shadow_hands', 'cyber_grid', 'golden_hive', 'crimson_neon',
        'teal_sparkles', 'fireflies', 'aurora_glow',
        'teal_ring', 'cyber_matrix', 'sakura_blossom', 'dark_void',
        'dew_apprentice_badge', 'orbs_apprentice_badge',
        'chrono_visor_3d', 'celestial_halo_3d', 'plasma_vortex_3d', 'sakura_prism_3d',
        'azure_circuit_plate', 'nebula_crystal_plate', 'hive_prism_plate',
        'gold_bee', 'obsidian_cyber_frame', 'azure_shards_fx', 'solar_fireflies_fx',
    ]);

    const BUILTIN_SHOP_DESCRIPTIONS = [
        { id: 'sleepy_kitty', collection: 'Nectar Exclusive', badge: 'Nectar', featured: true, description: 'Kucing tidur mungil menguap sebentar lalu menyisakan kuping & ekor tenang.' },
        { id: 'stellar_monocle', collection: 'Nectar Exclusive', badge: 'Nectar', featured: true, description: 'Busur astrolabe emas & bintang kutub berbinar sejenak di sisi avatar.' },
        { id: 'froggy_lily', collection: 'Anticeil Originals', featured: true, description: 'Daun teratai keramik dengan tetes embun menetes lembut lalu kembali tenang.' },
        { id: 'cherry_breeze', collection: 'Anticeil Originals', featured: false, description: 'Ranting sakura porselen melepaskan kelopak singkat sebelum kembali sunyi.' },
        { id: 'midnight_cat_walk', collection: 'Anticeil Originals', featured: true, description: 'Jejak kaki kucing melintas singkat lalu menyisakan siluet kucing di bulan sabit.' },
        { id: 'koi_serenity', collection: 'Anticeil Originals', featured: false, description: 'Ikan koi meluncur singkat dengan riak air halus sebelum kembali tenang.' },
        { id: 'cyber_hud_strip', collection: 'Anticeil Originals', featured: false, description: 'Garis pemindai cyan melintas singkat lalu menyisakan aksen titanium minimalis.' },
        { id: 'cozy_cat_frame', collection: 'Anticeil Originals', featured: true, description: 'Bingkai bezel ramping bertelinga kucing dengan kilau hangat sesaat di tepi atas.' },
        { id: 'gilded_botanical_frame', collection: 'Nectar Exclusive', badge: 'Nectar', featured: false, description: 'Bingkai daun emas antik dengan kilau sudut lembut sesaat di pojok kartu.' },
        { id: 'starlight_curtain', collection: 'Anticeil Originals', featured: true, description: 'Komet & kilau bintang tipis menyapu sejenak saat kartu profil dibuka.' },
        { id: 'golden_petals_fx', collection: 'Anticeil Originals', featured: false, description: 'Hembusan daun ginkgo gugur sebentar menyisakan daun tenang di sudut bawah.' },
    ];

    const INITIAL_SHOP_ITEMS = BUILTIN_SHOP_DESCRIPTIONS
        .map((meta) => {
            const spec = BUILTIN_SHOP_CATALOG?.[meta.id];
            if (!spec) return null;
            return {
                id: spec.id,
                name: spec.name,
                collection: meta.collection,
                category: spec.category,
                description: meta.description,
                allowDew: spec.allowDew,
                paidOnly: Boolean(spec.paidOnly),
                priceIdr: spec.priceIdr,
                priceDew: spec.priceDew,
                priceOrbs: spec.priceDew,
                animatedUrl: spec.animatedUrl,
                gifUrl: spec.gifUrl,
                webpUrl: spec.webpUrl,
                staticFrameSrc: spec.staticFrameSrc,
                staticImageUrl: spec.staticImageUrl,
                videoUrl: spec.videoUrl,
                previewIcon: spec.previewIcon,
                ...(meta.badge ? { badge: meta.badge } : {}),
                featured: Boolean(meta.featured),
                isBuiltin: true,
            };
        })
        .filter(Boolean);

    const defaultShopCollections = [
        {
            id: 'anticeil_originals',
            name: 'Anticeil Originals Collection',
            tagline: 'KOLEKSI EKSKLUSIF ANTICEIL',
            subtitle: 'Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.',
            actionLabel: 'Lihat Koleksi',
            items: [],
        },
    ];

    function isShopMediaAssetUrl(url) {
        if (!url || typeof url !== 'string') return false;
        const lower = url.trim().toLowerCase();
        if (
            lower.startsWith('data:image/apng') ||
            lower.startsWith('data:image/png') ||
            lower.startsWith('data:image/webp') ||
            lower.startsWith('data:image/gif') ||
            lower.startsWith('data:image/svg+xml') ||
            lower.startsWith('data:video/webm') ||
            lower.startsWith('data:video/mp4')
        ) {
            return true;
        }
        const clean = lower.split('?')[0].split('#')[0];
        return (
            clean.endsWith('.apng') ||
            clean.endsWith('.png') ||
            clean.endsWith('.webp') ||
            clean.endsWith('.gif') ||
            clean.endsWith('.svg') ||
            clean.endsWith('.webm') ||
            clean.endsWith('.mp4')
        );
    }

    function isBuiltinShopItem(item) {
        if (!item || !item.id) return false;
        return Boolean(item.isBuiltin || BUILTIN_SHOP_CATALOG?.[String(item.id)]);
    }

    function sanitizeShopItems(items) {
        if (!Array.isArray(items)) return [];
        const seenIds = new Set();
        return items.filter(i => {
            if (!i || !i.id || seenIds.has(i.id)) return false;
            if (
                i.collection === 'Zenless Zone Zero' ||
                i.collection === 'Deadpool & Wolverine' ||
                i.collection === 'Dead by Daylight' ||
                String(i.name || '').includes('Miyabi') ||
                String(i.name || '').includes('Ellen Joe') ||
                String(i.name || '').includes('Burnice') ||
                String(i.name || '').includes('Deadpool') ||
                String(i.name || '').includes('Wolverine') ||
                String(i.name || '').includes('Trapper')
            ) {
                return false;
            }
            const assetUrl =
                i.animatedUrl ||
                i.gifUrl ||
                i.webpUrl ||
                i.bannerUrl ||
                i.previewIcon ||
                i.staticFrameSrc ||
                i.staticImageUrl ||
                i.videoUrl ||
                '';
            // Built-in Anticeil cosmetics render natively without requiring external URLs
            if (!isBuiltinShopItem(i) && !isShopMediaAssetUrl(assetUrl)) {
                return false;
            }
            seenIds.add(i.id);
            return true;
        });
    }

    const memoryKv = sharedMemoryKv;
    async function kvGet(key, defaultValue) {
        await ensureTables();
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT value FROM anticeil_key_value WHERE key = $1 LIMIT 1', [key]);
                if (rows && rows.length > 0 && rows[0].value) {
                    return typeof rows[0].value === 'string' ? JSON.parse(rows[0].value) : rows[0].value;
                }
            } catch (e) {}
        }
        return memoryKv.has(key) ? memoryKv.get(key) : defaultValue;
    }

    async function kvSet(key, value) {
        await ensureTables();
        memoryKv.set(key, value);
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                await ds.query(
                    'INSERT INTO anticeil_key_value (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()',
                    [key, JSON.stringify(value)]
                );
            } catch (e) {}
        }
        return value;
    }

    async function getOrSeedShopItems() {
        const rawStored = await kvGet('community_shop_items', null);
        let storedItems = sanitizeShopItems(rawStored);
        const alreadySeeded = await kvGet('community_shop_catalog_seeded_v8_discord_play_once', false);

        if (!Array.isArray(rawStored) || !alreadySeeded) {
            // Remove retired SVG/CSS builtins while preserving user/admin custom products
            const customItems = storedItems.filter((item) => {
                if (!item || !item.id) return false;
                if (LEGACY_RETIRED_SHOP_IDS.has(item.id)) return false;
                if (BUILTIN_SHOP_CATALOG?.[item.id]) return false;
                return !item.isBuiltin;
            });
            storedItems = [...INITIAL_SHOP_ITEMS, ...customItems];
            await kvSet('community_shop_items', storedItems);
            await kvSet('community_shop_catalog_seeded_v8_discord_play_once', true);
        } else if (storedItems.length !== rawStored.length) {
            await kvSet('community_shop_items', storedItems);
        }

        return storedItems;
    }

    const getShopItemsHandler = async (req, reply) => {
        const query = req.query || {};
        const cat = (query.category || '').toLowerCase().trim();
        const col = (query.collection || '').toLowerCase().trim();
        const q = (query.q || '').toLowerCase().trim();

        const storedItems = await getOrSeedShopItems();

        let filtered = [...storedItems];
        if (cat && cat !== 'all') {
            filtered = filtered.filter(it => it.category && it.category.toLowerCase() === cat);
        }
        if (col && col !== 'all') {
            filtered = filtered.filter(it => it.collection && it.collection.toLowerCase() === col);
        }
        if (q) {
            filtered = filtered.filter(it =>
                (it.name && it.name.toLowerCase().includes(q)) ||
                (it.description && it.description.toLowerCase().includes(q)) ||
                (it.collection && it.collection.toLowerCase().includes(q))
            );
        }
        return reply.send(filtered);
    };

    const createShopItemHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const body = req.body || {};
        const primaryAsset =
            body.animatedUrl ||
            body.gifUrl ||
            body.webpUrl ||
            body.bannerUrl ||
            body.previewIcon ||
            body.staticFrameSrc ||
            body.staticImageUrl ||
            body.videoUrl ||
            '';
        if (!isShopMediaAssetUrl(primaryAsset)) {
            return reply.status(400).send({
                success: false,
                message: 'Format item Shop wajib berupa APNG (.png/.apng), WebP (.webp), PNG (.png), WebM/MP4, atau GIF/SVG.',
            });
        }
        const allowDew =
            body.allowDew === true ||
            (body.allowDew !== false && Number(body.priceDew ?? body.priceOrbs ?? 0) > 0);
        const resolvedPriceDew = allowDew ? (Number(body.priceDew) || Number(body.priceOrbs) || 160) : 0;
        const resolvedPriceIdr = allowDew ? 0 : (Number(body.priceIdr) || 45000);
        const staticSrc = body.staticFrameSrc || body.staticImageUrl || undefined;
        const animatedSrc = body.animatedUrl || body.gifUrl || primaryAsset;
        const newItem = {
            id: body.id || `shop_custom_${Date.now()}`,
            name: body.name || 'Custom Product',
            collection: body.collection || 'Anticeil Custom',
            category: body.category || 'avatar_decoration',
            description: body.description || 'Eksklusif dibuat oleh komunitas.',
            allowDew,
            paidOnly: allowDew ? Boolean(body.paidOnly) : false,
            priceIdr: resolvedPriceIdr,
            priceDew: resolvedPriceDew,
            priceOrbs: resolvedPriceDew,
            discountPercent: body.discountPercent ? Number(body.discountPercent) : undefined,
            animatedUrl: animatedSrc,
            gifUrl: animatedSrc,
            webpUrl: body.webpUrl || undefined,
            staticFrameSrc: staticSrc,
            staticImageUrl: staticSrc,
            videoUrl: body.videoUrl || undefined,
            bannerUrl: body.bannerUrl || primaryAsset,
            previewIcon: body.previewIcon || primaryAsset,
            badge: body.badge || 'Baru',
            featured: Boolean(body.featured),
            createdAt: new Date().toISOString()
        };

        const storedItems = await getOrSeedShopItems();
        const updated = [newItem, ...storedItems.filter(i => i.id !== newItem.id)];
        await kvSet('community_shop_items', updated);

        return reply.send({
            success: true,
            message: 'Item berhasil ditambahkan ke katalog Shop!',
            item: newItem,
            items: updated
        });
    };

    const deleteShopItemHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { itemId } = req.params || {};
        const storedItems = await getOrSeedShopItems();
        const updated = storedItems.filter(i => i.id !== itemId);
        await kvSet('community_shop_items', updated);

        return reply.send({
            success: true,
            message: 'Item berhasil dihapus dari katalog Shop!',
            deletedId: itemId
        });
    };

    const getShopFeaturedHandler = async (req, reply) => {
        const storedItems = await getOrSeedShopItems();
        const featuredItems = storedItems.filter(it => it.featured);

        const sanitizeCollections = (cols) => {
            if (!Array.isArray(cols)) return [];
            return cols.filter(c =>
                c &&
                c.id !== 'zenless_zone_zero' &&
                c.id !== 'deadpool_wolverine' &&
                c.id !== 'dead_by_daylight' &&
                !String(c.name || '').includes('Zenless') &&
                !String(c.name || '').includes('Marvel') &&
                !String(c.name || '').includes('Deadpool') &&
                !String(c.name || '').includes('Daylight')
            );
        };

        const rawCollections = await kvGet('community_shop_collections', defaultShopCollections);
        const sanitizedCollections = sanitizeCollections(rawCollections).map((c) =>
            c && c.id === 'anticeil_native_core' ? defaultShopCollections[0] : c
        );
        const collections = sanitizedCollections.length > 0 ? sanitizedCollections : defaultShopCollections;

        return reply.send({
            heroCollection: collections[0] || null,
            collections,
            featuredItems: featuredItems.length > 0 ? featuredItems : storedItems.slice(0, 8)
        });
    };

    const updateShopFeaturedHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { collections } = req.body || {};
        if (Array.isArray(collections)) {
            await kvSet('community_shop_collections', collections);
        }
        return reply.send({ success: true, message: 'Featured collections berhasil diperbarui!' });
    };

    const getShopBalanceHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const balance = await loadUserDewBalance(userId);
        return reply.send(balance);
    };

    const topupShopBalanceHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const isAuthorizedAdmin = await isOfficialPlatformAdmin(userId);
        if (!isAuthorizedAdmin) {
            return reply.status(403).send({
                success: false,
                error: 'ADMIN_ONLY',
                message: 'Dew diperoleh dari Misi (Dew Musiman) atau Top Up & bonus langganan Pollen/Nectar/Royal (Dew Permanen).',
            });
        }
        const { amount = 500 } = req.body || {};
        const safeAmount = Math.max(1, Math.min(50000, Math.round(Number(amount) || 0)));
        const newBalance = await creditPaidDew(userId, safeAmount);
        return reply.send({
            success: true,
            message: `Berhasil menambahkan +${safeAmount} Dew Permanen ke saldo Anda! 💧`,
            balance: newBalance
        });
    };

    const hasSettledShopOrder = async (userId, itemId, orderId) => {
        const expectedPlanId = `shop_${itemId}`;
        const ds = await getDb();
        if (ds && dbReady) {
            try {
                const rows = await ds.query(
                    `SELECT id, gateway, payment_type FROM anticeil_billing_transactions
                     WHERE user_id = $1 AND status = 'settlement' AND (plan_id = $2 OR ($3 <> '' AND id = $3))
                     LIMIT 1`,
                    [userId, expectedPlanId, String(orderId || '')]
                );
                if (rows && rows[0]) return rows[0];
            } catch {}
        }
        const kvTxs = await kvGet(`billing_transactions_${userId}`, []);
        if (Array.isArray(kvTxs)) {
            const matched = kvTxs.find(
                (t) =>
                    t &&
                    t.status === 'settlement' &&
                    (t.planId === expectedPlanId || (orderId && t.id === orderId))
            );
            if (matched) return matched;
        }
        return null;
    };

    const purchaseShopItemHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.status(401).send({ success: false, message: 'Harap masuk terlebih dahulu untuk membeli item Shop.' });
        }
        const { itemId, currency = 'dew', orderId } = req.body || {};

        const storedItems = await getOrSeedShopItems();
        const targetItem =
            storedItems.find(i => i.id === itemId) ||
            BUILTIN_SHOP_CATALOG[String(itemId)] ||
            null;
        if (!targetItem) {
            return reply.status(404).send({ success: false, message: 'Item tidak ditemukan di Shop.' });
        }

        const isDewOnly = isDewOnlyShopItem(targetItem);
        const normCurrency = String(currency || 'dew').toLowerCase();
        if (isDewOnly && normCurrency === 'idr') {
            return reply.status(400).send({
                success: false,
                message: 'Item ini eksklusif Toko Dew dan hanya bisa dibeli menggunakan Dew.',
            });
        }
        if (!isDewOnly && (normCurrency === 'dew' || normCurrency === 'orbs')) {
            return reply.status(400).send({
                success: false,
                message: 'Item ini hanya dapat dibeli menggunakan uang asli (IDR).',
            });
        }

        const invKey = `community_shop_inventory_${userId}`;
        const rawInv = await kvGet(invKey, []);
        const inventory = Array.isArray(rawInv) ? rawInv : [];
        const existingOwned = inventory.find(i => i.id === itemId);
        if (existingOwned) {
            return reply.send({ success: true, message: 'Item sudah dimiliki di inventaris Anda.', item: existingOwned, alreadyOwned: true });
        }

        if (normCurrency === 'idr') {
            const settledTx = await hasSettledShopOrder(userId, targetItem.id, orderId);
            if (!settledTx) {
                const capCheck = await checkFamilySpendingCap(userId, Number(targetItem.priceIdr || 0), { isSubscription: false });
                if (!capCheck.allowed) {
                    return reply.status(403).send({
                        success: false,
                        error: 'FAMILY_SPENDING_CAP_EXCEEDED',
                        message: capCheck.message,
                    });
                }
                return reply.status(402).send({
                    success: false,
                    error: 'PAYMENT_VERIFICATION_REQUIRED',
                    message: 'Pembayaran IDR memerlukan transaksi Midtrans atau Mayar yang sudah terverifikasi lunas.',
                });
            }
            const purchasedRecord = {
                ...targetItem,
                purchasedAt: new Date().toISOString(),
                transactionId: settledTx.id || `tx_${Date.now()}`,
                paymentGateway: settledTx.gateway || 'midtrans',
            };
            await kvSet(invKey, [...inventory, purchasedRecord]);
            void notifyGuardiansOfTeenPurchase(
                app.io,
                userId,
                targetItem.name,
                `Rp ${Number(targetItem.priceIdr || 0).toLocaleString('id-ID')}`
            );
            return reply.send({
                success: true,
                message: `Berhasil membeli ${targetItem.name}! 🎉`,
                item: purchasedRecord,
            });
        }

        return withUserEconomyLock(userId, async () => {
            const cost = Number(targetItem.priceDew || targetItem.priceOrbs || 0);
            if (!cost || cost <= 0) {
                return reply.status(400).send({ success: false, message: 'Harga Dew item tidak valid.' });
            }

            const freshInv = await kvGet(invKey, []);
            const freshInvArr = Array.isArray(freshInv) ? freshInv : [];
            const alreadyInInv = freshInvArr.find(i => i.id === itemId);
            if (alreadyInInv) {
                return reply.send({ success: true, message: 'Item sudah dimiliki di inventaris Anda.', item: alreadyInInv, alreadyOwned: true });
            }

            const usePaidOnly = Boolean(targetItem.paidOnly);
            const spend = usePaidOnly
                ? await spendPaidDew(userId, cost)
                : await spendShopDew(userId, cost);
            if (!spend.ok) {
                return reply.send({
                    success: false,
                    error: spend.seasonalDewOnly ? 'PAID_DEW_REQUIRED' : 'INSUFFICIENT_DEW',
                    message: usePaidOnly
                        ? (spend.seasonalDewOnly
                            ? `Item Kolektor ini khusus Dew Permanen (${spend.balance.paidDew} Dew tersedia, butuh ${cost} Dew). Dew Musiman dari Misi hanya untuk item reguler.`
                            : `Saldo Dew Permanen Anda belum cukup (${spend.balance.paidDew} / ${cost} Dew). Top Up Dew untuk membukanya.`)
                        : 'Saldo Dew Anda tidak mencukupi untuk item ini.',
                });
            }
            const newBalance = spend.balance;

            const purchasedRecord = {
                ...targetItem,
                purchasedAt: new Date().toISOString(),
                transactionId: `dew_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
            };
            const updatedInventory = [...freshInvArr, purchasedRecord];
            await kvSet(invKey, updatedInventory);
            void notifyGuardiansOfTeenPurchase(app.io, userId, targetItem.name, `${cost} Dew`);

            return reply.send({
                success: true,
                message: `Berhasil membeli ${targetItem.name}! 🎉`,
                item: purchasedRecord,
                newBalance,
                breakdown: {
                    seasonalUsed: usePaidOnly ? 0 : spend.seasonalUsed,
                    paidUsed: usePaidOnly ? cost : spend.paidUsed,
                },
            });
        });
    };

    const getShopInventoryHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        const inventory = await kvGet(`community_shop_inventory_${userId}`, []);
        return reply.send(inventory);
    };

    const getShopWishlistHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.send([]);
        }
        let wishlist = await kvGet(`community_shop_wishlist_${userId}`, null);
        if (!Array.isArray(wishlist)) {
            const ds = await getDb();
            if (ds && userId && userId !== 'default-user' && userId !== 'anonymous') {
                try {
                    const rows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [userId]);
                    if (rows && rows.length > 0 && rows[0].widgets) {
                        const w = typeof rows[0].widgets === 'string' ? JSON.parse(rows[0].widgets) : rows[0].widgets;
                        if (Array.isArray(w.wishlist)) wishlist = w.wishlist;
                    }
                } catch (e) {}
            }
        }
        return reply.send(Array.isArray(wishlist) ? wishlist : []);
    };

    const toggleShopWishlistHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.status(401).send({ success: false, message: 'Harap masuk terlebih dahulu', isWishlisted: false, wishlist: [] });
        }
        const { itemId } = req.params || {};

        const wishlistKey = `community_shop_wishlist_${userId}`;
        let currentWishlist = await kvGet(wishlistKey, null);
        const ds = await getDb();

        if (!Array.isArray(currentWishlist) && ds && userId && userId !== 'default-user' && userId !== 'anonymous') {
            try {
                const rows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [userId]);
                if (rows && rows.length > 0 && rows[0].widgets) {
                    const w = typeof rows[0].widgets === 'string' ? JSON.parse(rows[0].widgets) : rows[0].widgets;
                    if (Array.isArray(w.wishlist)) currentWishlist = w.wishlist;
                }
            } catch (e) {}
        }
        if (!Array.isArray(currentWishlist)) {
            currentWishlist = [];
        }

        let updatedWishlist;
        let isWishlisted;

        if (currentWishlist.some(i => i.id === itemId)) {
            updatedWishlist = currentWishlist.filter(i => i.id !== itemId);
            isWishlisted = false;
        } else {
            const storedItems = await getOrSeedShopItems();
            let target = storedItems.find(i => i.id === itemId) || BUILTIN_SHOP_CATALOG?.[itemId];
            if (!target && req.body && req.body.item && typeof req.body.item === 'object') {
                target = { ...req.body.item, id: itemId };
            }
            if (!target && req.body && req.body.name) {
                target = {
                    id: itemId,
                    name: req.body.name,
                    category: req.body.category || 'avatar_decoration',
                    collection: req.body.collection || 'Anticeil Custom',
                    description: req.body.description || `Item wishlist: ${req.body.name}`,
                    priceDew: Number(req.body.priceDew) || 160,
                    priceIdr: Number(req.body.priceIdr) || 40000,
                    previewIcon: req.body.previewIcon || '✨'
                };
            }
            if (!target && itemId) {
                target = { id: itemId, name: itemId };
            }
            if (target) {
                updatedWishlist = [...currentWishlist, target];
                isWishlisted = true;
            } else {
                updatedWishlist = currentWishlist;
                isWishlisted = false;
            }
        }

        await kvSet(wishlistKey, updatedWishlist);

        // Also synchronize into PostgreSQL anticeil_user_profiles table
        if (ds && userId && userId !== 'default-user' && userId !== 'anonymous') {
            try {
                await ds.query(`
                    UPDATE anticeil_user_profiles
                    SET widgets = jsonb_set(COALESCE(widgets, '{}'::jsonb), '{wishlist}', $1::jsonb),
                        updated_at = NOW()
                    WHERE user_id = $2
                `, [JSON.stringify(updatedWishlist), userId]);
            } catch (e) {}
        }

        return reply.send({ success: true, isWishlisted, wishlist: updatedWishlist });
    };

    const equipShopItemHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'anonymous') {
            return reply.status(401).send({ success: false, message: 'Harap masuk terlebih dahulu untuk memasang item.' });
        }
        const { itemId, slot } = req.body || {};
        if (!itemId) {
            return reply.status(400).send({ success: false, message: 'itemId wajib diisi.' });
        }

        const invRaw = await kvGet(`community_shop_inventory_${userId}`, []);
        const inventory = Array.isArray(invRaw) ? invRaw : [];
        const ownedRecord = inventory.find((i) => i && i.id === itemId) || null;
        const storedItems = await getOrSeedShopItems();
        const catalogRecord =
            storedItems.find((i) => i && i.id === itemId) ||
            BUILTIN_SHOP_CATALOG[String(itemId)] ||
            null;
        const resolvedItem = ownedRecord || catalogRecord;

        const isResetNone = itemId === 'none' || itemId === 'default';
        const isFreeCatalogItem =
            resolvedItem &&
            Number(resolvedItem.priceIdr || 0) === 0 &&
            Number(resolvedItem.priceDew || resolvedItem.priceOrbs || 0) === 0;

        let hasNectarPerk = false;
        const ds = await getDb();
        if (!ownedRecord && !isResetNone && resolvedItem && (resolvedItem.badge === 'Nectar' || resolvedItem.collection === 'Nectar Exclusive')) {
            try {
                const subRows = await dbQuery(
                    `SELECT plan_id, status, renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1`,
                    [userId]
                );
                const row = subRows?.[0];
                const active =
                    row &&
                    (row.status === 'active' ||
                        (row.status === 'canceled' && row.renews_at && new Date(row.renews_at).getTime() > Date.now()));
                if (active && (row.plan_id === 'nectar_boost' || row.plan_id === 'royal_enterprise')) {
                    hasNectarPerk = true;
                }
            } catch {}
        }

        if (!isResetNone && !ownedRecord && !isFreeCatalogItem && !hasNectarPerk) {
            return reply.status(403).send({
                success: false,
                error: 'ITEM_NOT_OWNED',
                message: 'Anda belum memiliki item ini. Silakan beli di Shop terlebih dahulu.',
            });
        }

        const cat = String(resolvedItem?.category || slot || '').toLowerCase();
        const mediaUrl =
            resolvedItem?.animatedUrl ||
            resolvedItem?.gifUrl ||
            resolvedItem?.webpUrl ||
            resolvedItem?.bannerUrl ||
            resolvedItem?.previewIcon ||
            resolvedItem?.staticFrameSrc ||
            resolvedItem?.staticImageUrl ||
            null;
        const isMediaUrl = Boolean(
            mediaUrl &&
            typeof mediaUrl === 'string' &&
            (mediaUrl.startsWith('http://') ||
                mediaUrl.startsWith('https://') ||
                mediaUrl.startsWith('/') ||
                mediaUrl.startsWith('data:image'))
        );

        let existingWidgets = {};
        if (ds && dbReady) {
            try {
                const exRows = await ds.query('SELECT widgets FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [userId]);
                if (exRows?.[0]?.widgets) {
                    existingWidgets = typeof exRows[0].widgets === 'string' ? JSON.parse(exRows[0].widgets) : exRows[0].widgets;
                }
            } catch {}
        }
        const customUrls = { ...(existingWidgets.customCosmeticUrls || {}) };
        const patch = { widgets: { ...existingWidgets, customCosmeticUrls: customUrls } };
        let resolvedSlot = slot || 'avatarDecoration';

        if (cat === 'avatar_decoration' || slot === 'avatarDecoration') {
            resolvedSlot = 'avatarDecoration';
            patch.avatarDecoration = itemId;
            if (isMediaUrl && mediaUrl) customUrls.avatarDecoration = mediaUrl;
            else if (isResetNone) delete customUrls.avatarDecoration;
        } else if (cat === 'nameplate' || slot === 'nameplate') {
            resolvedSlot = 'nameplate';
            patch.nameplate = itemId;
            if (isMediaUrl && mediaUrl) customUrls.nameplate = mediaUrl;
            else if (isResetNone) delete customUrls.nameplate;
        } else if (cat === 'profile_effect' || slot === 'profileEffect') {
            resolvedSlot = 'profileEffect';
            patch.profileEffect = itemId;
            if (isMediaUrl && mediaUrl) customUrls.profileEffect = mediaUrl;
            else if (isResetNone) delete customUrls.profileEffect;
        } else if (cat === 'profile_frame' || slot === 'profileFrame') {
            resolvedSlot = 'profileFrame';
            patch.profileFrame = itemId;
            if (isMediaUrl && mediaUrl) customUrls.profileFrame = mediaUrl;
            else if (isResetNone) delete customUrls.profileFrame;
        } else if (cat === 'profile_banner' || slot === 'bannerUrl') {
            resolvedSlot = 'bannerUrl';
            if (isMediaUrl && mediaUrl) {
                patch.bannerUrl = mediaUrl;
                patch.widgets.equippedBannerId = itemId;
            } else if (isResetNone) {
                patch.bannerUrl = null;
                delete patch.widgets.equippedBannerId;
            }
        } else if (cat === 'animated_avatar' || slot === 'avatarUrl') {
            resolvedSlot = 'avatarUrl';
            if (isMediaUrl && mediaUrl) {
                patch.avatarUrl = mediaUrl;
                patch.widgets.equippedAvatarId = itemId;
            } else if (isResetNone) {
                patch.avatarUrl = null;
                delete patch.widgets.equippedAvatarId;
            }
        } else if (cat === 'bundle' || slot === 'bundle') {
            resolvedSlot = 'bundle';
            const bundleItems = Array.isArray(resolvedItem?.bundleItems) ? resolvedItem.bundleItems : [];
            if (bundleItems.length > 0) {
                for (const piece of bundleItems) {
                    const pCat = String(piece?.category || '').toLowerCase();
                    const pMedia =
                        piece?.animatedUrl ||
                        piece?.gifUrl ||
                        piece?.webpUrl ||
                        piece?.bannerUrl ||
                        piece?.previewIcon ||
                        piece?.staticFrameSrc ||
                        piece?.staticImageUrl;
                    if (pCat === 'avatar_decoration' && piece?.id) {
                        patch.avatarDecoration = piece.id;
                        if (pMedia) customUrls.avatarDecoration = pMedia;
                    } else if (pCat === 'nameplate' && piece?.id) {
                        patch.nameplate = piece.id;
                        if (pMedia) customUrls.nameplate = pMedia;
                    } else if (pCat === 'profile_effect' && piece?.id) {
                        patch.profileEffect = piece.id;
                        if (pMedia) customUrls.profileEffect = pMedia;
                    } else if (pCat === 'profile_frame' && piece?.id) {
                        patch.profileFrame = piece.id;
                        if (pMedia) customUrls.profileFrame = pMedia;
                    } else if (pCat === 'profile_banner' && pMedia) {
                        patch.bannerUrl = pMedia;
                    } else if (pCat === 'animated_avatar' && pMedia) {
                        patch.avatarUrl = pMedia;
                    }
                }
            } else if (isMediaUrl && mediaUrl) {
                patch.avatarDecoration = itemId;
                customUrls.avatarDecoration = mediaUrl;
                patch.profileEffect = itemId;
                customUrls.profileEffect = mediaUrl;
            }
        } else {
            patch.theme = itemId;
        }

        const updatedProfile = await persistUserProfileToDbAndKv(ds, userId, patch);
        return reply.send({ success: true, slot: resolvedSlot, itemId, profile: updatedProfile });
    };

    // --- COLONY CATEGORIES HANDLERS ---
    const getColonyCategoriesHandler = async (req, reply) => {
        const query = req.query || {};
        const colonyId = query.colonyId || 'global';
        const raw = await kvGet(`colony_categories_${colonyId}`, []);
        return reply.send(raw);
    };
    const createColonyCategoryHandler = async (req, reply) => {
        const body = req.body || {};
        const colonyId = body.colonyId || 'global';
        if (colonyId === 'global') {
            const adminId = await requireOfficialAdmin(req, reply);
            if (!adminId) return;
        } else {
            const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
            if (!perm) return;
        }
        const catObj = {
            ...body,
            id: body.id || `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            colonyId,
        };
        const key = `colony_categories_${colonyId}`;
        const current = await kvGet(key, []);
        const updated = [catObj, ...current.filter(c => c.id !== catObj.id)];
        await kvSet(key, updated);
        return reply.send(catObj);
    };
    const updateColonyCategoryHandler = async (req, reply) => {
        const { id } = req.params || {};
        const body = req.body || {};
        const colonyId = body.colonyId || 'global';
        if (colonyId === 'global') {
            const adminId = await requireOfficialAdmin(req, reply);
            if (!adminId) return;
        } else {
            const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
            if (!perm) return;
        }
        const key = `colony_categories_${colonyId}`;
        const current = await kvGet(key, []);
        const updated = current.map(c => c.id === id ? { ...c, ...body } : c);
        await kvSet(key, updated);
        return reply.send({ success: true, id });
    };
    const deleteColonyCategoryHandler = async (req, reply) => {
        const { id } = req.params || {};
        const query = req.query || {};
        const colonyId = query.colonyId || 'global';
        if (colonyId === 'global') {
            const adminId = await requireOfficialAdmin(req, reply);
            if (!adminId) return;
        } else {
            const perm = await requireHubPerm(req, reply, colonyId, 'manage_colony');
            if (!perm) return;
        }
        const key = `colony_categories_${colonyId}`;
        const current = await kvGet(key, []);
        await kvSet(key, current.filter(c => c.id !== id));
        return reply.send({ success: true, id });
    };

    // --- COMMUNITY APPS HANDLERS ---
    const getCommunityAppsHandler = async (req, reply) => {
        const apps = await kvGet('community_apps', []);
        return reply.send(apps);
    };
    const createCommunityAppHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const body = req.body || {};
        const apps = await kvGet('community_apps', []);
        const updated = [body, ...apps.filter(a => a.id !== body.id)];
        await kvSet('community_apps', updated);
        return reply.send(body);
    };
    const updateCommunityAppHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const apps = await kvGet('community_apps', []);
        const updated = apps.map(a => a.id === id ? { ...a, ...body } : a);
        await kvSet('community_apps', updated);
        return reply.send({ success: true, id });
    };
    const deleteCommunityAppHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const apps = await kvGet('community_apps', []);
        await kvSet('community_apps', apps.filter(a => a.id !== id));
        return reply.send({ success: true, id });
    };

    // --- ACTIVITIES CATALOG & PER-APP OPEN GRAPH HANDLERS ---
    const countAppColoniesFromKv = async (appId) => {
        const colonies = await kvGet('community_colonies', []);
        if (!Array.isArray(colonies)) return 0;
        return colonies.filter(c => Array.isArray(c && c.installedApps) && c.installedApps.some(ia => ia && ia.id === appId)).length;
    };
    const BUILTIN_ACTIVITY_META = {
        'anticeil-flow': {
            title: 'Anticeil Flow — Visual Workflow & AI Automation',
            description: 'Sistem otomasi alur kerja visual (n8n-style) & integrasi cerdas Anticeil.',
            svg: '/images/apps/anticeil-flow-banner.svg',
            png: '/images/apps/anticeil-flow-banner.png',
        },
        'watch-together': {
            title: 'Watch Together — Anticeil Chat',
            description: 'Tonton video YouTube bersama secara sinkron di dalam saluran suara Anticeil.',
            svg: '/images/apps/watch-together-banner.svg',
            png: '/images/apps/watch-together-banner.png',
        },
        tradingview: {
            title: 'TradingView Charts — Anticeil Chat',
            description: 'Grafik pasar finansial & kripto realtime langsung di Anticeil Chat.',
            svg: '/images/apps/tradingview-banner.svg',
            png: '/images/apps/tradingview-banner.png',
        },
        chess: {
            title: 'Anticeil Chess — Anticeil Chat',
            description: 'Main catur multiplayer bersama lawan Bot atau teman di Anticeil Chat.',
            svg: '/images/apps/anticeil-chess-banner.svg',
            png: '/images/apps/anticeil-chess-banner.png',
        },
        whiteboard: {
            title: 'Jamspace Whiteboard — Anticeil Chat',
            description: 'Papan tulis kolaboratif realtime untuk brainstorming dan menggambar bersama.',
            svg: '/images/apps/jamspace-whiteboard-banner.svg',
            png: '/images/apps/jamspace-whiteboard-banner.png',
        },
        screenshare: {
            title: 'Share Screen — Anticeil Chat',
            description: 'Berbagi layar komputer & presentasi beresolusi tinggi secara langsung.',
            svg: '/images/apps/share-screen-banner.svg',
            png: '/images/apps/share-screen-banner.png',
        },
        'atlas-copilot': {
            title: 'Atlas Copilot — Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
        'atlas-interview': {
            title: 'Atlas Copilot — Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
        'atlas-live-dub': {
            title: 'Atlas Copilot — Anticeil Chat',
            description: 'Asisten komunikasi & wawancara AI 4-in-1 (Warm-up, Interview, Live Dub, Full Assist) dengan ringkasan CV & Kokoro TTS.',
            svg: '/images/apps/atlas-copilot-banner.svg',
            png: '/images/apps/atlas-copilot-banner.png',
        },
    };
    const toOgRasterUrl = (rawUrl, origin = '') => {
        if (!rawUrl || typeof rawUrl !== 'string') return null;
        const trimmed = rawUrl.trim();
        const lowerNoQuery = trimmed.split('?')[0].toLowerCase();
        if (!trimmed || lowerNoQuery.startsWith('data:')) return null;
        const normalized = lowerNoQuery.endsWith('-banner.svg')
            ? trimmed.replace(/-banner\.svg(\?.*)?$/i, '-banner.png$1')
            : trimmed;
        if (normalized.split('?')[0].toLowerCase().endsWith('.svg')) return null;
        if (/^https?:\/\//i.test(normalized)) return normalized;
        if (!origin) return normalized.startsWith('/') ? normalized : `/${normalized}`;
        return `${origin}${normalized.startsWith('/') ? '' : '/'}${normalized}`;
    };
    const normalizeActivityCatalogItem = (item, count) => {
        if (!item) return item;
        const developer = item.developer === 'Anticeil Native' ? 'Anticeil Official' : item.developer;
        const builtin = BUILTIN_ACTIVITY_META[item.id];
        const bannerImage = (builtin && (!item.bannerImage || String(item.bannerImage).includes('unsplash.com')))
            ? builtin.svg
            : item.bannerImage;
        const ogImage = toOgRasterUrl(bannerImage || item.logoUrl || builtin?.png) || undefined;
        return { ...item, developer, bannerImage, ogImage, colonyCount: count, serverCount: `${count} Colony` };
    };
    const getActivitiesCatalogHandler = async (req, reply) => {
        const list = await kvGet('community_activities_catalog', []);
        const colonies = await kvGet('community_colonies', []);
        const enriched = (Array.isArray(list) ? list : []).map(item => {
            const count = Array.isArray(colonies)
                ? colonies.filter(c => Array.isArray(c && c.installedApps) && c.installedApps.some(ia => ia && ia.id === item.id)).length
                : 0;
            return normalizeActivityCatalogItem(item, count);
        });
        return reply.send(enriched);
    };
    const getActivityCatalogByIdHandler = async (req, reply) => {
        const { id } = req.params || {};
        const list = await kvGet('community_activities_catalog', []);
        const item = (Array.isArray(list) ? list : []).find(a => a.id === id);
        const count = await countAppColoniesFromKv(id);
        if (!item) {
            const builtin = BUILTIN_ACTIVITY_META[id];
            return reply.send({
                id,
                ...(builtin ? { bannerImage: builtin.svg, ogImage: builtin.png } : {}),
                colonyCount: count,
                serverCount: `${count} Colony`,
            });
        }
        return reply.send(normalizeActivityCatalogItem(item, count));
    };
    let cachedIndexHtml = null;
    let cachedIndexHtmlAt = 0;
    const escapeHtmlAttr = (str) => String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const buildFallbackOgHtml = (origin) => [
        '<!doctype html>',
        '<html lang="en"><head>',
        '<meta charset="UTF-8" />',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        '<title>Anticeil Chat</title>',
        '<meta name="description" content="Low-latency messaging, WebRTC voice/video, and embedded activities." />',
        '<meta property="og:type" content="website" />',
        '<meta property="og:site_name" content="Anticeil Chat" />',
        `<meta property="og:url" content="${escapeHtmlAttr(origin)}/" />`,
        '<meta property="og:title" content="Anticeil Chat" />',
        '<meta property="og:description" content="Low-latency messaging, WebRTC voice/video, and embedded activities." />',
        `<meta property="og:image" content="${escapeHtmlAttr(origin)}/og-image.png?v=20261202" />`,
        '<meta property="og:image:width" content="1200" />',
        '<meta property="og:image:height" content="630" />',
        '<meta property="og:image:alt" content="Anticeil Chat" />',
        '<meta name="twitter:card" content="summary_large_image" />',
        '<meta name="twitter:title" content="Anticeil Chat" />',
        '<meta name="twitter:description" content="Low-latency messaging, WebRTC voice/video, and embedded activities." />',
        `<meta name="twitter:image" content="${escapeHtmlAttr(origin)}/og-image.png?v=20261202" />`,
        '</head><body><div id="root"></div></body></html>',
    ].join('\n');
    const loadFrontendIndexHtml = async (req, origin) => {
        const now = Date.now();
        if (cachedIndexHtml && now - cachedIndexHtmlAt < 30_000) {
            return cachedIndexHtml;
        }
        const diskCandidates = [
            path.resolve(__dirname, '../../../../dist/index.html'),
            path.resolve(process.cwd(), 'dist/index.html'),
        ];
        for (const p of diskCandidates) {
            try {
                if (fs.existsSync(p)) {
                    const html = fs.readFileSync(p, 'utf8');
                    if (html && html.includes('<html') && html.includes('<title')) {
                        cachedIndexHtml = html;
                        cachedIndexHtmlAt = now;
                        return html;
                    }
                }
            } catch { /* ignore */ }
        }
        const allowOriginFetch = req.headers['x-og-template-fetch'] !== '1' && env.isAllowedOrigin(origin);
        const urlCandidates = [
            process.env.FRONTEND_INTERNAL_URL ? `${String(process.env.FRONTEND_INTERNAL_URL).replace(/\/$/, '')}/index.html` : null,
            'http://chat:3005/index.html',
            'http://anticeil_chat_dev:3005/index.html',
            allowOriginFetch ? `${origin}/index.html` : null,
        ].filter(Boolean);
        for (const target of urlCandidates) {
            try {
                const res = await fetch(target, {
                    headers: { Accept: 'text/html', 'x-og-template-fetch': '1' },
                    signal: AbortSignal.timeout(1500),
                });
                if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
                    const html = await res.text();
                    if (html && html.includes('<html') && html.includes('/assets/')) {
                        cachedIndexHtml = html;
                        cachedIndexHtmlAt = now;
                        return html;
                    }
                }
            } catch { /* try next candidate */ }
        }
        return buildFallbackOgHtml(origin);
    };
    const resolveOgAppMeta = async (appId, origin) => {
        const cleanId = String(appId || '').trim();
        if (!cleanId) return null;
        const builtin = BUILTIN_ACTIVITY_META[cleanId] || null;
        const list = await kvGet('community_activities_catalog', []);
        const item = Array.isArray(list) ? list.find(a => a && a.id === cleanId) : null;
        if (item && item.title) {
            const rawImage = item.ogImage || item.bannerImage || item.logoUrl;
            const image = toOgRasterUrl(rawImage, origin)
                || (builtin ? `${origin}${builtin.png}` : `${origin}/og-image.png?v=20261202`);
            const rawTitle = String(item.title).trim();
            const title = (cleanId === 'anticeil-flow' && rawTitle === 'Anticeil Flow')
                ? builtin.title
                : (rawTitle.includes('—') ? rawTitle : `${rawTitle} — Anticeil Chat`);
            const description = String(item.tagline || item.description || builtin?.description || 'Jalankan aplikasi ini langsung di Anticeil Chat.').trim();
            return { title, description, image, alt: title };
        }
        if (builtin) {
            return {
                title: builtin.title,
                description: builtin.description,
                image: `${origin}${builtin.png}`,
                alt: builtin.title,
            };
        }
        return null;
    };
    const replaceMetaTag = (html, attr, key, value) => {
        const safeVal = escapeHtmlAttr(value);
        const reA = new RegExp(`(<meta\\b[^>]*\\b${attr}=["']${key}["'][^>]*\\bcontent=)(["'])[^"']*\\2([^>]*>)`, 'i');
        if (reA.test(html)) return html.replace(reA, (_, p1, _q, p3) => `${p1}"${safeVal}"${p3}`);
        const reB = new RegExp(`(<meta\\b[^>]*\\bcontent=)(["'])[^"']*\\2([^>]*\\b${attr}=["']${key}["'][^>]*>)`, 'i');
        if (reB.test(html)) return html.replace(reB, (_, p1, _q, p3) => `${p1}"${safeVal}"${p3}`);
        return html.replace(/<\/head>/i, `    <meta ${attr}="${key}" content="${safeVal}" />\n</head>`);
    };
    const injectOgMetaIntoHtml = (html, meta, canonicalUrl) => {
        if (!meta) return html;
        let out = html.replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtmlAttr(meta.title)}</title>`);
        out = replaceMetaTag(out, 'name', 'description', meta.description);
        out = replaceMetaTag(out, 'property', 'og:url', canonicalUrl);
        out = replaceMetaTag(out, 'property', 'og:title', meta.title);
        out = replaceMetaTag(out, 'property', 'og:description', meta.description);
        out = replaceMetaTag(out, 'property', 'og:image', meta.image);
        out = replaceMetaTag(out, 'property', 'og:image:alt', meta.alt || meta.title);
        out = replaceMetaTag(out, 'name', 'twitter:title', meta.title);
        out = replaceMetaTag(out, 'name', 'twitter:description', meta.description);
        out = replaceMetaTag(out, 'name', 'twitter:image', meta.image);
        return out;
    };
    const ogPageHandler = async (req, reply) => {
        const appId = String((req.query && (req.query.app || req.query.activity)) || '').trim();
        const rawHost = String(req.headers['x-original-host'] || req.headers['x-forwarded-host'] || req.headers.host || 'app.anticeil.com')
            .split(',')[0].trim();
        const cleanHost = /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ? rawHost : 'app.anticeil.com';
        const hdrProto = String(req.headers['x-forwarded-proto-incoming'] || req.headers['x-forwarded-proto'] || '')
            .split(',')[0].trim().toLowerCase();
        const isLocalHost = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::|$)/i.test(cleanHost);
        const proto = (hdrProto === 'https' || (!isLocalHost && /\.anticeil\.com(?::|$)/i.test(cleanHost)))
            ? 'https'
            : (hdrProto === 'http' ? 'http' : (req.protocol || 'http'));
        const candidateOrigin = `${proto}://${cleanHost}`;
        const origin = env.isAllowedOrigin(candidateOrigin) ? candidateOrigin : (env.oauthRedirectBaseUrl || 'https://app.anticeil.com');
        const rawOrigUri = String(req.headers['x-original-uri'] || '').trim();
        const safePathAndQuery = rawOrigUri.startsWith('/') ? rawOrigUri : (req.raw && req.raw.url ? req.raw.url : '/');
        const canonicalUrl = `${origin}${safePathAndQuery}`;

        const htmlTemplate = await loadFrontendIndexHtml(req, origin);
        if (!htmlTemplate) {
            return reply.code(503).type('text/plain; charset=utf-8').send('Frontend template unavailable');
        }
        const meta = appId ? await resolveOgAppMeta(appId, origin) : null;
        const renderedHtml = injectOgMetaIntoHtml(htmlTemplate, meta, canonicalUrl);
        return reply
            .header('Cache-Control', 'no-cache, no-store, must-revalidate')
            .type('text/html; charset=utf-8')
            .send(renderedHtml);
    };
    const createActivityCatalogHandler = async (req, reply) => {
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        const body = req.body || {};
        const { serverCount: _sc, colonyCount: _cc, ...cleanBody } = body;
        const ds = await getDb();
        const profile = (await getDbUserProfile(ds, callerId).catch(() => null)) || {};
        const creatorName = profile.name || profile.email || 'Pengembang Anticeil';
        const newApp = {
            ...cleanBody,
            id: cleanBody.id || `app_${Date.now()}`,
            developer: creatorName,
            creatorId: callerId,
            creatorEmail: profile.email || req.principal?.email || '',
            createdAt: new Date().toISOString(),
        };
        const list = await kvGet('community_activities_catalog', []);
        const updated = [newApp, ...(Array.isArray(list) ? list : []).filter(a => a.id !== newApp.id)];
        await kvSet('community_activities_catalog', updated);
        const count = await countAppColoniesFromKv(newApp.id);
        return reply.send({ ...newApp, colonyCount: count, serverCount: `${count} Colony` });
    };
    const updateActivityCatalogHandler = async (req, reply) => {
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const list = await kvGet('community_activities_catalog', []);
        const arr = Array.isArray(list) ? list : [];
        const index = arr.findIndex(a => a.id === id);
        const existing = index !== -1 ? arr[index] : null;
        const isOfficialAdmin = await isOfficialPlatformAdmin(callerId);
        const isCreator = existing && existing.creatorId && String(existing.creatorId) === callerId;
        if (!isOfficialAdmin && !isCreator) {
            return reply.status(403).send({ error: 'Akses ditolak: Hanya pemilik aplikasi atau akun resmi yang diizinkan mengedit metadata aplikasi.' });
        }
        const { userEmail: _ue, creatorId: _cid, creatorEmail: _cem, developer: _dev, serverCount: _sc, colonyCount: _cc, ...cleanBody } = body;
        const count = await countAppColoniesFromKv(id);
        if (index === -1) {
            const newApp = { ...cleanBody, id, creatorId: callerId, developer: (existing && existing.developer) || 'Pengembang Anticeil' };
            await kvSet('community_activities_catalog', [newApp, ...arr]);
            return reply.send({ ...newApp, colonyCount: count, serverCount: `${count} Colony` });
        }
        const updatedApp = { ...arr[index], ...cleanBody, id };
        arr[index] = updatedApp;
        await kvSet('community_activities_catalog', arr);
        return reply.send({ ...updatedApp, colonyCount: count, serverCount: `${count} Colony` });
    };
    const deleteActivityCatalogHandler = async (req, reply) => {
        const callerId = requireAuth(req, reply);
        if (!callerId) return;
        const { id } = req.params || {};
        const list = await kvGet('community_activities_catalog', []);
        const arr = Array.isArray(list) ? list : [];
        const existing = arr.find(a => a.id === id);
        const isOfficialAdmin = await isOfficialPlatformAdmin(callerId);
        const isCreator = existing && existing.creatorId && String(existing.creatorId) === callerId;
        if (!isOfficialAdmin && !isCreator) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses ditolak.' });
        }
        await kvSet('community_activities_catalog', arr.filter(a => a.id !== id));
        return reply.send({ success: true, id });
    };

    // --- COLONY SSO AUTO-JOIN HANDLER ---
    const ssoAutoJoinHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const ds = await getDb();
        const profile = await getDbUserProfile(ds, userId).catch(() => null);
        const verifiedEmail = String(profile?.email || req.principal?.email || '').trim();
        if (!verifiedEmail || !verifiedEmail.includes('@')) {
            return reply.send({ success: false, joinedColonies: [] });
        }
        const joinedColonies = await runEnterpriseDomainCapture(userId, verifiedEmail);
        return reply.send({ success: true, joinedColonies });
    };

    // --- AI COMMAND CENTER SESSIONS HANDLERS ---
    const getAiSessionsHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const sessions = await kvGet(`ai_sessions_${userId}`, []);
        return reply.send(sessions);
    };
    const createAiSessionHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await kvGet(key, []);
        const updated = [body, ...sessions.filter(s => s.id !== body.id)];
        await kvSet(key, updated);
        return reply.send(body);
    };
    const updateAiSessionHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, ...body } : s);
        await kvSet(key, updated);
        return reply.send({ success: true, id });
    };
    const updateAiSessionMessagesHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, messages: body.messages || [] } : s);
        await kvSet(key, updated);
        return reply.send({ success: true, id });
    };
    const pinAiSessionHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, isPinned: body.isPinned } : s);
        await kvSet(key, updated);
        return reply.send({ success: true, id });
    };
    const deleteAiSessionHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await kvGet(key, []);
        await kvSet(key, sessions.filter(s => s.id !== id));
        return reply.send({ success: true, id });
    };
    const deleteAiSessionMessagesHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { id } = req.params || {};
        const key = `ai_sessions_${userId}`;
        const sessions = await kvGet(key, []);
        const updated = sessions.map(s => s.id === id ? { ...s, messages: [] } : s);
        await kvSet(key, updated);
        return reply.send({ success: true, id });
    };

    // --- GAMIFICATION QUESTS SYSTEM (F2P Dew Economy) ---
    const INITIAL_QUESTS = [];

    const getQuestsHandler = async (req, reply) => {
        const userId = getReqUserId(req) || 'guest';
        const deletedIds = await kvGet('community_quests_deleted_ids', []);
        const rawList = await kvGet('community_quests_list', []);
        const questList = rawList.filter((q) => !deletedIds.includes(q.id));
        if (questList.length !== rawList.length) {
            await kvSet('community_quests_list', questList);
        }
        const userQuestsState = await kvGet(`community_quests_user_${userId}`, {});

        const quests = questList.map((q) => {
            const state = userQuestsState[q.id] || {};
            const status = state.status || 'available';
            const progress = state.progress || 0;
            return {
                ...q,
                status,
                progress,
                acceptedAt: state.acceptedAt || null,
                claimedAt: state.claimedAt || null,
            };
        });
        return reply.send(quests);
    };

    const createQuestHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const body = req.body || {};
        const newQuest = {
            id: body.id || `quest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: body.title || 'Misi Komunitas Baru',
            subtitle: body.subtitle || 'Selesaikan misi untuk mendapatkan Dew gratis.',
            category: body.category || 'activity',
            promoter: body.promoter || 'Anticeil Community',
            coverUrl: body.coverUrl || 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800&auto=format&fit=crop&q=80',
            badge: body.badge || 'Misi Baru',
            rewardDew: Number(body.rewardDew) || 50,
            rewardIcon: '💧',
            target: Number(body.target) || 1,
            unit: body.unit || 'kali',
            actionLabel: body.actionLabel || 'Luncurkan',
            appId: body.appId || 'chat',
            endsAt: body.endsAt || '2026-12-31T23:59:59Z',
            status: 'available',
            progress: 0,
            createdAt: new Date().toISOString(),
        };

        const deletedIds = await kvGet('community_quests_deleted_ids', []);
        if (deletedIds.includes(newQuest.id)) {
            await kvSet('community_quests_deleted_ids', deletedIds.filter((d) => d !== newQuest.id));
        }

        const currentList = await kvGet('community_quests_list', INITIAL_QUESTS);
        const updated = [newQuest, ...currentList.filter((q) => q.id !== newQuest.id && !deletedIds.includes(q.id))];
        await kvSet('community_quests_list', updated);

        return reply.send({
            success: true,
            message: `Quest "${newQuest.title}" berhasil ditambahkan! 🎯`,
            quest: newQuest,
            quests: updated,
        });
    };

    const updateQuestHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const body = req.body || {};
        const currentList = await kvGet('community_quests_list', INITIAL_QUESTS);
        const index = currentList.findIndex((q) => q.id === id);

        if (index === -1) {
            return reply.send({ success: false, message: 'Quest tidak ditemukan.' });
        }

        const updatedQuest = {
            ...currentList[index],
            ...body,
            id,
            rewardDew: body.rewardDew !== undefined ? Number(body.rewardDew) : currentList[index].rewardDew,
            target: body.target !== undefined ? Number(body.target) : currentList[index].target,
        };
        currentList[index] = updatedQuest;
        await kvSet('community_quests_list', currentList);

        return reply.send({
            success: true,
            message: `Quest "${updatedQuest.title}" berhasil diperbarui! ✨`,
            quest: updatedQuest,
        });
    };

    const deleteQuestHandler = async (req, reply) => {
        const adminId = await requireOfficialAdmin(req, reply);
        if (!adminId) return;
        const { id } = req.params || {};
        const deletedIds = await kvGet('community_quests_deleted_ids', []);
        if (!deletedIds.includes(id)) {
            deletedIds.push(id);
            await kvSet('community_quests_deleted_ids', deletedIds);
        }

        const currentList = await kvGet('community_quests_list', INITIAL_QUESTS);
        const updated = currentList.filter((q) => q.id !== id && !deletedIds.includes(q.id));
        await kvSet('community_quests_list', updated);

        return reply.send({
            success: true,
            message: 'Quest berhasil dihapus dari daftar!',
            deletedId: id,
            quests: updated,
        });
    };

    const acceptQuestHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { questId } = req.body || {};

        const questList = await kvGet('community_quests_list', INITIAL_QUESTS);
        const target = questList.find((q) => q.id === questId);
        if (!target) {
            return reply.send({ success: false, message: 'Quest tidak ditemukan.' });
        }

        const stateKey = `community_quests_user_${userId}`;
        const userQuestsState = await kvGet(stateKey, {});
        const existing = userQuestsState[questId] || {};

        if (existing.status === 'claimed') {
            return reply.send({ success: false, message: 'Quest ini sudah Anda klaim sebelumnya.' });
        }

        userQuestsState[questId] = {
            ...existing,
            status: existing.status === 'completed' ? 'completed' : 'in_progress',
            progress: existing.progress || 0,
            acceptedAt: existing.acceptedAt || new Date().toISOString(),
        };

        await kvSet(stateKey, userQuestsState);
        return reply.send({
            success: true,
            message: `Quest "${target.title}" berhasil diterima! Selesaikan untuk mendapatkan ${target.rewardDew} Dew. 🎯`,
            quest: { ...target, ...userQuestsState[questId] },
        });
    };

    const progressQuestHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { questId, amount = 1 } = req.body || {};
        const stepAmount = Math.max(1, Math.min(5, Math.round(Number(amount) || 1)));

        const questList = await kvGet('community_quests_list', INITIAL_QUESTS);
        const target = questList.find((q) => q.id === questId);
        if (!target) {
            return reply.send({ success: false, message: 'Quest tidak ditemukan.' });
        }

        const stateKey = `community_quests_user_${userId}`;
        const userQuestsState = await kvGet(stateKey, {});
        const existing = userQuestsState[questId];
        if (!existing || existing.status === 'available') {
            return reply.status(400).send({ success: false, message: 'Terima misi terlebih dahulu sebelum mencatat progres.' });
        }

        if (existing.status === 'claimed') {
            return reply.send({ success: false, message: 'Quest ini sudah diklaim.' });
        }

        const newProgress = Math.min(target.target, (existing.progress || 0) + stepAmount);
        const newStatus = newProgress >= target.target ? 'completed' : 'in_progress';

        userQuestsState[questId] = {
            ...existing,
            status: newStatus,
            progress: newProgress,
            completedAt: newStatus === 'completed' ? (existing.completedAt || new Date().toISOString()) : null,
        };

        await kvSet(stateKey, userQuestsState);
        return reply.send({
            success: true,
            message: newStatus === 'completed' ? `Selamat! Quest "${target.title}" telah selesai! Klaim Dew sekarang. 🎉` : `Progress quest "${target.title}" diperbarui.`,
            quest: { ...target, ...userQuestsState[questId] },
        });
    };

    const claimQuestHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const { questId } = req.body || {};

        return withUserEconomyLock(userId, async () => {
            const questList = await kvGet('community_quests_list', INITIAL_QUESTS);
            const target = questList.find((q) => q.id === questId);
            if (!target) {
                return reply.status(404).send({ success: false, message: 'Quest tidak ditemukan.' });
            }

            const stateKey = `community_quests_user_${userId}`;
            const userQuestsState = await kvGet(stateKey, {});
            const existing = userQuestsState[questId] || {};

            if (existing.status === 'claimed') {
                return reply.status(409).send({ success: false, message: 'Hadiah quest ini sudah pernah diklaim.' });
            }
            if (existing.status !== 'completed') {
                return reply.status(400).send({ success: false, message: 'Selesaikan quest hingga 100% sebelum mengklaim Dew.' });
            }

            // Set claimed
            userQuestsState[questId] = {
                ...existing,
                status: 'claimed',
                progress: target.target,
                claimedAt: new Date().toISOString(),
            };
            await kvSet(stateKey, userQuestsState);

            // Increase Seasonal Dew Balance (Toko Dew personal only, resets quarterly)
            const newBalance = await creditSeasonalDew(userId, target.rewardDew);

            // Save into claimed history
            const claimedKey = `community_quests_claimed_${userId}`;
            const claimedHistory = await kvGet(claimedKey, []);
            const claimedRecord = {
                ...target,
                claimedAt: new Date().toISOString(),
            };
            await kvSet(claimedKey, [claimedRecord, ...claimedHistory.filter((c) => c.id !== questId)]);

            return reply.send({
                success: true,
                message: `Selamat! Anda berhasil mengklaim +${target.rewardDew} Dew Musiman (${newBalance.seasonLabel}) dari quest "${target.title}"! 💧🎉`,
                rewardDew: target.rewardDew,
                newBalance,
                quest: { ...target, ...userQuestsState[questId] },
            });
        });
    };

    const getClaimedQuestsHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const list = await kvGet(`community_quests_claimed_${userId}`, []);
        return reply.send(list);
    };

    // --- REGISTER ROUTE ALIASES (Supports /v1/community/*, /v1/messages/*, and /v1/colony/*) ---
    const routePrefixes = ['/v1/community', '/v1/messages', '/v1/colony', '/api/v1/community', '/api/v1/messages', '/api/v1/colony'];
    for (const prefix of routePrefixes) {
        // Zero-Quota YouTube Search & Trending
        app.get(`${prefix}/youtube/search`, getYouTubeSearchHandler);

        // Channels
        app.get(`${prefix}/channels`, getChannelsHandler);
        app.post(`${prefix}/channels`, createChannelHandler);
        app.put(`${prefix}/channels/:id`, updateChannelHandler);
        app.delete(`${prefix}/channels/:id`, deleteChannelHandler);
        app.post(`${prefix}/channels/:channelId/livekit-token`, async (req, reply) => {
            const callerId = getReqUserId(req);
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
            const dsLk = await getDb();
            const modCtxLk = buildModerationCtx(dsLk);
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
        app.get(`${prefix}/channels/:channelId/permissions`, getChannelPermissionsHandler);
        app.put(`${prefix}/channels/:channelId/permissions/:targetId`, updateChannelPermissionHandler);
        app.delete(`${prefix}/channels/:channelId/permissions/:targetId`, deleteChannelPermissionHandler);

        // Threads (For Forum Channels)
        app.get(`${prefix}/channels/:channelId/threads`, getThreadsHandler);
        app.post(`${prefix}/channels/:channelId/threads`, createThreadHandler);
        app.get(`${prefix}/threads/:threadId/messages`, getThreadMessagesHandler);
        app.post(`${prefix}/threads/:threadId/messages`, sendThreadMessageHandler);

        // Messages
        app.get(`${prefix}/channels/:channelId/messages`, getMessagesHandler);
        app.post(`${prefix}/channels/:channelId/messages`, createMessageHandler);
        app.delete(`${prefix}/channels/:channelId/messages`, clearDmHistoryHandler);
        app.post(`${prefix}/channels/:channelId/read`, markChannelReadHandler);
        app.get(`${prefix}/unread-counts`, getUnreadCountsHandler);
        app.delete(`${prefix}/messages/:id`, deleteMessageHandler);
        app.post(`${prefix}/messages/:id/reactions`, toggleReactionHandler);

        // Channel & Colony Notifications & Pins
        app.get(`${prefix}/channels/:channelId/notifications`, getChannelNotificationsHandler);
        app.put(`${prefix}/channels/:channelId/notifications`, updateChannelNotificationsHandler);
        app.get(`${prefix}/colonies/:hubId/notifications`, getColonyNotificationsHandler);
        app.put(`${prefix}/colonies/:hubId/notifications`, updateColonyNotificationsHandler);
        app.get(`${prefix}/hubs/:hubId/notifications`, getColonyNotificationsHandler);
        app.put(`${prefix}/hubs/:hubId/notifications`, updateColonyNotificationsHandler);
        app.get(`${prefix}/channels/:channelId/pins`, getPinsHandler);
        app.post(`${prefix}/channels/:channelId/pins`, togglePinHandler);
        app.delete(`${prefix}/channels/:channelId/pins/:messageId`, togglePinHandler);
        app.post(`${prefix}/messages/:id/pin`, togglePinHandler);
        app.post(`${prefix}/messages/:id/claim-gift`, claimGiftHandler);

        // Members & User Search
        app.get(`${prefix}/members`, getMembersHandler);
        app.get(`${prefix}/users/search`, searchUsersHandler);

        // Hub Stickers, Emojis, & Sounds
        app.get(`${prefix}/hubs/:hubId/stickers`, getHubStickersHandler);
        app.post(`${prefix}/hubs/:hubId/stickers`, createHubStickerHandler);
        app.put(`${prefix}/hubs/:hubId/stickers/:stickerId`, updateHubStickerHandler);
        app.delete(`${prefix}/hubs/:hubId/stickers/:stickerId`, deleteHubStickerHandler);
        app.get(`${prefix}/emojis/usable`, getUsableEmojisHandler);
        app.get(`${prefix}/colonies/emojis/usable`, getUsableEmojisHandler);
        app.get(`${prefix}/users/me/emojis`, getUsableEmojisHandler);
        app.get(`${prefix}/hubs/:hubId/emojis`, getHubEmojisHandler);
        app.post(`${prefix}/hubs/:hubId/emojis`, createHubEmojiHandler);
        app.put(`${prefix}/hubs/:hubId/emojis/:emojiId`, updateHubEmojiHandler);
        app.delete(`${prefix}/hubs/:hubId/emojis/:emojiId`, deleteHubEmojiHandler);
        app.get(`${prefix}/hubs/:hubId/sounds`, getHubSoundsHandler);
        app.post(`${prefix}/hubs/:hubId/sounds`, createHubSoundHandler);
        app.put(`${prefix}/hubs/:hubId/sounds/:soundId`, updateHubSoundHandler);
        app.delete(`${prefix}/hubs/:hubId/sounds/:soundId`, deleteHubSoundHandler);
        app.post(`${prefix}/hubs/:hubId/sounds/:soundId/play`, playHubSoundHandler);
        app.post(`${prefix}/hubs/:hubId/soundboard/play`, playHubSoundHandler);

        // GIFs Live Search & Trending
        app.get(`${prefix}/gifs/search`, searchGifsHandler);
        app.get(`${prefix}/gifs/trending`, searchGifsHandler);

        // Hubs (Servers) & Server Features
        app.get(`${prefix}/hubs`, getHubsHandler);
        app.post(`${prefix}/hubs`, createHubHandler);
        app.put(`${prefix}/hubs/:id`, updateHubHandler);
        app.delete(`${prefix}/hubs/:id`, deleteHubHandler);
        app.post(`${prefix}/hubs/:id/leave`, leaveHubHandler);
        app.post(`${prefix}/hubs/:id/boost`, boostHubHandler);
        app.get(`${prefix}/hubs/:id/boosts/status`, getHubBoostStatusHandler);

        // Hub Members, Roles, Invites, Bans, Audit Log, Stats
        app.put(`${prefix}/hubs/:hubId/members/:userId/role`, updateMemberRoleHandler);
        app.delete(`${prefix}/hubs/:hubId/members/:userId`, kickMemberHandler);
        app.get(`${prefix}/hubs/:hubId/roles`, getRolesHandler);
        app.post(`${prefix}/hubs/:hubId/roles`, createRoleHandler);
        app.put(`${prefix}/hubs/:hubId/roles/:roleId`, updateRoleHandler);
        app.delete(`${prefix}/hubs/:hubId/roles/:roleId`, deleteRoleHandler);
        app.get(`${prefix}/invites/:code`, resolveInviteHandler);
        app.get(`${prefix}/hubs/:hubId/invites`, getInvitesHandler);
        app.post(`${prefix}/hubs/:hubId/invites`, createInviteHandler);
        app.post(`${prefix}/hubs/:hubId/invites/primary/regenerate`, regeneratePrimaryInviteHandler);
        app.delete(`${prefix}/hubs/:hubId/invites/:inviteId`, deleteInviteHandler);
        app.get(`${prefix}/hubs/:hubId/bans`, getBansHandler);
        app.post(`${prefix}/hubs/:hubId/bans`, createBanHandler);
        app.delete(`${prefix}/hubs/:hubId/bans/:userId`, deleteBanHandler);
        app.get(`${prefix}/hubs/:hubId/audit-log`, getAuditLogHandler);
        app.get(`${prefix}/hubs/:hubId/audit-logs`, getAuditLogHandler);
        app.get(`${prefix}/hubs/:hubId/stats`, getStatsHandler);
        app.get(`${prefix}/hubs/:hubId/insights`, getInsightsHandler);

        // Friends & Requests
        app.get(`${prefix}/friends`, getFriendsHandler);
        app.get(`${prefix}/friends/requests`, getFriendRequestsHandler);
        app.post(`${prefix}/friends/request`, sendFriendRequestHandler);
        app.post(`${prefix}/friends/request/:id/accept`, acceptFriendRequestHandler);
        app.post(`${prefix}/friends/request/:id/ignore`, ignoreFriendRequestHandler);
        app.delete(`${prefix}/friends/:friendId`, deleteFriendHandler);
        app.get(`${prefix}/users/blocked`, getBlockedUsersHandler);
        app.post(`${prefix}/users/block`, blockUserHandler);
        app.delete(`${prefix}/users/block/:targetUserId`, unblockUserHandler);

        // Server Invitations (Fullstack database pending server invites)
        app.get(`${prefix}/server-invitations`, getServerInvitationsHandler);
        app.post(`${prefix}/hubs/:hubId/invite-user`, inviteUserToHubHandler);
        app.post(`${prefix}/server-invitations/:id/accept`, acceptServerInvitationHandler);
        app.post(`${prefix}/server-invitations/:id/reject`, rejectServerInvitationHandler);

        // Message Requests
        app.get(`${prefix}/message-requests`, getMessageRequestsHandler);
        app.post(`${prefix}/message-requests`, createMessageRequestHandler);
        app.post(`${prefix}/message-requests/:id/accept`, acceptMessageRequestHandler);
        app.post(`${prefix}/message-requests/:id/ignore`, ignoreMessageRequestHandler);
        app.post(`${prefix}/message-requests/:id/spam`, spamMessageRequestHandler);

        // ── 100% Unified Colony API Endpoints ─────────────────────────────────
        app.get(`${prefix}/colonies`, getHubsHandler);
        app.post(`${prefix}/colonies`, createHubHandler);
        app.post(`${prefix}/colonies/join`, joinColonyHandler);
        app.post(`${prefix}/colonies/reset-all`, resetAllColoniesHandler);
        app.get(`${prefix}/colonies/:hubId/members`, getColonyMembersHandler);
        app.put(`${prefix}/colonies/:id`, updateHubHandler);
        app.delete(`${prefix}/colonies/:id`, deleteHubHandler);
        app.post(`${prefix}/colonies/:id/leave`, leaveHubHandler);
        app.post(`${prefix}/colonies/:id/boost`, boostHubHandler);
        app.post(`${prefix}/colonies/:id/engagement/test-system-message`, testEngagementSystemMessageHandler);
        app.post(`${prefix}/hubs/:id/engagement/test-system-message`, testEngagementSystemMessageHandler);
        app.get(`${prefix}/colonies/:id/boosts/status`, getHubBoostStatusHandler);
        app.get(`${prefix}/colonies/:hubId/stickers`, getHubStickersHandler);
        app.post(`${prefix}/colonies/:hubId/stickers`, createHubStickerHandler);
        app.put(`${prefix}/colonies/:hubId/stickers/:stickerId`, updateHubStickerHandler);
        app.delete(`${prefix}/colonies/:hubId/stickers/:stickerId`, deleteHubStickerHandler);
        app.get(`${prefix}/colonies/:hubId/emojis`, getHubEmojisHandler);
        app.post(`${prefix}/colonies/:hubId/emojis`, createHubEmojiHandler);
        app.put(`${prefix}/colonies/:hubId/emojis/:emojiId`, updateHubEmojiHandler);
        app.delete(`${prefix}/colonies/:hubId/emojis/:emojiId`, deleteHubEmojiHandler);
        app.get(`${prefix}/colonies/:hubId/sounds`, getHubSoundsHandler);
        app.post(`${prefix}/colonies/:hubId/sounds`, createHubSoundHandler);
        app.put(`${prefix}/colonies/:hubId/sounds/:soundId`, updateHubSoundHandler);
        app.delete(`${prefix}/colonies/:hubId/sounds/:soundId`, deleteHubSoundHandler);
        app.post(`${prefix}/colonies/:hubId/sounds/:soundId/play`, playHubSoundHandler);
        app.post(`${prefix}/colonies/:hubId/soundboard/play`, playHubSoundHandler);
        app.put(`${prefix}/colonies/:hubId/members/:userId/role`, updateMemberRoleHandler);
        app.delete(`${prefix}/colonies/:hubId/members/:userId`, kickMemberHandler);
        app.get(`${prefix}/colonies/:hubId/timeouts`, getTimeoutsHandler);
        app.post(`${prefix}/colonies/:hubId/members/:userId/timeout`, timeoutMemberHandler);
        app.delete(`${prefix}/colonies/:hubId/members/:userId/timeout`, removeTimeoutHandler);
        app.get(`${prefix}/colonies/:hubId/roles`, getRolesHandler);
        app.post(`${prefix}/colonies/:hubId/roles`, createRoleHandler);
        app.put(`${prefix}/colonies/:hubId/roles/:roleId`, updateRoleHandler);
        app.delete(`${prefix}/colonies/:hubId/roles/:roleId`, deleteRoleHandler);
        app.get(`${prefix}/colonies/:hubId/invites`, getInvitesHandler);
        app.post(`${prefix}/colonies/:hubId/invites`, createInviteHandler);
        app.post(`${prefix}/colonies/:hubId/invites/primary/regenerate`, regeneratePrimaryInviteHandler);
        app.delete(`${prefix}/colonies/:hubId/invites/:inviteId`, deleteInviteHandler);
        app.get(`${prefix}/colonies/:hubId/bans`, getBansHandler);
        app.post(`${prefix}/colonies/:hubId/bans`, createBanHandler);
        app.delete(`${prefix}/colonies/:hubId/bans/:userId`, deleteBanHandler);
        app.get(`${prefix}/colonies/:hubId/audit-log`, getAuditLogHandler);
        app.get(`${prefix}/colonies/:hubId/audit-logs`, getAuditLogHandler);
        app.get(`${prefix}/colonies/:hubId/stats`, getStatsHandler);
        app.get(`${prefix}/colonies/:hubId/insights`, getInsightsHandler);
        app.get(`${prefix}/colonies/discover`, getDiscoverColoniesHandler);
        app.get(`${prefix}/hubs/discover`, getDiscoverColoniesHandler);
        app.get(`${prefix}/colonies/:colonyId/webhooks`, getColonyWebhooksHandler);
        app.post(`${prefix}/colonies/:colonyId/webhooks`, createColonyWebhookHandler);
        app.put(`${prefix}/colonies/:colonyId/webhooks/:webhookId`, updateColonyWebhookHandler);
        app.post(`${prefix}/colonies/:colonyId/webhooks/:webhookId/regenerate-token`, regenerateWebhookTokenHandler);
        app.delete(`${prefix}/colonies/:colonyId/webhooks/:webhookId`, deleteColonyWebhookHandler);
        app.get(`${prefix}/hubs/:colonyId/webhooks`, getColonyWebhooksHandler);
        app.post(`${prefix}/hubs/:colonyId/webhooks`, createColonyWebhookHandler);
        app.put(`${prefix}/hubs/:colonyId/webhooks/:webhookId`, updateColonyWebhookHandler);
        app.post(`${prefix}/hubs/:colonyId/webhooks/:webhookId/regenerate-token`, regenerateWebhookTokenHandler);
        app.delete(`${prefix}/hubs/:colonyId/webhooks/:webhookId`, deleteColonyWebhookHandler);
        app.put(`${prefix}/colonies/:hubId/integrations/:provider`, putCreatorIntegrationHandler);
        app.post(`${prefix}/colonies/:hubId/integrations/:provider/sync`, syncCreatorIntegrationHandler);
        app.post(`${prefix}/colonies/:hubId/integrations/:provider/announce-test`, announceCreatorLiveTestHandler);
        app.delete(`${prefix}/colonies/:hubId/integrations/:provider`, deleteCreatorIntegrationHandler);
        app.put(`${prefix}/hubs/:hubId/integrations/:provider`, putCreatorIntegrationHandler);
        app.post(`${prefix}/hubs/:hubId/integrations/:provider/sync`, syncCreatorIntegrationHandler);
        app.post(`${prefix}/hubs/:hubId/integrations/:provider/announce-test`, announceCreatorLiveTestHandler);
        app.delete(`${prefix}/hubs/:hubId/integrations/:provider`, deleteCreatorIntegrationHandler);
        app.get(`${prefix}/colonies/:hubId/onboarding`, getHubOnboardingHandler);
        app.put(`${prefix}/colonies/:hubId/onboarding`, updateHubOnboardingHandler);
        app.post(`${prefix}/colonies/:hubId/onboarding/complete`, completeHubOnboardingHandler);
        app.get(`${prefix}/hubs/:hubId/onboarding`, getHubOnboardingHandler);
        app.put(`${prefix}/hubs/:hubId/onboarding`, updateHubOnboardingHandler);
        app.post(`${prefix}/hubs/:hubId/onboarding/complete`, completeHubOnboardingHandler);
        app.get(`${prefix}/templates/:code`, getTemplateHandler);
        app.post(`${prefix}/templates/:code/use`, useTemplateHandler);
        app.post(`${prefix}/colonies/:hubId/template`, createOrSyncTemplateHandler);
        app.delete(`${prefix}/colonies/:hubId/template`, deleteTemplateHandler);
        app.post(`${prefix}/hubs/:hubId/template`, createOrSyncTemplateHandler);
        app.delete(`${prefix}/hubs/:hubId/template`, deleteTemplateHandler);
        app.get(`${prefix}/colonies/:hubId/safety`, getHubSafetyHandler);
        app.put(`${prefix}/colonies/:hubId/safety`, updateHubSafetyHandler);
        app.post(`${prefix}/colonies/:hubId/safety/test`, testAutoModHandler);
        app.get(`${prefix}/colonies/:hubId/safety/incidents`, getHubSafetyIncidentsHandler);
        app.get(`${prefix}/hubs/:hubId/safety`, getHubSafetyHandler);
        app.put(`${prefix}/hubs/:hubId/safety`, updateHubSafetyHandler);
        app.post(`${prefix}/hubs/:hubId/safety/test`, testAutoModHandler);
        app.get(`${prefix}/hubs/:hubId/safety/incidents`, getHubSafetyIncidentsHandler);
        app.get(`${prefix}/colonies/:hubId/tag`, getHubTagHandler);
        app.put(`${prefix}/colonies/:hubId/tag`, updateHubTagHandler);
        app.get(`${prefix}/hubs/:hubId/tag`, getHubTagHandler);
        app.put(`${prefix}/hubs/:hubId/tag`, updateHubTagHandler);
        app.get(`${prefix}/colonies/:hubId/access`, getHubAccessHandler);
        app.put(`${prefix}/colonies/:hubId/access`, updateHubAccessHandler);
        app.get(`${prefix}/hubs/:hubId/access`, getHubAccessHandler);
        app.put(`${prefix}/hubs/:hubId/access`, updateHubAccessHandler);
        app.get(`${prefix}/colonies/:hubId/applications`, getHubApplicationsHandler);
        app.post(`${prefix}/colonies/:hubId/applications`, createHubApplicationHandler);
        app.post(`${prefix}/colonies/:hubId/applications/:appId/approve`, approveHubApplicationHandler);
        app.post(`${prefix}/colonies/:hubId/applications/:appId/reject`, rejectHubApplicationHandler);
        app.get(`${prefix}/hubs/:hubId/applications`, getHubApplicationsHandler);
        app.post(`${prefix}/hubs/:hubId/applications`, createHubApplicationHandler);
        app.post(`${prefix}/hubs/:hubId/applications/:appId/approve`, approveHubApplicationHandler);
        app.post(`${prefix}/hubs/:hubId/applications/:appId/reject`, rejectHubApplicationHandler);
        app.get(`${prefix}/colony-invitations`, getServerInvitationsHandler);
        app.post(`${prefix}/colonies/:hubId/invite-user`, inviteUserToHubHandler);
        app.post(`${prefix}/colony-invitations/:id/accept`, acceptServerInvitationHandler);
        app.post(`${prefix}/colony-invitations/:id/reject`, rejectServerInvitationHandler);

        // Colony Apps & Bot Ecosystem
        app.get(`${prefix}/colonies/:hubId/apps`, getColonyAppsHandler);
        app.post(`${prefix}/colonies/:hubId/apps/:appId/install`, installColonyAppHandler);
        app.delete(`${prefix}/colonies/:hubId/apps/:appId`, uninstallColonyAppHandler);
        app.put(`${prefix}/colonies/:hubId/apps/:appId/permissions`, updateColonyAppPermissionsHandler);
        app.get(`${prefix}/hubs/:hubId/apps`, getColonyAppsHandler);
        app.post(`${prefix}/hubs/:hubId/apps/:appId/install`, installColonyAppHandler);
        app.delete(`${prefix}/hubs/:hubId/apps/:appId`, uninstallColonyAppHandler);
        app.put(`${prefix}/hubs/:hubId/apps/:appId/permissions`, updateColonyAppPermissionsHandler);

        // Notifications
        app.get(`${prefix}/notifications`, getNotificationsHandler);
        app.put(`${prefix}/notifications/:id/read`, markNotificationReadHandler);
        app.put(`${prefix}/notifications/read-all`, markAllNotificationsReadHandler);
        app.post(`${prefix}/notifications`, createNotificationHandler);
        app.post(`${prefix}/notifications/activity`, emitNotificationActivityHandler);

        // Calendar Events
        app.get(`${prefix}/calendar/events`, getCalendarEventsHandler);
        app.post(`${prefix}/calendar/events`, createCalendarEventHandler);
        app.put(`${prefix}/calendar/events/:id`, updateCalendarEventHandler);
        app.delete(`${prefix}/calendar/events/:id`, deleteCalendarEventHandler);

        // Assignments (Kanban tasks)
        app.get(`${prefix}/assignments`, getAssignmentsHandler);
        app.post(`${prefix}/assignments`, createAssignmentHandler);
        app.put(`${prefix}/assignments/:id`, updateAssignmentHandler);
        app.delete(`${prefix}/assignments/:id`, deleteAssignmentHandler);

        // Call Logs
        app.get(`${prefix}/calls/logs`, getCallLogsHandler);
        app.post(`${prefix}/calls/logs`, createCallLogHandler);
        app.delete(`${prefix}/calls/logs/:id`, deleteCallLogHandler);

        // Voice/Video Call Room Info
        app.get(`${prefix}/channels/:channelId/call`, async (req, reply) => {
            const { channelId } = req.params;
            const room = activeCallRooms[channelId] || [];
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
        app.get(`${prefix}/webhook`, webhookDocHandler);
        app.post(`${prefix}/webhook`, botWebhookHandler);
        app.post(`${prefix}/bot/message`, botWebhookHandler);
        app.post(`${prefix}/bot`, botWebhookHandler);

        // Shop Endpoints (Fullstack Database & Cosmetics)
        app.get(`${prefix}/shop/items`, getShopItemsHandler);
        app.post(`${prefix}/shop/items`, createShopItemHandler);
        app.delete(`${prefix}/shop/items/:itemId`, deleteShopItemHandler);
        app.get(`${prefix}/shop/featured`, getShopFeaturedHandler);
        app.post(`${prefix}/shop/featured`, updateShopFeaturedHandler);
        app.get(`${prefix}/shop/balance`, getShopBalanceHandler);
        app.post(`${prefix}/shop/topup`, topupShopBalanceHandler);
        app.post(`${prefix}/shop/purchase`, purchaseShopItemHandler);
        app.get(`${prefix}/shop/inventory`, getShopInventoryHandler);
        app.get(`${prefix}/shop/wishlist`, getShopWishlistHandler);
        app.post(`${prefix}/shop/wishlist/:itemId`, toggleShopWishlistHandler);
        app.post(`${prefix}/shop/equip`, equipShopItemHandler);

        // Colony Categories
        app.get(`${prefix}/colony/categories`, getColonyCategoriesHandler);
        app.post(`${prefix}/colony/categories`, createColonyCategoryHandler);
        app.put(`${prefix}/colony/categories/:id`, updateColonyCategoryHandler);
        app.delete(`${prefix}/colony/categories/:id`, deleteColonyCategoryHandler);
        app.get(`${prefix}/categories`, getColonyCategoriesHandler);
        app.post(`${prefix}/categories`, createColonyCategoryHandler);
        app.put(`${prefix}/categories/:id`, updateColonyCategoryHandler);
        app.delete(`${prefix}/categories/:id`, deleteColonyCategoryHandler);

        // Community Apps
        app.get(`${prefix}/apps`, getCommunityAppsHandler);
        app.post(`${prefix}/apps`, createCommunityAppHandler);
        app.put(`${prefix}/apps/:id`, updateCommunityAppHandler);
        app.delete(`${prefix}/apps/:id`, deleteCommunityAppHandler);

        // Quests
        app.get(`${prefix}/quests`, getQuestsHandler);
        app.post(`${prefix}/quests`, createQuestHandler);
        app.put(`${prefix}/quests/:id`, updateQuestHandler);
        app.delete(`${prefix}/quests/:id`, deleteQuestHandler);
        app.post(`${prefix}/quests/accept`, acceptQuestHandler);
        app.post(`${prefix}/quests/progress`, progressQuestHandler);
        app.post(`${prefix}/quests/claim`, claimQuestHandler);
        app.get(`${prefix}/quests/claimed`, getClaimedQuestsHandler);
    }

    // --- USER SESSIONS & RFC 6238 TOTP 2FA HANDLERS ---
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
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const key = `user_sessions_${userId}`;
        const existing = await kvGet(key, []);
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
        await kvSet(key, updated);
        return reply.send(updated);
    };
    const deleteUserSessionHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const { id } = req.params || {};
        const key = `user_sessions_${userId}`;
        const current = await kvGet(key, []);
        const filtered = (Array.isArray(current) ? current : []).filter(s => s && s.id !== id);
        await kvSet(key, filtered);
        return reply.send({ success: true });
    };
    const revokeOtherSessionsHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const key = `user_sessions_${userId}`;
        const current = await kvGet(key, []);
        await kvSet(key, (Array.isArray(current) ? current : []).filter(s => s && s.isCurrent));
        return reply.send({ success: true });
    };
    const getTwoFactorStatusHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.send({ isEnabled: false, enabledAt: null, hasBackupCodes: false, backupCodesRemaining: 0 });
        }
        const raw = await kvGet(`user_2fa_status_${userId}`, null);
        return reply.send({
            isEnabled: Boolean(raw?.isEnabled),
            enabledAt: raw?.enabledAt || null,
            hasBackupCodes: Array.isArray(raw?.backupCodes) ? raw.backupCodes.length > 0 : Boolean(raw?.hasBackupCodes),
            backupCodesRemaining: Array.isArray(raw?.backupCodes) ? raw.backupCodes.length : Number(raw?.backupCodesRemaining || 0),
        });
    };
    const setupTwoFactorHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Silakan login terlebih dahulu untuk mengatur 2FA.' });
        }
        const body = req.body || {};
        const email = String(body.email || req.principal?.email || 'user@anticeil.com').trim().replace(/\s+/g, '');
        const secret = generateBase32Secret(16);
        const existing = await kvGet(`user_2fa_status_${userId}`, {});
        await kvSet(`user_2fa_status_${userId}`, {
            ...(existing && typeof existing === 'object' ? existing : {}),
            pendingSecret: secret,
            pendingCreatedAt: new Date().toISOString(),
        });
        const otpauthUrl = `otpauth://totp/Anticeil:${encodeURIComponent(email)}?secret=${secret}&issuer=Anticeil&algorithm=SHA1&digits=6&period=30`;
        return reply.send({ secret, otpauthUrl });
    };
    const enableTwoFactorHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const body = req.body || {};
        const existing = await kvGet(`user_2fa_status_${userId}`, {});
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
        await kvSet(`user_2fa_status_${userId}`, state);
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
        const userId = getReqUserId(req);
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
        await kvSet(`user_2fa_status_${userId}`, state);
        return reply.send({ success: true, isEnabled: false, enabledAt: null, hasBackupCodes: false, backupCodesRemaining: 0 });
    };
    const getBackupCodesHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const existing = await kvGet(`user_2fa_status_${userId}`, null);
        if (!existing?.isEnabled) {
            return reply.status(400).send({ error: 'TWO_FACTOR_NOT_ENABLED', message: '2FA belum aktif pada akun ini.' });
        }
        return reply.send({ backupCodes: Array.isArray(existing.backupCodes) ? existing.backupCodes : [] });
    };
    const regenerateBackupCodesHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ message: 'Unauthorized' });
        }
        const existing = await kvGet(`user_2fa_status_${userId}`, null);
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
        await kvSet(`user_2fa_status_${userId}`, nextState);
        return reply.send({ success: true, backupCodes, backupCodesRemaining: backupCodes.length });
    };

    async function loadUserConnectors(userId) {
        const key = `community_connectors_${userId}`;
        let list = await kvGet(key, null);
        if (!Array.isArray(list)) {
            const legacy = await kvGet(`community_connections_${userId}`, []);
            list = Array.isArray(legacy) ? legacy : [];
        }
        const oauthConn = await kvGet(`github_connector_${userId}`, null);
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
                await kvSet(key, list);
            }
        }
        return list;
    }

    const getConnectorsHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user') return reply.send([]);
        const list = await loadUserConnectors(userId);
        return reply.send(Array.isArray(list) ? list : []);
    };
    const createConnectorHandler = async (req, reply) => {
        const userId = getReqUserId(req);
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
            const oauthConn = await kvGet(`github_connector_${userId}`, null);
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
        await kvSet(key, updated);
        return reply.send(newConn);
    };
    const updateConnectorHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user') return reply.status(401).send({ message: 'Silakan masuk terlebih dahulu.' });
        const { id } = req.params || {};
        const key = `community_connectors_${userId}`;
        const list = await loadUserConnectors(userId);
        const body = req.body || {};
        const updated = (Array.isArray(list) ? list : []).map(c => (c.id === id ? { ...c, ...body } : c));
        await kvSet(key, updated);
        return reply.send({ success: true, connection: updated.find(c => c.id === id) || null });
    };
    const deleteConnectorHandler = async (req, reply) => {
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user') return reply.status(401).send({ message: 'Silakan masuk terlebih dahulu.' });
        const { id } = req.params || {};
        const key = `community_connectors_${userId}`;
        const list = await loadUserConnectors(userId);
        const target = (Array.isArray(list) ? list : []).find(c => c.id === id);
        if (target && target.platformId === 'github') {
            await kvSet(`github_connector_${userId}`, null);
        }
        await kvSet(key, (Array.isArray(list) ? list : []).filter(c => c.id !== id));
        return reply.send({ success: true });
    };

    // Direct Global Route Aliases for AI Command Center, Colony Categories, and Apps
    const directPrefixes = ['', '/api'];
    for (const dp of directPrefixes) {
        app.get(`${dp}/v1/colony/categories`, getColonyCategoriesHandler);
        app.post(`${dp}/v1/colony/categories`, createColonyCategoryHandler);
        app.put(`${dp}/v1/colony/categories/:id`, updateColonyCategoryHandler);
        app.delete(`${dp}/v1/colony/categories/:id`, deleteColonyCategoryHandler);

        app.get(`${dp}/v1/community/apps`, getCommunityAppsHandler);
        app.post(`${dp}/v1/community/apps`, createCommunityAppHandler);
        app.put(`${dp}/v1/community/apps/:id`, updateCommunityAppHandler);
        app.delete(`${dp}/v1/community/apps/:id`, deleteCommunityAppHandler);
        app.get(`${dp}/v1/community/my-webhooks`, getMyColonyWebhooksHandler);
        app.get(`${dp}/v1/webhooks/mine`, getMyColonyWebhooksHandler);
        app.get(`${dp}/v1/community/users/:targetUserId/mutual-colonies`, getMutualColoniesHandler);
        app.get(`${dp}/v1/community/friends/pinned`, getPinnedFriendsHandler);
        app.post(`${dp}/v1/community/friends/:friendId/pin`, togglePinFriendHandler);

        app.get(`${dp}/v1/community/chat-prefs`, getChatPrefsHandler);
        app.put(`${dp}/v1/community/chat-prefs/action`, updateChatPrefsActionHandler);
        app.post(`${dp}/v1/community/chat-lists`, createChatListHandler);
        app.put(`${dp}/v1/community/chat-lists/:listId`, updateChatListHandler);
        app.delete(`${dp}/v1/community/chat-lists/:listId`, deleteChatListHandler);

        app.get(`${dp}/v1/community/connectors`, getConnectorsHandler);
        app.post(`${dp}/v1/community/connectors`, createConnectorHandler);
        app.put(`${dp}/v1/community/connectors/:id`, updateConnectorHandler);
        app.delete(`${dp}/v1/community/connectors/:id`, deleteConnectorHandler);

        app.get(`${dp}/v1/community/connections`, getConnectorsHandler);
        app.post(`${dp}/v1/community/connections`, createConnectorHandler);
        app.put(`${dp}/v1/community/connections/:id`, updateConnectorHandler);
        app.delete(`${dp}/v1/community/connections/:id`, deleteConnectorHandler);

        app.get(`${dp}/v1/ai-command-center/sessions`, getAiSessionsHandler);
        app.post(`${dp}/v1/ai-command-center/sessions`, createAiSessionHandler);
        app.patch(`${dp}/v1/ai-command-center/sessions/:id`, updateAiSessionHandler);
        app.put(`${dp}/v1/ai-command-center/sessions/:id/messages`, updateAiSessionMessagesHandler);
        app.patch(`${dp}/v1/ai-command-center/sessions/:id/pin`, pinAiSessionHandler);
        app.delete(`${dp}/v1/ai-command-center/sessions/:id`, deleteAiSessionHandler);
        app.delete(`${dp}/v1/ai-command-center/sessions/:id/messages`, deleteAiSessionMessagesHandler);

        app.get(`${dp}/v1/atlas-agent/sessions`, getAiSessionsHandler);
        app.post(`${dp}/v1/atlas-agent/sessions`, createAiSessionHandler);
        app.patch(`${dp}/v1/atlas-agent/sessions/:id`, updateAiSessionHandler);
        app.put(`${dp}/v1/atlas-agent/sessions/:id/messages`, updateAiSessionMessagesHandler);
        app.patch(`${dp}/v1/atlas-agent/sessions/:id/pin`, pinAiSessionHandler);
        app.delete(`${dp}/v1/atlas-agent/sessions/:id`, deleteAiSessionHandler);
        app.delete(`${dp}/v1/atlas-agent/sessions/:id/messages`, deleteAiSessionMessagesHandler);

        app.post(`${dp}/v1/colony/sso/auto-join`, ssoAutoJoinHandler);

        app.get(`${dp}/v1/community/activities/catalog`, getActivitiesCatalogHandler);
        app.get(`${dp}/v1/community/activities/catalog/:id`, getActivityCatalogByIdHandler);
        app.get(`${dp}/v1/community/og-page`, ogPageHandler);
        app.post(`${dp}/v1/community/activities/catalog`, createActivityCatalogHandler);
        app.put(`${dp}/v1/community/activities/catalog/:id`, updateActivityCatalogHandler);
        app.delete(`${dp}/v1/community/activities/catalog/:id`, deleteActivityCatalogHandler);

        app.get(`${dp}/v1/community/quests`, getQuestsHandler);
        app.post(`${dp}/v1/community/quests`, createQuestHandler);
        app.put(`${dp}/v1/community/quests/:id`, updateQuestHandler);
        app.delete(`${dp}/v1/community/quests/:id`, deleteQuestHandler);
        app.post(`${dp}/v1/community/quests/accept`, acceptQuestHandler);
        app.post(`${dp}/v1/community/quests/progress`, progressQuestHandler);
        app.post(`${dp}/v1/community/quests/claim`, claimQuestHandler);
        app.get(`${dp}/v1/community/quests/claimed`, getClaimedQuestsHandler);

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

    // --- USER PROFILE (Discord-style Edit Profile Customization) ---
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
        const kvOldProfile = await kvGet(`user_profile_kv_${currentUserId}`, null);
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
            await kvSet(`community_shop_wishlist_${currentUserId}`, mergedWidgets.wishlist);
        }
        const widgetsProvided = widgets !== undefined || phoneProvided || styleProvided;

        let dbSaved = false;
        if (ds && dbReady) {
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
        await kvSet(`user_profile_kv_${currentUserId}`, updatedKvProfile);
        return loadUserProfilePayload(ds, currentUserId);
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

    const loadUserProfilePayload = async (ds, targetUserId, viewerId = null) => {
        let basePayload = null;
        if (ds && targetUserId) {
            try {
                let userAvatar = null;
                const uProfile = await getDbUserProfile(ds, targetUserId);
                if (uProfile && uProfile.avatar && !uProfile.avatar.includes('logo.')) {
                    userAvatar = uProfile.avatar;
                }
                const rows = await ds.query('SELECT * FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1', [targetUserId]);
                if (rows && rows.length > 0) {
                    const r = rows[0];
                    let widgets = typeof r.widgets === 'string' ? JSON.parse(r.widgets) : (r.widgets || {});
                    if (widgets && typeof widgets === 'object') {
                        if (widgets.favoriteGame && (widgets.favoriteGame.title === 'Neverness to Everness' || widgets.favoriteGame.title === 'Valorant')) {
                            delete widgets.favoriteGame;
                        }
                        if (Array.isArray(widgets.gamesILike)) {
                            widgets.gamesILike = widgets.gamesILike.filter(g => g !== 'Minecraft' && g !== 'Valorant' && g !== 'Neverness to Everness');
                        }
                        if (widgets.activity && typeof widgets.activity.title === 'string' && widgets.activity.title.toLowerCase().includes('neverness')) {
                            delete widgets.activity;
                        }
                        if (Array.isArray(widgets.wishlist)) {
                            widgets.wishlist = widgets.wishlist.filter(w => !String(w.title || '').toLowerCase().includes('neverness'));
                        }
                    }
                    basePayload = buildNormalizedProfilePayload(r, widgets, userAvatar, uProfile);
                } else if (userAvatar || uProfile) {
                    basePayload = buildNormalizedProfilePayload({}, { showActivity: true, showConnections: true }, userAvatar, uProfile);
                }
            } catch (e) {}
        }
        if (!basePayload) {
            const kvProfile = targetUserId ? await kvGet(`user_profile_kv_${targetUserId}`, null) : null;
            if (kvProfile && typeof kvProfile === 'object') {
                basePayload = {
                    ...kvProfile,
                    customStatus: kvProfile.customStatus || kvProfile.widgets?.customStatus || undefined,
                    avatarDecoration: kvProfile.avatarDecoration || kvProfile.widgets?.avatarDecoration || 'none',
                };
            } else {
                basePayload = buildNormalizedProfilePayload({}, { showActivity: true, showConnections: true }, null);
            }
        }

        if (!targetUserId || targetUserId === 'default-user') {
            return basePayload;
        }

        const [rawConns, rawLiveActivity] = await Promise.all([
            loadUserConnectors(targetUserId).catch(() => []),
            kvGet(`community_user_activity_${targetUserId}`, null).catch(() => null),
        ]);
        const cleanConns = sanitizePublicConnections(rawConns);
        const liveActivity = (rawLiveActivity && !rawLiveActivity.hiddenByPrivacy) ? rawLiveActivity : null;

        const viewer = viewerId && viewerId !== 'default-user' ? String(viewerId) : null;
        if (!viewer || viewer === String(targetUserId)) {
            return {
                ...basePayload,
                presence: resolvePublicPresenceStatus(targetUserId, viewer),
                connections: cleanConns,
                currentActivity: liveActivity,
            };
        }

        try {
            const [rel, targetFull] = await Promise.all([
                evaluateRelationship(buildPolicyCtx(ds), viewer, targetUserId),
                loadUserFullSettings(buildPolicyCtx(ds), targetUserId),
            ]);
            const priv = targetFull.privacy || DEFAULT_PRIVACY_SETTINGS;
            const actPriv = targetFull.activityPrivacy || DEFAULT_ACTIVITY_PRIVACY_SETTINGS;
            const widgets = basePayload.widgets && typeof basePayload.widgets === 'object' ? basePayload.widgets : {};

            let canSeeProfile = !rel.isBlocked;
            if (canSeeProfile && priv.profileVisibility === 'friends') {
                canSeeProfile = Boolean(rel.areFriends);
            } else if (canSeeProfile && priv.profileVisibility === 'colonies') {
                canSeeProfile = Boolean(rel.areFriends || (rel.sharedColonyIds && rel.sharedColonyIds.length > 0));
            }

            const allowConnections = Boolean(
                canSeeProfile &&
                priv.showConnectedAccounts !== false &&
                widgets.showConnections !== false
            );
            const allowActivity = Boolean(
                canSeeProfile &&
                priv.showProfileActivity !== false &&
                widgets.showActivity !== false &&
                actPriv.shareMyActivity !== false
            );
            const hideContact = Boolean(!canSeeProfile || priv.hideEmailAndPhone);

            if (!canSeeProfile) {
                return {
                    ...basePayload,
                    bio: '',
                    pronouns: '',
                    statusThought: '',
                    customStatus: undefined,
                    phoneNumber: '',
                    hideEmail: true,
                    restrictedByPrivacy: true,
                    presence: rel.isBlocked ? 'offline' : resolvePublicPresenceStatus(targetUserId, viewer),
                    connections: [],
                    currentActivity: null,
                    widgets: {
                        ...widgets,
                        showConnections: false,
                        showActivity: false,
                        favoriteGame: undefined,
                        gamesILike: [],
                    },
                };
            }

            return {
                ...basePayload,
                phoneNumber: hideContact ? '' : (basePayload.phoneNumber || ''),
                hideEmail: hideContact,
                restrictedByPrivacy: false,
                presence: resolvePublicPresenceStatus(targetUserId, viewer),
                connections: allowConnections ? cleanConns.filter((c) => c.displayOnProfile !== false) : [],
                currentActivity: allowActivity ? liveActivity : null,
                widgets: {
                    ...widgets,
                    showConnections: allowConnections,
                    showActivity: allowActivity,
                    ...(allowActivity ? {} : { favoriteGame: undefined }),
                },
            };
        } catch {
            return {
                ...basePayload,
                connections: cleanConns.filter((c) => c.displayOnProfile !== false),
                currentActivity: liveActivity,
            };
        }
    };

    const getUserProfileHandler = async (req, reply) => {
        const ds = await getDb();
        const authUserId = getReqUserId(req);
        const requestedId = req.params?.userId;
        const targetUserId = (requestedId && requestedId !== 'me') ? requestedId : authUserId;
        return reply.send(await loadUserProfilePayload(ds, targetUserId, authUserId));
    };

    const updateUserProfileHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const currentUserId = requireAuth(req, reply);
        if (!currentUserId) return;
        const requestedId = req.params?.userId;
        if (requestedId && requestedId !== 'me' && requestedId !== '@me' && requestedId !== currentUserId) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Anda hanya dapat memperbarui profil Anda sendiri.' });
        }
        const body = req.body || {};
        const gifCandidates = [body.bannerUrl, body.avatarUrl].filter((u) => isAnimatedGifMedia(u));
        if (gifCandidates.length > 0) {
            const planId = await getEffectiveUserPlan(currentUserId);
            const hasSubscriptionGifAccess = planId === 'nectar_boost' || planId === 'royal_enterprise';
            if (!hasSubscriptionGifAccess) {
                const inv = await kvGet(`community_shop_inventory_${currentUserId}`, []);
                const ownedUrls = new Set(
                    (Array.isArray(inv) ? inv : [])
                        .flatMap((i) => [
                            i?.animatedUrl,
                            i?.gifUrl,
                            i?.webpUrl,
                            i?.staticFrameSrc,
                            i?.staticImageUrl,
                            i?.bannerUrl,
                            i?.previewIcon,
                        ])
                        .filter(Boolean),
                );
                const existing = await loadUserProfilePayload(ds, currentUserId);
                if (existing?.bannerUrl) ownedUrls.add(existing.bannerUrl);
                if (existing?.avatarUrl) ownedUrls.add(existing.avatarUrl);
                const hasUnauthorizedGif = gifCandidates.some((url) => !ownedUrls.has(url));
                if (hasUnauthorizedGif) {
                    return reply.status(403).send({
                        error: 'USER_GIF_REQUIRES_NECTAR',
                        message: 'Upload avatar/banner animasi (GIF) kustom membutuhkan langganan Nectar/Royal atau item Shop yang sudah dimiliki.',
                    });
                }
            }
        }
        await persistUserProfileToDbAndKv(ds, currentUserId, body);
        if (currentUserId && currentUserId !== 'me' && currentUserId !== 'default-user') {
            try {
                const actor = await resolveActorIdentity({ req, ds, dbReady, getDbUserProfile, getReqUserId });
                const friendIds = await resolveAcceptedFriendIds(ds, currentUserId);
                if (friendIds.length > 0) {
                    const updatedParts = [];
                    if (req.body?.bio !== undefined) updatedParts.push('bio');
                    if (req.body?.statusThought !== undefined) updatedParts.push('status');
                    if (req.body?.avatarUrl !== undefined) updatedParts.push('foto profil');
                    if (req.body?.bannerUrl !== undefined || req.body?.bannerColor !== undefined) updatedParts.push('spanduk');
                    const changeSummary = updatedParts.length > 0 ? updatedParts.join(', ') : 'profilnya';
                    await emitFriendActivityNotifications({
                        ds,
                        dbReady,
                        app,
                        actorId: currentUserId,
                        actorName: actor.actorName,
                        actorAvatar: actor.actorAvatar,
                        activityType: 'friend_profile_update',
                        title: `Pembaruan Profil ${actor.actorName}`,
                        summary: `${actor.actorName} baru saja memperbarui ${changeSummary}.`,
                        recipientIds: friendIds,
                    });
                }
            } catch {}
        }
        return getUserProfileHandler(req, reply);
    };

    app.get('/v1/users/me/profile', getUserProfileHandler);
    app.put('/v1/users/me/profile', updateUserProfileHandler);
    app.get('/v1/users/:userId/profile', getUserProfileHandler);
    app.put('/v1/users/:userId/profile', updateUserProfileHandler);

    // --- USER SETTINGS PERSISTENCE SYSTEM ---
    const DEFAULT_USER_SETTINGS = {
        privacy: {
            ...DEFAULT_PRIVACY_SETTINGS,
        },
        permissions: DEFAULT_PERMISSIONS_SETTINGS,
        notifications: { ...DEFAULT_NOTIFICATION_SETTINGS },
        appearance: {
            theme: 'dark',
            accentColor: 'teal',
            chatFontScale: 'normal',
            messageDisplay: 'cozy',
            uiDensity: 'default',
            darkSidebar: true,
            syncWithOs: false,
            customTheme: 'midnight-abyss',
            customGradient: [],
            showSendMessageButton: false,
            useSystemFont: false,
            timeFormat: 'auto',
            hideMutedChannels: false,
            railFolders: [],
            recentColonies: [],
            isAgeNoticeDismissed: false,
        },
        accessibility: {
            saturation: 100,
            contrast: 100,
            reducedMotion: false,
            syncReducedMotion: true,
            autoPlayGifs: true,
            autoPlayEmoji: true,
            stickerAnimation: 'always',
            messageTextSize: 16,
            chatLineSpacing: 22,
            zoomLevel: 100,
            roleColorsMode: 'name',
            ttsEnabled: true,
            ttsRate: 1.0,
            highContrast: false,
            focusIndicator: true,
            legacyChatInput: false,
        },
        voiceVideo: {
            inputDeviceId: 'default',
            outputDeviceId: 'default',
            inputVolume: 100,
            outputVolume: 100,
            inputProfile: 'voice-isolation',
            autoSensitivity: true,
            sensitivityThreshold: 50,
            noiseSuppression: 'krisp',
            echoCancellation: true,
            automaticGainControl: true,
            advancedVoiceActivity: true,
            bypassSystemAudio: false,
            pushToTalk: false,
            pushToTalkKey: 'Space',
            pttReleaseDelay: 200,
            cameraDeviceId: 'default',
            alwaysPreviewVideo: false,
            videoBackground: 'none',
            customVideoBackgroundUrl: '',
            showStreamPreviews: true,
            streamResolution: '1080p',
            streamFps: 60,
            streamAttenuation: true,
            streamAttenuationStrength: 75,
            screenHardwareAccel: true,
            openH264: true,
            soundDeafen: true,
            soundUndeafen: true,
            soundMute: true,
            soundUnmute: true,
            moreSoundsState: {
                cameraOn: true,
                cameraOff: true,
                voiceConnected: true,
                voiceDisconnected: true,
                userJoin: true,
                userLeave: true,
                screenShareStart: true,
                screenShareStop: true,
                pttActivate: true,
                pttDeactivate: true,
                streamStart: true,
                streamStop: true,
                activityLaunch: true,
                activityEnd: true,
                muteMember: true,
                deafenMember: true,
                ringingOutgoing: true,
                soundboardQuack: true,
            },
            soundboardVolume: 100,
            entranceServer: 'all',
            entranceSound: 'none',
            entranceSoundsByColony: {},
            debugLogging: false,
            audioSubsystem: 'standard',
            webrtcQos: true,
            diagnosticPacketCapture: false,
        },
        overlay: {
            enableOverlay: true,
            enableLegacyOverlay: true,
            overlayLockKeybind: "SHIFT + '",
            enableClickableRegions: true,
            widgetVoice: true,
            widgetQuickActions: true,
            widgetNotifications: true,
            widgetChat: true,
            widgetActivity: true,
            widgetVideo: true,
            widgetStreams: true,
            overlayAvatarSize: 'Large',
            overlayDisplayNames: 'Always',
            overlayDisplayUsers: 'Always',
            isVoiceWidgetPinned: true,
            overlayNotifMessages: true,
            overlayNotifWelcome: true,
            overlayNotifGoLive: true,
            overlayNotifGameActivity: true,
            overlayNotifNowPlaying: true,
            overlayOpacity: 92,
            alwaysOnTopDesktop: false,
            widgetPositions: {}
        },
        system: {
            autoStartApp: true,
            startMinimized: false,
            minimizeToTray: true,
            enableHardwareAcceleration: true,
            systemHelperInstalled: false,
            customKeybinds: []
        },
        activityPrivacy: {
            ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
        },
        timeFormat: 'auto',
        language: 'id',
        developer: {
            developerMode: false
        }
    };

    function mergeUserSettingsObject(baseObj, patchObj) {
        const out = { ...baseObj };
        if (!patchObj || typeof patchObj !== 'object') return out;
        for (const [k, v] of Object.entries(patchObj)) {
            if (
                v !== null &&
                typeof v === 'object' &&
                !Array.isArray(v) &&
                out[k] !== null &&
                typeof out[k] === 'object' &&
                !Array.isArray(out[k])
            ) {
                out[k] = { ...out[k], ...v };
                for (const [nk, nv] of Object.entries(v)) {
                    if (
                        nv !== null &&
                        typeof nv === 'object' &&
                        !Array.isArray(nv) &&
                        out[k][nk] !== null &&
                        typeof out[k][nk] === 'object' &&
                        !Array.isArray(out[k][nk])
                    ) {
                        out[k][nk] = { ...out[k][nk], ...nv };
                    }
                }
            } else {
                out[k] = v;
            }
        }
        return out;
    }

    const clampPct = (val, fallback) => {
        const num = Number(val);
        if (!Number.isFinite(num)) return fallback;
        return Math.max(0, Math.min(100, Math.round(num)));
    };

    function normalizeVoiceVideoSettings(settingsObj, patchObj) {
        const base = settingsObj && typeof settingsObj === 'object' ? { ...settingsObj } : {};
        const vvPatch = patchObj?.voiceVideo && typeof patchObj.voiceVideo === 'object' ? patchObj.voiceVideo : {};
        const raw = { ...DEFAULT_USER_SETTINGS.voiceVideo, ...(base.voiceVideo || {}), ...vvPatch };

        if (typeof raw.noiseSuppression === 'boolean') {
            raw.noiseSuppression = raw.noiseSuppression ? 'standard' : 'none';
        }
        if (!['krisp', 'standard', 'none'].includes(raw.noiseSuppression)) {
            raw.noiseSuppression = DEFAULT_USER_SETTINGS.voiceVideo.noiseSuppression;
        }
        if (!['voice-isolation', 'studio', 'custom'].includes(raw.inputProfile)) {
            raw.inputProfile = DEFAULT_USER_SETTINGS.voiceVideo.inputProfile;
        }
        if (!['720p', '1080p', '1440p', 'source'].includes(raw.streamResolution)) {
            raw.streamResolution = DEFAULT_USER_SETTINGS.voiceVideo.streamResolution;
        }
        const parsedFps = Number(raw.streamFps);
        raw.streamFps = [15, 30, 60].includes(parsedFps) ? parsedFps : DEFAULT_USER_SETTINGS.voiceVideo.streamFps;
        if (!['standard', 'legacy', 'experimental'].includes(raw.audioSubsystem)) {
            raw.audioSubsystem = 'standard';
        }

        // Legacy key aliases compatibility
        if (vvPatch.screenHardwareAccel === undefined && typeof raw.hardwareAccel === 'boolean' && raw.screenHardwareAccel === undefined) {
            raw.screenHardwareAccel = raw.hardwareAccel;
        }
        if (vvPatch.webrtcQos === undefined && typeof raw.qosHighPacket === 'boolean' && raw.webrtcQos === undefined) {
            raw.webrtcQos = raw.qosHighPacket;
        }
        if (vvPatch.pushToTalk === undefined && raw.inputMode === 'push_to_talk') {
            raw.pushToTalk = true;
        }

        raw.inputVolume = clampPct(raw.inputVolume, 100);
        raw.outputVolume = clampPct(raw.outputVolume, 100);
        raw.sensitivityThreshold = clampPct(raw.sensitivityThreshold, 50);
        raw.streamAttenuationStrength = clampPct(raw.streamAttenuationStrength, 75);
        raw.soundboardVolume = clampPct(raw.soundboardVolume, 100);
        const delayNum = Number(raw.pttReleaseDelay);
        raw.pttReleaseDelay = Number.isFinite(delayNum) ? Math.max(0, Math.min(2000, Math.round(delayNum))) : 200;

        raw.moreSoundsState = {
            ...DEFAULT_USER_SETTINGS.voiceVideo.moreSoundsState,
            ...(raw.moreSoundsState && typeof raw.moreSoundsState === 'object' ? raw.moreSoundsState : {}),
        };
        raw.entranceSoundsByColony =
            raw.entranceSoundsByColony && typeof raw.entranceSoundsByColony === 'object'
                ? raw.entranceSoundsByColony
                : {};
        raw.customVideoBackgroundUrl =
            typeof raw.customVideoBackgroundUrl === 'string'
                ? raw.customVideoBackgroundUrl.slice(0, 2000000)
                : '';

        base.voiceVideo = raw;
        return base;
    }

    const getUserSettingsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const authUserId = requireAuth(req, reply);
        if (!authUserId) return;
        const requestedId = req.params?.userId;
        if (requestedId && requestedId !== 'me' && requestedId !== '@me' && requestedId !== authUserId) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses pengaturan pengguna lain ditolak.' });
        }
        const currentUserId = authUserId;
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (rows && rows.length > 0 && rows[0].settings) {
                    const saved = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
                    const merged = normalizeVoiceVideoSettings(syncPrivacyAndPermissions(mergeUserSettingsObject(DEFAULT_USER_SETTINGS, saved)));
                    return reply.send(await clampUserSettingsWithFamilySafeguards(currentUserId, merged));
                }
            } catch (e) {}
        }
        const kvSaved = await kvGet(`user_settings_kv_${currentUserId}`, null);
        if (kvSaved && typeof kvSaved === 'object') {
            const merged = normalizeVoiceVideoSettings(syncPrivacyAndPermissions(mergeUserSettingsObject(DEFAULT_USER_SETTINGS, kvSaved)));
            return reply.send(await clampUserSettingsWithFamilySafeguards(currentUserId, merged));
        }
        return reply.send(await clampUserSettingsWithFamilySafeguards(currentUserId, normalizeVoiceVideoSettings(syncPrivacyAndPermissions(DEFAULT_USER_SETTINGS))));
    };

    const updateUserSettingsHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const authUserId = requireAuth(req, reply);
        if (!authUserId) return;
        const requestedId = req.params?.userId;
        if (requestedId && requestedId !== 'me' && requestedId !== '@me' && requestedId !== authUserId) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses pengaturan pengguna lain ditolak.' });
        }
        const currentUserId = authUserId;
        const incomingSettings = req.body || {};
        let existing = {};
        if (ds && dbReady) {
            try {
                const rows = await ds.query('SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (rows && rows[0] && rows[0].settings) {
                    existing = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
                }
                const merged = await clampUserSettingsWithFamilySafeguards(
                    currentUserId,
                    normalizeVoiceVideoSettings(
                        syncPrivacyAndPermissions(mergeUserSettingsObject(mergeUserSettingsObject(DEFAULT_USER_SETTINGS, existing), incomingSettings), incomingSettings),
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
        const kvExisting = await kvGet(`user_settings_kv_${currentUserId}`, {});
        const mergedKv = await clampUserSettingsWithFamilySafeguards(
            currentUserId,
            normalizeVoiceVideoSettings(
                syncPrivacyAndPermissions(mergeUserSettingsObject(mergeUserSettingsObject(DEFAULT_USER_SETTINGS, kvExisting), incomingSettings), incomingSettings),
                incomingSettings
            )
        );
        await kvSet(`user_settings_kv_${currentUserId}`, mergedKv);
        return getUserSettingsHandler(req, reply);
    };

    const getUserPresenceHandler = async (req, reply) => {
        const currentUserId = getReqUserId(req) || 'me';
        const requestedId = req.params?.userId;
        const targetId = (requestedId && requestedId !== 'me' && requestedId !== '@me') ? requestedId : currentUserId;
        return reply.send({
            userId: targetId,
            status: resolvePublicPresenceStatus(targetId, currentUserId),
            updatedAt: userPresenceMap[targetId]?.updatedAt || null,
        });
    };

    const updateUserPresenceHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const currentUserId = getReqUserId(req);
        if (!currentUserId || currentUserId === 'default-user' || currentUserId === 'me') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Login diperlukan untuk memperbarui status kehadiran.' });
        }
        const body = req.body || {};
        const nextStatus = body.status || body.presence || 'online';
        const res = await setUserPresenceStatus(ds, currentUserId, nextStatus, body.customText);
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
        await ensureTables();
        const ds = await getDb();
        const userId = getReqUserId(req);
        if (!userId || userId === 'default-user' || userId === 'me') {
            return reply.status(401).send({ error: 'Unauthorized', message: 'Silakan login terlebih dahulu untuk mengekspor paket data pribadi.' });
        }

        const safeQuery = async (sql, params) => {
            if (!ds || !dbReady) return [];
            try {
                const rows = await ds.query(sql, params);
                return Array.isArray(rows) ? rows : [];
            } catch {
                return [];
            }
        };

        const eqIds = ds && dbReady ? await resolveEquivalentUserIds(ds, userId).catch(() => [userId]) : [userId];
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
            loadUserFullSettings(buildPolicyCtx(ds), userId),
            loadUserProfilePayload(ds, userId, userId),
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
            kvGet(`anticeil_blocked_users_${userId}`, []).catch(() => []),
            kvGet(`user_sessions_${userId}`, []).catch(() => []),
            kvGet(`user_authorized_apps_${userId}`, []).catch(() => []),
            kvGet(`registered_games_${userId}`, []).catch(() => []),
            kvGet(`overlay_reports_${userId}`, []).catch(() => []),
            getUserBadgesSummary(userId).catch(() => null),
        ]);

        const memoryMsgs = [];
        if (authoredMsgRows.length === 0) {
            for (const [chId, list] of Object.entries(memoryMessages || {})) {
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
                presence: resolvePublicPresenceStatus(userId, userId),
            } : {
                id: userId,
                presence: resolvePublicPresenceStatus(userId, userId),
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

    const AI_DAILY_CREDIT_LIMITS = {
        free: 20,
        nectar_basic: 100,
        nectar_boost: 500,
        royal_enterprise: Infinity,
    };

    const aiCreditDateKey = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

    const loadAiCreditUsage = async (userId) => {
        const dateKey = aiCreditDateKey();
        const raw = await kvGet(`ai_credits_usage_${userId}`, null);
        if (!raw || raw.dateKey !== dateKey) return { dateKey, usedToday: 0 };
        return { dateKey, usedToday: Math.max(0, Number(raw.usedToday) || 0) };
    };

    const getAiCreditsHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const planId = await getEffectiveUserPlan(userId);
        const limit = AI_DAILY_CREDIT_LIMITS[planId] ?? AI_DAILY_CREDIT_LIMITS.free;
        const usage = await loadAiCreditUsage(userId);
        const balance = await loadUserDewBalance(userId);
        return reply.send({
            dateKey: usage.dateKey,
            usedToday: usage.usedToday,
            dailyLimit: Number.isFinite(limit) ? limit : null,
            planId,
            dewBalance: balance.paidDew,
            seasonalDew: balance.seasonalDew,
            totalDew: balance.dew,
            seasonKey: balance.seasonKey,
            seasonLabel: balance.seasonLabel,
            seasonEndsAt: balance.seasonEndsAt,
        });
    };

    const consumeAiCreditsHandler = async (req, reply) => {
        const userId = requireAuth(req, reply);
        if (!userId) return;
        const body = req.body || {};
        const amount = Math.max(1, Math.min(50, Math.floor(Number(body.amount) || 1)));
        const planId = await getEffectiveUserPlan(userId);
        const limit = AI_DAILY_CREDIT_LIMITS[planId] ?? AI_DAILY_CREDIT_LIMITS.free;
        const usage = await loadAiCreditUsage(userId);
        const balancePayload = (balance) => ({
            dateKey: usage.dateKey,
            dewBalance: balance.paidDew,
            seasonalDew: balance.seasonalDew,
            totalDew: balance.dew,
            seasonKey: balance.seasonKey,
            seasonLabel: balance.seasonLabel,
            seasonEndsAt: balance.seasonEndsAt,
        });

        if (body.usingOwnApiKey === true || !Number.isFinite(limit)) {
            return reply.send({ success: true, paidWithDew: false, usedToday: usage.usedToday, ...balancePayload(await loadUserDewBalance(userId)) });
        }

        const remaining = Math.max(0, limit - usage.usedToday);
        if (remaining >= amount) {
            const next = { dateKey: usage.dateKey, usedToday: usage.usedToday + amount };
            await kvSet(`ai_credits_usage_${userId}`, next);
            return reply.send({ success: true, paidWithDew: false, usedToday: next.usedToday, ...balancePayload(await loadUserDewBalance(userId)) });
        }

        const charge = amount - remaining;
        const spend = await spendShopDew(userId, charge);
        if (!spend.ok) {
            return reply.status(402).send({
                success: false,
                error: 'INSUFFICIENT_DEW',
                usedToday: usage.usedToday,
                message: 'Kuota kredit AI harian habis dan saldo Dew tidak mencukupi.',
            });
        }
        const next = { dateKey: usage.dateKey, usedToday: limit };
        await kvSet(`ai_credits_usage_${userId}`, next);
        return reply.send({ success: true, paidWithDew: true, usedToday: next.usedToday, ...balancePayload(spend.balance) });
    };

    const getDisplayNameStylesHandler = async (req, reply) => {
        await ensureTables();
        const ds = await getDb();
        const styles = {};
        if (ds && dbReady) {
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
        app.get(`${prefix}/users/me/ai-credits`, getAiCreditsHandler);
        app.post(`${prefix}/users/me/ai-credits/consume`, consumeAiCreditsHandler);
        app.get(`${prefix}/users/display-name-styles`, getDisplayNameStylesHandler);
        app.get(`${prefix}/users/me/settings`, getUserSettingsHandler);
        app.put(`${prefix}/users/me/settings`, updateUserSettingsHandler);
        app.patch(`${prefix}/users/me/settings`, updateUserSettingsHandler);
        app.get(`${prefix}/users/@me/settings`, getUserSettingsHandler);
        app.put(`${prefix}/users/@me/settings`, updateUserSettingsHandler);
        app.patch(`${prefix}/users/@me/settings`, updateUserSettingsHandler);
        app.get(`${prefix}/users/:userId/settings`, getUserSettingsHandler);
        app.get(`${prefix}/users/me/data-export`, getUserDataExportHandler);
        app.get(`${prefix}/users/@me/data-export`, getUserDataExportHandler);
        app.get(`${prefix}/users/me/presence`, getUserPresenceHandler);
        app.put(`${prefix}/users/me/presence`, updateUserPresenceHandler);
        app.post(`${prefix}/users/me/presence`, updateUserPresenceHandler);
        app.get(`${prefix}/users/@me/presence`, getUserPresenceHandler);
        app.put(`${prefix}/users/@me/presence`, updateUserPresenceHandler);
        app.get(`${prefix}/users/:userId/presence`, getUserPresenceHandler);
    }


    // Direct /v1/colonies role & member routes
    app.get('/v1/colonies/:hubId/roles', getRolesHandler);
    app.post('/v1/colonies/:hubId/roles', createRoleHandler);
    app.put('/v1/colonies/:hubId/roles/:roleId', updateRoleHandler);
    app.delete('/v1/colonies/:hubId/roles/:roleId', deleteRoleHandler);
    app.put('/v1/colonies/:hubId/members/:userId/role', updateMemberRoleHandler);
    app.get('/v1/colonies/:id/boosts/status', getHubBoostStatusHandler);
    app.get('/v1/colonies/:hubId/emojis', getHubEmojisHandler);
    app.post('/v1/colonies/:hubId/emojis', createHubEmojiHandler);
    app.put('/v1/colonies/:hubId/emojis/:emojiId', updateHubEmojiHandler);
    app.delete('/v1/colonies/:hubId/emojis/:emojiId', deleteHubEmojiHandler);
    app.get('/v1/colonies/:hubId/stickers', getHubStickersHandler);
    app.post('/v1/colonies/:hubId/stickers', createHubStickerHandler);
    app.put('/v1/colonies/:hubId/stickers/:stickerId', updateHubStickerHandler);
    app.delete('/v1/colonies/:hubId/stickers/:stickerId', deleteHubStickerHandler);
    app.get('/v1/colonies/:hubId/sounds', getHubSoundsHandler);
    app.post('/v1/colonies/:hubId/sounds', createHubSoundHandler);
    app.put('/v1/colonies/:hubId/sounds/:soundId', updateHubSoundHandler);
    app.delete('/v1/colonies/:hubId/sounds/:soundId', deleteHubSoundHandler);
    app.post('/v1/colonies/:hubId/sounds/:soundId/play', playHubSoundHandler);
    app.post('/v1/colonies/:hubId/soundboard/play', playHubSoundHandler);
    app.delete('/v1/colonies/:hubId/members/:userId', kickMemberHandler);
    app.get('/v1/colonies/:hubId/bans', getBansHandler);
    app.post('/v1/colonies/:hubId/bans', createBanHandler);
    app.delete('/v1/colonies/:hubId/bans/:userId', deleteBanHandler);
    app.get('/v1/colonies/:hubId/timeouts', getTimeoutsHandler);
    app.post('/v1/colonies/:hubId/members/:userId/timeout', timeoutMemberHandler);
    app.delete('/v1/colonies/:hubId/members/:userId/timeout', removeTimeoutHandler);
    app.get('/v1/colonies/:hubId/audit-logs', getAuditLogHandler);
    app.get('/v1/colonies/:hubId/audit-log', getAuditLogHandler);
    app.get('/v1/colonies/:hubId/notifications', getColonyNotificationsHandler);
    app.put('/v1/colonies/:hubId/notifications', updateColonyNotificationsHandler);
    app.get('/v1/hubs/:hubId/notifications', getColonyNotificationsHandler);
    app.put('/v1/hubs/:hubId/notifications', updateColonyNotificationsHandler);
    app.get('/v1/notifications', getNotificationsHandler);
    app.put('/v1/notifications/:id/read', markNotificationReadHandler);
    app.put('/v1/notifications/read-all', markAllNotificationsReadHandler);
    app.post('/v1/notifications', createNotificationHandler);
    app.post('/v1/notifications/activity', emitNotificationActivityHandler);
    app.get('/v1/channels/:channelId/permissions', getChannelPermissionsHandler);
    app.put('/v1/channels/:channelId/permissions/:targetId', updateChannelPermissionHandler);
    app.delete('/v1/channels/:channelId/permissions/:targetId', deleteChannelPermissionHandler);
    app.get('/v1/colonies/:hubId/onboarding', getHubOnboardingHandler);
    app.put('/v1/colonies/:hubId/onboarding', updateHubOnboardingHandler);
    app.post('/v1/colonies/:hubId/onboarding/complete', completeHubOnboardingHandler);
    app.get('/v1/hubs/:hubId/onboarding', getHubOnboardingHandler);
    app.put('/v1/hubs/:hubId/onboarding', updateHubOnboardingHandler);
    app.post('/v1/hubs/:hubId/onboarding/complete', completeHubOnboardingHandler);
    app.get('/v1/channels/:channelId/pins', getPinsHandler);
    app.post('/v1/channels/:channelId/pins', togglePinHandler);
    app.post('/v1/channels/:channelId/pins/:messageId', togglePinHandler);
    app.delete('/v1/channels/:channelId/pins/:messageId', togglePinHandler);
    app.post('/v1/messages/:id/pin', togglePinHandler);
    app.get('/v1/colonies/discover', getDiscoverColoniesHandler);
    app.get('/v1/hubs/discover', getDiscoverColoniesHandler);
    app.get('/v1/invites/:code', resolveInviteHandler);
    app.get('/v1/colonies/invites/:code', resolveInviteHandler);
    app.post('/v1/colonies/:hubId/invites/primary/regenerate', regeneratePrimaryInviteHandler);
    app.post('/v1/colonies/join', joinColonyHandler);
    app.post('/v1/colonies/reset-all', resetAllColoniesHandler);
    app.get('/v1/colonies/:hubId/members', getColonyMembersHandler);
    app.post('/v1/colonies/:hubId/template', createOrSyncTemplateHandler);
    app.delete('/v1/colonies/:hubId/template', deleteTemplateHandler);
    app.post('/v1/hubs/:hubId/template', createOrSyncTemplateHandler);
    app.delete('/v1/hubs/:hubId/template', deleteTemplateHandler);
    app.get('/v1/colonies/:hubId/insights', getInsightsHandler);
    app.get('/v1/hubs/:hubId/insights', getInsightsHandler);
    app.get('/v1/colonies/:hubId/stats', getStatsHandler);
    app.get('/v1/hubs/:hubId/stats', getStatsHandler);
    app.get('/v1/colonies/:hubId/safety', getHubSafetyHandler);
    app.put('/v1/colonies/:hubId/safety', updateHubSafetyHandler);
    app.get('/v1/hubs/:hubId/safety', getHubSafetyHandler);
    app.put('/v1/hubs/:hubId/safety', updateHubSafetyHandler);
    app.get('/v1/colonies/:hubId/tag', getHubTagHandler);
    app.put('/v1/colonies/:hubId/tag', updateHubTagHandler);
    app.get('/v1/hubs/:hubId/tag', getHubTagHandler);
    app.put('/v1/hubs/:hubId/tag', updateHubTagHandler);
    app.get('/v1/colonies/:hubId/access', getHubAccessHandler);
    app.put('/v1/colonies/:hubId/access', updateHubAccessHandler);
    app.get('/v1/hubs/:hubId/access', getHubAccessHandler);
    app.put('/v1/hubs/:hubId/access', updateHubAccessHandler);
    app.get('/v1/colonies/:hubId/applications', getHubApplicationsHandler);
    app.post('/v1/colonies/:hubId/applications', createHubApplicationHandler);
    app.post('/v1/colonies/:hubId/applications/:appId/approve', approveHubApplicationHandler);
    app.post('/v1/colonies/:hubId/applications/:appId/reject', rejectHubApplicationHandler);
    app.get('/v1/hubs/:hubId/applications', getHubApplicationsHandler);
    app.post('/v1/hubs/:hubId/applications', createHubApplicationHandler);
    app.post('/v1/hubs/:hubId/applications/:appId/approve', approveHubApplicationHandler);
    app.post('/v1/hubs/:hubId/applications/:appId/reject', rejectHubApplicationHandler);

    // --- AUTOMATIC BACKGROUND SCHEDULER FOR SCHEDULED MESSAGES ---
    const schedInterval = setInterval(async () => {
        try {
            const ds = await getDb();
            if (!ds || !dbReady) return;
            const nowIso = new Date().toISOString();
            const dueEvents = await ds.query(
                "SELECT * FROM anticeil_calendar_events WHERE status = 'scheduled' AND start_time <= $1 ORDER BY start_time ASC LIMIT 10",
                [nowIso]
            );
            if (!dueEvents || dueEvents.length === 0) return;

            for (const ev of dueEvents) {
                const channelId = ev.channel_id;
                if (!channelId) {
                    await ds.query("UPDATE anticeil_calendar_events SET status = 'cancelled' WHERE id = $1", [ev.id]);
                    continue;
                }
                const msgId = `msg-sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                const senderId = ev.user_id || 'system-scheduler';
                const senderName = 'Jadwal Pesan (Scheduler)';
                const senderEmail = 'scheduler@anticeil.com';
                const content = ev.description || ev.title;
                const now = new Date().toISOString();

                await ds.query(
                    `INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, updated_at)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                    [msgId, channelId, senderId, senderName, senderEmail, null, 'bot', content, '[]', '{}', now, now]
                );

                await ds.query("UPDATE anticeil_calendar_events SET status = 'sent' WHERE id = $1", [ev.id]);

                const schedMsg = {
                    id: msgId,
                    channelId,
                    senderId,
                    senderName,
                    senderEmail,
                    senderAvatar: null,
                    senderRole: 'bot',
                    content,
                    createdAt: now,
                    attachments: [],
                    reactions: {},
                    replyTo: null,
                    isPinned: false,
                    pinnedAt: null,
                    pinnedBy: null
                };
                if (!memoryMessages[channelId]) memoryMessages[channelId] = [];
                memoryMessages[channelId].push(schedMsg);

                if (app.io) {
                    app.io.emit('COMMUNITY_CHAT_MESSAGE', schedMsg);
                }
            }
        } catch (schedErr) {}
    }, 15000);

    // --- REALTIME WEBRTC VIDEO/VOICE CALL & ACTIVITY ENGINE ---
    function getIOServer() {
        if (app && app.io) return app.io;
        return null;
    }

    function attachCallEngineToSocket(socket) {
        if (!socket || socket._anticeilCallEngineAttached) return;
        socket._anticeilCallEngineAttached = true;
        try {
            app.log.info({ socketId: socket.id }, '[Anticeil Call Engine] Attached call handlers to socket');
        } catch (e) {}

        socket.on('COMMUNITY_CALL_JOIN', (data, callback) => {
            const { channelId, user, hasVideo, hasAudio, isScreenSharing, plan } = data || {};
            if (!channelId || !user || !user.id) {
                return callback && callback({ success: false, message: 'Invalid payload' });
            }

            if (!activeCallRooms[channelId]) activeCallRooms[channelId] = [];
            const room = activeCallRooms[channelId];
            const isExisting = room.some(p => p.socketId === socket.id);
            const isPlus = Boolean(plan && (plan.includes('plus') || plan.includes('team') || plan.includes('enterprise')));

            // Free Plan Limit: Max 2 participants
            if (!isExisting && room.length >= 2 && !isPlus) {
                return callback && callback({
                    success: false,
                    code: 'UPGRADE_REQUIRED',
                    message: 'Batas peserta Free plan (maksimal 2 orang) tercapai. Upgrade ke Anticeil Plus untuk group call 3+ orang.'
                });
            }

            const resolvedHasVideo = Boolean(hasVideo || data?.mediaState?.hasVideo);
            const resolvedHasAudio = (hasAudio !== undefined ? hasAudio : data?.mediaState?.hasAudio) !== false;
            const resolvedIsScreenSharing = Boolean(isScreenSharing || data?.mediaState?.isScreenSharing);

            const participant = {
                socketId: socket.id,
                userId: user.id,
                userName: user.name || 'Pengguna Anticeil',
                userAvatar: user.avatar || null,
                hasVideo: resolvedHasVideo,
                hasAudio: resolvedHasAudio,
                isScreenSharing: resolvedIsScreenSharing,
                mediaState: {
                    hasVideo: resolvedHasVideo,
                    hasAudio: resolvedHasAudio,
                    isScreenSharing: resolvedIsScreenSharing
                },
                roomSize: room.length + (isExisting ? 0 : 1),
                joinedAt: Date.now()
            };

            const existingIdx = room.findIndex(p => p.socketId === socket.id);
            if (existingIdx >= 0) {
                room[existingIdx] = participant;
            } else {
                room.push(participant);
            }

            socket.join(`call_${channelId}`);
            socket.data.activeCallChannelId = channelId;
            socket.data.activeCallUserId = user.id;

            try {
                app.log.info({ channelId, userId: user.id, socketId: socket.id, roomSize: room.length }, '[Anticeil Call Engine] User joined call room');
            } catch (e) {}

            void kvSet('colony_call_rooms_kv', activeCallRooms);
            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_USER_JOINED', participant);
            const io = socket.server || getIOServer();
            if (io) {
                io.emit('COMMUNITY_CALL_STATE', {
                    channelId,
                    active: true,
                    participantCount: room.length,
                    participants: room
                });
            }

            if (callback) {
                callback({
                    success: true,
                    participants: room.filter(p => p.socketId !== socket.id)
                });
            }
        });

        socket.on('COMMUNITY_CALL_SIGNAL', (data) => {
            const { channelId, targetSocketId, signal } = data || {};
            if (!channelId || !signal) return;
            const payload = {
                channelId,
                fromSocketId: socket.id,
                fromUserId: socket.data?.activeCallUserId,
                signal
            };
            const io = socket.server || getIOServer();
            if (targetSocketId) {
                if (io) {
                    io.to(targetSocketId).emit('COMMUNITY_CALL_SIGNAL', payload);
                } else {
                    socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_SIGNAL', payload);
                }
            } else {
                socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_SIGNAL', payload);
            }
        });

        socket.on('COMMUNITY_CALL_TOGGLE_MEDIA', (data) => {
            const { channelId, hasVideo, hasAudio, isScreenSharing, isSpeaking } = data || {};
            if (!channelId || !activeCallRooms[channelId]) return;
            const room = activeCallRooms[channelId];
            const p = room.find(p => p.socketId === socket.id);
            if (p) {
                if (hasVideo !== undefined) p.hasVideo = hasVideo;
                if (hasAudio !== undefined) p.hasAudio = hasAudio;
                if (isScreenSharing !== undefined) p.isScreenSharing = isScreenSharing;
            }
            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_PEER_MEDIA_UPDATED', {
                socketId: socket.id,
                userId: socket.data?.activeCallUserId,
                hasVideo,
                hasAudio,
                isScreenSharing,
                isSpeaking
            });
        });

        socket.on('COMMUNITY_PRESENCE_UPDATE', async (data) => {
            try {
                const targetUid = socket.data?.userId || socket.data?.activeCallUserId || data?.userId;
                if (!targetUid || targetUid === 'default-user') return;
                const ds = await getDb();
                await setUserPresenceStatus(ds, targetUid, data?.status, data?.customText);
            } catch {}
        });

        socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', async (data) => {
            const { channelId, action, payload } = data || {};
            if (!channelId) return;

            if (!activeCallActivities[channelId]) {
                activeCallActivities[channelId] = {};
            }
            const act = activeCallActivities[channelId];

            if (action === 'ACTIVITY_LAUNCH') {
                const hostUid = payload?.hostUserId || socket.data?.activeCallUserId || socket.data?.userId;
                act.appId = payload?.appId;
                act.appName = payload?.appName;
                act.colonyId = payload?.colonyId || act.colonyId || null;
                act.hostUserId = hostUid;
                act.hostUserName = payload?.hostUserName;
                act.hostUserAvatar = payload?.hostUserAvatar;
                if (hostUid && hostUid !== 'default-user') {
                    try {
                        const ds = await getDb();
                        const { activityPrivacy } = await loadUserFullSettings(buildPolicyCtx(ds), hostUid);
                        act.joinPolicy = {
                            shareMyActivity: activityPrivacy.shareMyActivity !== false,
                            allowFriendsJoinGame: activityPrivacy.allowFriendsJoinGame !== false,
                            allowVoiceParticipantsJoinGame: activityPrivacy.allowVoiceParticipantsJoinGame !== false,
                            colonyPrivacyMap: activityPrivacy.colonyPrivacyMap || {},
                            activityJoinOverrides: activityPrivacy.activityJoinOverrides || {},
                        };
                    } catch {}
                }
            } else if (action === 'ACTIVITY_JOIN_REQUEST') {
                const requesterId = payload?.userId || socket.data?.activeCallUserId || socket.data?.userId;
                const hostUid = act.hostUserId || payload?.hostUserId;
                const colonyId = payload?.colonyId || act.colonyId || null;
                if (hostUid && requesterId && String(hostUid) !== String(requesterId)) {
                    try {
                        const ds = await getDb();
                        const [{ activityPrivacy }, rel] = await Promise.all([
                            loadUserFullSettings(buildPolicyCtx(ds), hostUid),
                            evaluateRelationship(buildPolicyCtx(ds), requesterId, hostUid, channelId),
                        ]);
                        let isCommunityColony = false;
                        if (colonyId && colonyId !== 'anticeil' && !String(colonyId).startsWith('dm')) {
                            if (ds && dbReady) {
                                try {
                                    const hRows = await ds.query(
                                        'SELECT is_public, visibility FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
                                        [colonyId]
                                    );
                                    if (hRows?.[0]) {
                                        isCommunityColony = hRows[0].is_public !== false && hRows[0].visibility !== 'private';
                                    }
                                } catch {}
                            } else {
                                const memHub = (memoryHubs || []).find((h) => h.id === colonyId);
                                if (memHub) {
                                    isCommunityColony = memHub.isPublic !== false && memHub.visibility !== 'private';
                                }
                            }
                        }
                        const roomParticipants = activeCallRooms[channelId] || [];
                        const inSameVoice = roomParticipants.some((p) => String(p.userId) === String(requesterId));
                        const override = colonyId ? activityPrivacy.activityJoinOverrides?.[colonyId] : undefined;
                        let allowed = false;
                        if (override === false) {
                            allowed = false;
                        } else if (override === true) {
                            allowed = Boolean(rel.areFriends || inSameVoice);
                        } else if (rel.areFriends && activityPrivacy.allowFriendsJoinGame !== false) {
                            allowed = true;
                        } else if (!isCommunityColony && inSameVoice && activityPrivacy.allowVoiceParticipantsJoinGame !== false) {
                            allowed = true;
                        }
                        if (!allowed) {
                            socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                                channelId,
                                fromSocketId: 'server',
                                fromUserId: 'server',
                                action: 'ACTIVITY_JOIN_DENIED',
                                payload: {
                                    appId: act.appId,
                                    reason: 'Pengaturan Privasi Aktivitas host tidak mengizinkan bergabung langsung tanpa permintaan.',
                                },
                            });
                            return;
                        }
                    } catch {}
                }
                socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                    channelId,
                    fromSocketId: 'server',
                    fromUserId: 'server',
                    action: 'ACTIVITY_JOIN_APPROVED',
                    payload: {
                        appId: act.appId,
                        appName: act.appName,
                        hostUserId: hostUid,
                    },
                });
                return;
            } else if (action === 'ACTIVITY_STOP') {
                delete activeCallActivities[channelId];
            } else if (action === 'YOUTUBE_CHANGE_VIDEO') {
                act.videoId = payload?.videoId;
                act.currentTime = 0;
                act.isPlaying = true;
                act.updatedAt = Date.now();
                if (payload?.hostUserId) act.hostUserId = payload.hostUserId;
            } else if (action === 'YOUTUBE_PLAY') {
                act.isPlaying = true;
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_PAUSE') {
                act.isPlaying = false;
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_SEEK') {
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                if (payload?.isPlaying !== undefined) act.isPlaying = payload.isPlaying;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_TIME_SYNC') {
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                if (payload?.isPlaying !== undefined) act.isPlaying = payload.isPlaying;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_UPDATE_PLAYLIST') {
                if (Array.isArray(payload?.playlist)) act.playlist = payload.playlist;
            } else if (action === 'YOUTUBE_CHANGE_HOST') {
                if (payload?.hostUserId) act.hostUserId = payload.hostUserId;
                if (payload?.hostUserName) act.hostUserName = payload.hostUserName;
                if (payload?.hostUserAvatar !== undefined) act.hostUserAvatar = payload.hostUserAvatar;
            } else if (action === 'YOUTUBE_TOGGLE_EDIT_PERMISSION') {
                if (payload?.allowEveryoneEdit !== undefined) act.allowEveryoneEdit = payload.allowEveryoneEdit;
            } else if (action === 'YOUTUBE_SYNC_STATE') {
                if (payload?.videoId) act.videoId = payload.videoId;
                if (Array.isArray(payload?.playlist)) act.playlist = payload.playlist;
                if (payload?.hostUserId) act.hostUserId = payload.hostUserId;
                if (payload?.hostUserName) act.hostUserName = payload.hostUserName;
                if (payload?.hostUserAvatar !== undefined) act.hostUserAvatar = payload.hostUserAvatar;
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                if (payload?.isPlaying !== undefined) act.isPlaying = payload.isPlaying;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_QUERY_STATE') {
                if (act.videoId) {
                    const elapsed = (act.isPlaying && act.updatedAt) ? (Date.now() - act.updatedAt) / 1000 : 0;
                    const estimatedTime = Math.max(0, (act.currentTime || 0) + elapsed);
                    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                        channelId,
                        fromSocketId: 'server',
                        fromUserId: 'server',
                        action: 'YOUTUBE_SYNC_STATE',
                        payload: {
                            videoId: act.videoId,
                            playlist: act.playlist || [],
                            hostUserId: act.hostUserId,
                            hostUserName: act.hostUserName,
                            hostUserAvatar: act.hostUserAvatar,
                            allowEveryoneEdit: act.allowEveryoneEdit ?? true,
                            currentTime: estimatedTime,
                            isPlaying: act.isPlaying ?? true,
                        }
                    });
                }
            } else if (action === 'ACTIVITY_QUERY' || action === 'QUERY_ACTIVE_ACTIVITY') {
                if (act.appId && act.joinPolicy?.shareMyActivity !== false) {
                    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                        channelId,
                        fromSocketId: 'server',
                        fromUserId: 'server',
                        action: 'ACTIVITY_LAUNCH',
                        payload: {
                            appId: act.appId,
                            appName: act.appName || act.appId,
                            hostUserId: act.hostUserId,
                            colonyId: act.colonyId,
                            joinPolicy: act.joinPolicy,
                        }
                    });
                }
            } else if (action === 'CHESS_MOVE') {
                act.chessFen = payload?.fen;
                act.chessHistory = payload?.history || [];
                act.chessLastMove = payload?.move;
                act.chessTurn = payload?.turn;
                if (payload?.whitePlayer) act.chessWhitePlayer = payload.whitePlayer;
                if (payload?.blackPlayer) act.chessBlackPlayer = payload.blackPlayer;
            } else if (action === 'CHESS_CLAIM_ROLE') {
                if (payload?.role === 'white') act.chessWhitePlayer = payload.player;
                if (payload?.role === 'black') act.chessBlackPlayer = payload.player;
            } else if (action === 'CHESS_RESET') {
                delete act.chessFen;
                delete act.chessHistory;
                delete act.chessLastMove;
                delete act.chessTurn;
            } else if (action === 'CHESS_QUERY_STATE') {
                if (act.chessFen || act.chessWhitePlayer || act.chessBlackPlayer) {
                    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                        channelId,
                        fromSocketId: 'server',
                        fromUserId: 'server',
                        action: 'CHESS_SYNC_STATE',
                        payload: {
                            fen: act.chessFen,
                            history: act.chessHistory || [],
                            lastMove: act.chessLastMove,
                            turn: act.chessTurn,
                            whitePlayer: act.chessWhitePlayer,
                            blackPlayer: act.chessBlackPlayer
                        }
                    });
                }
            }

            try {
                socket.join(`call_${channelId}`);
            } catch (e) {}

            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                channelId,
                fromSocketId: socket.id,
                fromUserId: socket.data?.activeCallUserId,
                action,
                payload
            });
        });

        const leaveCurrentCall = () => {
            const channelId = socket.data?.activeCallChannelId;
            if (!channelId || !activeCallRooms[channelId]) return;
            activeCallRooms[channelId] = activeCallRooms[channelId].filter(p => p.socketId !== socket.id);
            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_USER_LEFT', {
                channelId,
                socketId: socket.id,
                userId: socket.data?.activeCallUserId
            });
            socket.leave(`call_${channelId}`);
            socket.data.activeCallChannelId = null;

            const room = activeCallRooms[channelId];
            if (room && room.length === 0) {
                delete activeCallRooms[channelId];
                delete activeCallActivities[channelId];
            }
            void kvSet('colony_call_rooms_kv', activeCallRooms);
            const io = socket.server || getIOServer();
            if (io) {
                io.emit('COMMUNITY_CALL_STATE', {
                    channelId,
                    active: (room && room.length > 0) || false,
                    participantCount: room ? room.length : 0,
                    participants: room || []
                });
            }
        };

        socket.on('COMMUNITY_CALL_LEAVE', () => {
            leaveCurrentCall();
        });

        socket.on('disconnect', () => {
            leaveCurrentCall();
        });
    }

    // Attach via onReady hook
    app.addHook('onReady', async () => {
        const io = getIOServer();
        if (io) {
            try {
                app.log.info('[Anticeil Call Engine] Bound to Socket.IO server onReady');
            } catch (e) {}
            io.on('connection', (socket) => {
                attachCallEngineToSocket(socket);
            });
            if (io.sockets && io.sockets.sockets) {
                for (const [_, s] of io.sockets.sockets) {
                    attachCallEngineToSocket(s);
                }
            }
        }
    });

    app.addHook('onClose', async () => {
        clearInterval(schedInterval);
    });
}

module.exports = { setupCommunityApi };
