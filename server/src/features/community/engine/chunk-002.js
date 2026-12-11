"use strict";
const { hydrateCommunityMemoryFromKv, persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk002(app, __engineCtx) {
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
            content = `${actorName} baru saja melakukan Boost pada ${hub.name}! ≡ƒÄë (Total: ${Number(boostsCount || hub.boostsCount || 1)} Boost ΓÇó Level ${Number(boostTier ?? hub.boostTier ?? 0)})`;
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

        if (ds && __engineCtx.dbReady) {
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
        if (!__engineCtx.memoryMessages[channelId]) __engineCtx.memoryMessages[channelId] = [];
        __engineCtx.memoryMessages[channelId].push(sysMsg);
        await persistCoreStoreKv('messages', __engineCtx.memoryMessages);

        if (app.io) {
            app.io.emit('COMMUNITY_CHAT_MESSAGE', sysMsg);
        }
        return sysMsg;
    }
async function ensureKvHydrated() {
        await hydrateCommunityMemoryFromKv({
            memoryHubs: __engineCtx.memoryHubs,
            memoryChannels: __engineCtx.memoryChannels,
            memoryMessages: __engineCtx.memoryMessages,
            memoryRoles: __engineCtx.memoryRoles,
            memoryInvites: __engineCtx.memoryInvites,
            memoryBans: __engineCtx.memoryBans,
            memoryHubMembers: __engineCtx.memoryHubMembers,
            memorySounds: __engineCtx.memorySounds,
            memoryStickers: __engineCtx.memoryStickers,
            memoryChannelReads: __engineCtx.memoryChannelReads,
        });
    }
    Object.assign(__engineCtx, { formatHubSummary, normalizeEngagementSettings, loadHubRecordById, dispatchColonySystemMessage, ensureKvHydrated });
}

module.exports = { registerChunk002 };
