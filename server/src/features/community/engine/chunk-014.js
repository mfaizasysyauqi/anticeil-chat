"use strict";
const { isOfficialPlatformAdmin } = require("../../../infrastructure/db");
const { getEffectiveUserPlan } = require("../../billing/order.service");
const { syncMediaPauseStates } = require("../../media/retention.service");
const { resolveActorIdentity, buildHubUpdateChanges } = require(".././notifications-audit.service");
const { loadColonySafetyContext } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk014(app, __engineCtx) {
const updateHubHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id } = req.params;
        const body = req.body || {};
        const permHub = await __engineCtx.requireHubPerm(
            req,
            reply,
            id,
            'manage_colony',
            body.safetySettings !== undefined ? { require2faCheck: true } : undefined
        );
        if (!permHub) return;
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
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
            const mem = __engineCtx.memoryHubs.find(h => h.id === id);
            return mem?.engagementSettings;
        })();
        const effectiveEngagementSettings = engagementSettings !== undefined
            ? __engineCtx.normalizeEngagementSettings({
                ...(existingHubEng && typeof existingHubEng === 'object' ? existingHubEng : {}),
                ...(typeof engagementSettings === 'string' ? JSON.parse(engagementSettings) : engagementSettings),
            })
            : undefined;

        let effectiveTier = typeof boostTier === 'number' ? boostTier : (__engineCtx.memoryHubs.find(h => h.id === id)?.boostTier || 0);
        let effectivePlanTier = tier || __engineCtx.memoryHubs.find(h => h.id === id)?.tier || 'free';
        if (ds && __engineCtx.dbReady) {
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
            let currentHubTier = __engineCtx.memoryHubs.find(h => h.id === id)?.tier || 'free';
            if (ds && __engineCtx.dbReady) {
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
                if (__engineCtx.isAnimatedGifMedia(gate.val) && effectiveTier < 2) {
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
                if (await __engineCtx.isInviteCodeTaken(ds, cleaned, id)) {
                    return reply.status(409).send({ error: 'INVITE_CODE_TAKEN', message: `Kode vanity "${cleaned}" sudah digunakan colony lain.` });
                }
            }
            normalizedVanity = cleaned || null;
        }

        const toJsonParam = (v) => v !== undefined ? (typeof v === 'string' ? v : JSON.stringify(v)) : null;

        let prevHubSnapshot = __engineCtx.memoryHubs.find(h => h.id === id) ? { ...__engineCtx.memoryHubs.find(h => h.id === id) } : null;
        if (!prevHubSnapshot && ds && __engineCtx.dbReady) {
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

        if (ds && __engineCtx.dbReady) {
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

        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === id);
        if (idx >= 0) {
            if (name) __engineCtx.memoryHubs[idx].name = name;
            if (description !== undefined) __engineCtx.memoryHubs[idx].description = description;
            if (color) __engineCtx.memoryHubs[idx].color = color;
            if (iconUrl !== undefined) __engineCtx.memoryHubs[idx].iconUrl = iconUrl;
            if (hasServerBanner) __engineCtx.memoryHubs[idx].serverBannerUrl = effectiveServerBanner;
            if (hasProfileBanner) __engineCtx.memoryHubs[idx].bannerUrl = effectiveProfileBanner;
            if (inviteBackgroundUrl !== undefined) __engineCtx.memoryHubs[idx].inviteBackgroundUrl = inviteBackgroundUrl || null;
            if (typeof showBoostProgressBar === 'boolean') __engineCtx.memoryHubs[idx].showBoostProgressBar = showBoostProgressBar;
            if (customInviteVanity !== undefined) __engineCtx.memoryHubs[idx].customInviteVanity = normalizedVanity ?? null;
            if (tags) __engineCtx.memoryHubs[idx].tags = tags;
            if (emojis) __engineCtx.memoryHubs[idx].emojis = emojis;
            if (stickers) __engineCtx.memoryHubs[idx].stickers = stickers;
            if (sounds) __engineCtx.memoryHubs[idx].sounds = sounds;
            if (typeof boostsCount === 'number') __engineCtx.memoryHubs[idx].boostsCount = boostsCount;
            if (typeof boostTier === 'number') __engineCtx.memoryHubs[idx].boostTier = boostTier;
            if (onboarding !== undefined) __engineCtx.memoryHubs[idx].onboarding = onboarding;
            if (safetySettings !== undefined) __engineCtx.memoryHubs[idx].safetySettings = safetySettings;
            if (serverTag !== undefined) __engineCtx.memoryHubs[idx].serverTag = serverTag;
            if (accessSettings !== undefined) __engineCtx.memoryHubs[idx].accessSettings = accessSettings;
            if (installedApps !== undefined) __engineCtx.memoryHubs[idx].installedApps = installedApps;
            if (effectiveEngagementSettings !== undefined) __engineCtx.memoryHubs[idx].engagementSettings = effectiveEngagementSettings;
            if (communitySettings !== undefined) __engineCtx.memoryHubs[idx].communitySettings = communitySettings;
            if (integrations !== undefined) __engineCtx.memoryHubs[idx].integrations = integrations;
            if (derivedIsPublic !== undefined) __engineCtx.memoryHubs[idx].isPublic = derivedIsPublic;
            if (derivedVisibility !== undefined) __engineCtx.memoryHubs[idx].visibility = derivedVisibility;
            if (tier !== undefined) __engineCtx.memoryHubs[idx].tier = tier;
            if (typeof ssoEnabled === 'boolean') __engineCtx.memoryHubs[idx].ssoEnabled = ssoEnabled;
            if (ssoProvider !== undefined) __engineCtx.memoryHubs[idx].ssoProvider = ssoProvider;
            if (allowedEmailDomains !== undefined) __engineCtx.memoryHubs[idx].allowedEmailDomains = allowedEmailDomains;
            if (defaultChannelId !== undefined) __engineCtx.memoryHubs[idx].defaultChannelId = defaultChannelId;
            if (domainVerificationToken !== undefined) __engineCtx.memoryHubs[idx].domainVerificationToken = domainVerificationToken;
            if (typeof domainVerified === 'boolean') __engineCtx.memoryHubs[idx].domainVerified = domainVerified;
            if (typeof ssoEnforced === 'boolean') __engineCtx.memoryHubs[idx].ssoEnforced = ssoEnforced;
        }

        const hubDiff = buildHubUpdateChanges(prevHubSnapshot, { ...body, ...(normalizedVanity !== undefined ? { customInviteVanity: normalizedVanity } : {}) });
        const resolvedHubTarget = name || prevHubSnapshot?.name || await __engineCtx.resolveHubDisplayName(ds, id);
        await __engineCtx.auditAction(req, ds, id, 'HUB_UPDATED', resolvedHubTarget, {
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
        if (ds && __engineCtx.dbReady) {
            try {
                const freshRows = await ds.query(
                    `SELECT h.*, (SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) as members_count
                     FROM anticeil_community_hubs h WHERE h.id = $1 LIMIT 1`,
                    [id]
                );
                if (freshRows && freshRows[0]) {
                    const r = freshRows[0];
                    const realCount = Number(r.members_count || 0) > 0 ? Number(r.members_count) : (r.owner_id ? 1 : 0);
                    updated = __engineCtx.formatHubSummary(r, realCount, 'owner');
                }
            } catch {}
        }
        if (!updated) {
            updated = idx >= 0 ? __engineCtx.memoryHubs[idx] : __engineCtx.formatHubSummary({ id, ...body, customInviteVanity: normalizedVanity, isPublic: derivedIsPublic, visibility: derivedVisibility }, 1, 'owner');
        }
        if (idx < 0 && updated?.id) __engineCtx.memoryHubs.push(updated);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        if (app.io) app.io.emit('COMMUNITY_HUB_UPDATED', updated);
        return updated;
    };
const testEngagementSystemMessageHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const hubId = req.params?.id || req.params?.hubId || req.params?.colonyId;
        const body = req.body || {};
        const kind = body.kind === 'boost' || body.kind === 'tips' ? body.kind : 'welcome';
        const hub = await __engineCtx.loadHubRecordById(ds, hubId);
        if (!hub) {
            return reply.status(404).send({ message: 'Colony tidak ditemukan' });
        }
        const actor = await resolveActorIdentity({
            req,
            ds,
            dbReady: __engineCtx.dbReady,
            getDbUserProfile: __engineCtx.getDbUserProfile,
            getReqUserId: __engineCtx.getReqUserId,
            fallbackName: 'Admin Colony',
        });
        const msg = await __engineCtx.dispatchColonySystemMessage(ds, {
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
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        if (ds && __engineCtx.dbReady) {
            try {
                const res = await ds.query('SELECT onboarding FROM anticeil_community_hubs WHERE id = $1', [targetId]);
                if (res && res.length > 0 && res[0].onboarding) {
                    const parsed = typeof res[0].onboarding === 'string' ? JSON.parse(res[0].onboarding) : res[0].onboarding;
                    return reply.send(parsed);
                }
            } catch (e) {}
        }
        const kvOnb = await __engineCtx.kvGet(`colony_onboarding_${targetId}`, null);
        if (kvOnb) return reply.send(kvOnb);
        const hub = __engineCtx.memoryHubs.find(h => h.id === targetId);
        return reply.send(hub?.onboarding || { enabled: false });
    };
const updateHubOnboardingHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        const onboarding = req.body || {};
        const onboardingJson = JSON.stringify(onboarding);

        if (ds && __engineCtx.dbReady) {
            try {
                await ds.query(
                    'UPDATE anticeil_community_hubs SET onboarding = $1, updated_at = NOW() WHERE id = $2',
                    [onboardingJson, targetId]
                );
            } catch (e) {}
        }
        const idx = __engineCtx.memoryHubs.findIndex(h => h.id === targetId);
        if (idx >= 0) {
            __engineCtx.memoryHubs[idx].onboarding = onboarding;
        }
        await __engineCtx.kvSet(`colony_onboarding_${targetId}`, onboarding);
        await persistCoreStoreKv('hubs', __engineCtx.memoryHubs);
        await __engineCtx.auditAction(req, ds, targetId, 'ONBOARDING_UPDATED', await __engineCtx.resolveHubDisplayName(ds, targetId), { _targetId: targetId, questionsCount: Array.isArray(onboarding?.questions) ? onboarding.questions.length : 0, enabled: Boolean(onboarding?.enabled) });
        if (app.io) {
            app.io.emit('COMMUNITY_ONBOARDING_UPDATED', { hubId: targetId, onboarding });
            if (idx >= 0) app.io.emit('COMMUNITY_HUB_UPDATED', __engineCtx.memoryHubs[idx]);
        }
        return reply.send({ success: true, onboarding });
    };
const completeHubOnboardingHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetId = id || hubId || colonyId;
        const userId = req.principal?.id || req.body?.userId || 'guest';
        const userName = req.principal?.name || req.body?.userName || 'Member';
        const { answers, agreedRules } = req.body || {};

        await __engineCtx.kvSet(`colony_onboarded_${targetId}_${userId}`, { userId, userName, answers, agreedRules, completedAt: new Date().toISOString() });
        await __engineCtx.auditAction(req, ds, targetId, 'MEMBER_ONBOARDED', userName, { _targetId: userId, answers, agreedRules });
        if (app.io) {
            app.io.emit('COMMUNITY_MEMBER_ONBOARDED', { hubId: targetId, userId, userName, answers });
        }
        return reply.send({ success: true, message: 'Onboarding completed successfully' });
    };
const getHubSafetyHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const { id, hubId, colonyId } = req.params;
        const targetHubId = hubId || id || colonyId;
        const ctx = await loadColonySafetyContext(__engineCtx.buildModerationCtx(ds), { hubId: targetHubId });
        return reply.send(ctx.safety);
    };
    Object.assign(__engineCtx, { updateHubHandler, testEngagementSystemMessageHandler, getHubOnboardingHandler, updateHubOnboardingHandler, completeHubOnboardingHandler, getHubSafetyHandler });
}

module.exports = { registerChunk014 };
