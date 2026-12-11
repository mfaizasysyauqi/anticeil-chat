"use strict";
const { syncMediaPauseStates } = require("../../../../media/data/repositories/retention.service");
const { maybeSyncExpiredBoostsThrottled } = require("../boost-reset.service");

function registerChunk004(app, __engineCtx) {
async function resolveInviteTarget(ds, rawCode) {
        const cleanCode = String(rawCode || '').trim();
        const lower = cleanCode.toLowerCase();
        if (!lower || __engineCtx.RESERVED_INVITE_CODES.has(lower)) return null;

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

        for (const [hubId, list] of Object.entries(__engineCtx.memoryInvites)) {
            if (!Array.isArray(list)) continue;
            const foundInv = list.find(i => String(i?.code || '').toLowerCase() === lower);
            if (foundInv) {
                const memHub = __engineCtx.memoryHubs.find(h => h.id === hubId && h.id !== 'anticeil');
                if (memHub) return { kind: 'custom', invite: foundInv, hub: memHub };
            }
        }
        const memHub = __engineCtx.memoryHubs.find(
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
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                if (rows?.[0]) return formatHubSummary(rows[0], 1, 'member');
            } catch {}
        }
        return __engineCtx.memoryHubs.find((h) => h && h.id === hubId) || null;
    }
async function resolveHubSystemChannelId(ds, hub, eng) {
        if (!hub?.id) return null;
        const candidateId = eng?.systemChannelId || hub.defaultChannelId || '';
        if (ds && __engineCtx.dbReady) {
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
        const memChs = (__engineCtx.memoryChannels || []).filter(
            (c) => (c.hubId === hub.id || c.colonyId === hub.id) && !c.isDirectMessage && (!c.type || c.type === 'text' || c.type === 'forum')
        );
        if (candidateId && memChs.some((c) => c.id === candidateId)) return candidateId;
        return memChs[0]?.id || null;
    }
    Object.assign(__engineCtx, { resolveInviteTarget, formatHubSummary, WELCOME_SYSTEM_TEMPLATES, normalizeEngagementSettings, loadHubRecordById, resolveHubSystemChannelId });
}

module.exports = { registerChunk004 };
