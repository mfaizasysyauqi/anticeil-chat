"use strict";
const { getEffectiveUserPlan } = require("../../../../billing/data/repositories/order.service");
const { DEFAULT_PRIVACY_SETTINGS, DEFAULT_ACTIVITY_PRIVACY_SETTINGS, loadUserFullSettings, evaluateRelationship } = require("../../../../users/data/repositories/permissions.service");
const { emitFriendActivityNotifications, resolveActorIdentity } = require("../notifications-audit.service");

function registerChunk052(app, __engineCtx) {
const loadUserProfilePayload = async (ds, targetUserId, viewerId = null) => {
        let basePayload = null;
        if (ds && targetUserId) {
            try {
                let userAvatar = null;
                const uProfile = await __engineCtx.getDbUserProfile(ds, targetUserId);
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
                    basePayload = __engineCtx.buildNormalizedProfilePayload(r, widgets, userAvatar, uProfile);
                } else if (userAvatar || uProfile) {
                    basePayload = __engineCtx.buildNormalizedProfilePayload({}, { showActivity: true, showConnections: true }, userAvatar, uProfile);
                }
            } catch (e) {}
        }
        if (!basePayload) {
            const kvProfile = targetUserId ? await __engineCtx.kvGet(`user_profile_kv_${targetUserId}`, null) : null;
            if (kvProfile && typeof kvProfile === 'object') {
                basePayload = {
                    ...kvProfile,
                    customStatus: kvProfile.customStatus || kvProfile.widgets?.customStatus || undefined,
                    avatarDecoration: kvProfile.avatarDecoration || kvProfile.widgets?.avatarDecoration || 'none',
                };
            } else {
                basePayload = __engineCtx.buildNormalizedProfilePayload({}, { showActivity: true, showConnections: true }, null);
            }
        }

        if (!targetUserId || targetUserId === 'default-user') {
            return basePayload;
        }

        const [rawConns, rawLiveActivity] = await Promise.all([
            __engineCtx.loadUserConnectors(targetUserId).catch(() => []),
            __engineCtx.kvGet(`community_user_activity_${targetUserId}`, null).catch(() => null),
        ]);
        const cleanConns = __engineCtx.sanitizePublicConnections(rawConns);
        const liveActivity = (rawLiveActivity && !rawLiveActivity.hiddenByPrivacy) ? rawLiveActivity : null;

        const viewer = viewerId && viewerId !== 'default-user' ? String(viewerId) : null;
        if (!viewer || viewer === String(targetUserId)) {
            return {
                ...basePayload,
                presence: __engineCtx.resolvePublicPresenceStatus(targetUserId, viewer),
                connections: cleanConns,
                currentActivity: liveActivity,
            };
        }

        try {
            const [rel, targetFull] = await Promise.all([
                evaluateRelationship(__engineCtx.buildPolicyCtx(ds), viewer, targetUserId),
                loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), targetUserId),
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
                    presence: rel.isBlocked ? 'offline' : __engineCtx.resolvePublicPresenceStatus(targetUserId, viewer),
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
                presence: __engineCtx.resolvePublicPresenceStatus(targetUserId, viewer),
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
        const ds = await __engineCtx.getDb();
        const authUserId = __engineCtx.getReqUserId(req);
        const requestedId = req.params?.userId;
        const targetUserId = (requestedId && requestedId !== 'me') ? requestedId : authUserId;
        return reply.send(await loadUserProfilePayload(ds, targetUserId, authUserId));
    };
const updateUserProfileHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const currentUserId = __engineCtx.requireAuth(req, reply);
        if (!currentUserId) return;
        const requestedId = req.params?.userId;
        if (requestedId && requestedId !== 'me' && requestedId !== '@me' && requestedId !== currentUserId) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Anda hanya dapat memperbarui profil Anda sendiri.' });
        }
        const body = req.body || {};
        const gifCandidates = [body.bannerUrl, body.avatarUrl].filter((u) => __engineCtx.isAnimatedGifMedia(u));
        if (gifCandidates.length > 0) {
            const planId = await getEffectiveUserPlan(currentUserId);
            const hasSubscriptionGifAccess = planId === 'nectar_boost' || planId === 'royal_enterprise';
            if (!hasSubscriptionGifAccess) {
                const inv = await __engineCtx.kvGet(`community_shop_inventory_${currentUserId}`, []);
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
        await __engineCtx.persistUserProfileToDbAndKv(ds, currentUserId, body);
        if (currentUserId && currentUserId !== 'me' && currentUserId !== 'default-user') {
            try {
                const actor = await resolveActorIdentity({ req, ds, dbReady: __engineCtx.dbReady, getDbUserProfile: __engineCtx.getDbUserProfile, getReqUserId: __engineCtx.getReqUserId });
                const friendIds = await __engineCtx.resolveAcceptedFriendIds(ds, currentUserId);
                if (friendIds.length > 0) {
                    const updatedParts = [];
                    if (req.body?.bio !== undefined) updatedParts.push('bio');
                    if (req.body?.statusThought !== undefined) updatedParts.push('status');
                    if (req.body?.avatarUrl !== undefined) updatedParts.push('foto profil');
                    if (req.body?.bannerUrl !== undefined || req.body?.bannerColor !== undefined) updatedParts.push('spanduk');
                    const changeSummary = updatedParts.length > 0 ? updatedParts.join(', ') : 'profilnya';
                    await emitFriendActivityNotifications({
                        ds,
                        dbReady: __engineCtx.dbReady,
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
    Object.assign(__engineCtx, { loadUserProfilePayload });
}

module.exports = { registerChunk052 };
