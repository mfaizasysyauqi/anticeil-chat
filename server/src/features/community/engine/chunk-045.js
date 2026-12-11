"use strict";
const { getEffectiveUserPlan } = require("../../billing/order.service");
const { clampUserSettingsWithFamilySafeguards } = require("../../family/family.service");
const { DEFAULT_PERMISSIONS_SETTINGS, DEFAULT_PRIVACY_SETTINGS, DEFAULT_ACTIVITY_PRIVACY_SETTINGS, syncPrivacyAndPermissions } = require("../../users/permissions.service");
const { DEFAULT_NOTIFICATION_SETTINGS, emitFriendActivityNotifications, resolveActorIdentity } = require(".././notifications-audit.service");

function registerChunk045(app, __engineCtx) {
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
                const existing = await __engineCtx.loadUserProfilePayload(ds, currentUserId);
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
        return __engineCtx.getUserProfileHandler(req, reply);
    };
app.get('/v1/users/me/profile', __engineCtx.getUserProfileHandler);
app.put('/v1/users/me/profile', updateUserProfileHandler);
app.get('/v1/users/:userId/profile', __engineCtx.getUserProfileHandler);
app.put('/v1/users/:userId/profile', updateUserProfileHandler);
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
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const authUserId = __engineCtx.requireAuth(req, reply);
        if (!authUserId) return;
        const requestedId = req.params?.userId;
        if (requestedId && requestedId !== 'me' && requestedId !== '@me' && requestedId !== authUserId) {
            return reply.status(403).send({ error: 'FORBIDDEN', message: 'Akses pengaturan pengguna lain ditolak.' });
        }
        const currentUserId = authUserId;
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1', [currentUserId]);
                if (rows && rows.length > 0 && rows[0].settings) {
                    const saved = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
                    const merged = normalizeVoiceVideoSettings(syncPrivacyAndPermissions(mergeUserSettingsObject(DEFAULT_USER_SETTINGS, saved)));
                    return reply.send(await clampUserSettingsWithFamilySafeguards(currentUserId, merged));
                }
            } catch (e) {}
        }
        const kvSaved = await __engineCtx.kvGet(`user_settings_kv_${currentUserId}`, null);
        if (kvSaved && typeof kvSaved === 'object') {
            const merged = normalizeVoiceVideoSettings(syncPrivacyAndPermissions(mergeUserSettingsObject(DEFAULT_USER_SETTINGS, kvSaved)));
            return reply.send(await clampUserSettingsWithFamilySafeguards(currentUserId, merged));
        }
        return reply.send(await clampUserSettingsWithFamilySafeguards(currentUserId, normalizeVoiceVideoSettings(syncPrivacyAndPermissions(DEFAULT_USER_SETTINGS))));
    };
    Object.assign(__engineCtx, { DEFAULT_USER_SETTINGS, mergeUserSettingsObject, normalizeVoiceVideoSettings, getUserSettingsHandler });
}

module.exports = { registerChunk045 };
