"use strict";
const { getEffectiveUserPlan } = require("../../billing/order.service");
const { DEFAULT_PRIVACY_SETTINGS, DEFAULT_ACTIVITY_PRIVACY_SETTINGS, loadUserFullSettings, evaluateRelationship } = require("../../users/permissions.service");
const { emitFriendActivityNotifications, resolveActorIdentity } = require(".././notifications-audit.service");

function registerChunk032(app, __engineCtx) {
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
                    basePayload = buildNormalizedProfilePayload(r, widgets, userAvatar, uProfile);
                } else if (userAvatar || uProfile) {
                    basePayload = buildNormalizedProfilePayload({}, { showActivity: true, showConnections: true }, userAvatar, uProfile);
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
                basePayload = buildNormalizedProfilePayload({}, { showActivity: true, showConnections: true }, null);
            }
        }

        if (!targetUserId || targetUserId === 'default-user') {
            return basePayload;
        }

        const [rawConns, rawLiveActivity] = await Promise.all([
            __engineCtx.loadUserConnectors(targetUserId).catch(() => []),
            __engineCtx.kvGet(`community_user_activity_${targetUserId}`, null).catch(() => null),
        ]);
        const cleanConns = sanitizePublicConnections(rawConns);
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
        await persistUserProfileToDbAndKv(ds, currentUserId, body);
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
    Object.assign(__engineCtx, { persistUserProfileToDbAndKv, loadUserProfilePayload });
}

module.exports = { registerChunk032 };
