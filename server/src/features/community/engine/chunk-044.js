"use strict";
const { DEFAULT_PRIVACY_SETTINGS, DEFAULT_ACTIVITY_PRIVACY_SETTINGS, loadUserFullSettings, evaluateRelationship } = require("../../users/permissions.service");

function registerChunk044(app, __engineCtx) {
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
    Object.assign(__engineCtx, { persistUserProfileToDbAndKv, loadUserProfilePayload, getUserProfileHandler });
}

module.exports = { registerChunk044 };
