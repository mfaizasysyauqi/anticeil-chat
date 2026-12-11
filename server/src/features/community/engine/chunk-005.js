"use strict";
const { hydrateCommunityMemoryFromKv, persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk005(app, __engineCtx) {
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

        const hub = inputHub?.id ? inputHub : await __engineCtx.loadHubRecordById(ds, inputHubId);
        if (!hub || hub.id === 'anticeil') return null;
        const eng = __engineCtx.normalizeEngagementSettings(hub.engagementSettings || hub.engagement_settings);

        if (!force) {
            if (kind === 'welcome' && !eng.sendWelcomeMessage) return null;
            if (kind === 'boost' && !eng.sendBoostMessage) return null;
            if (kind === 'tips' && !eng.sendSetupTips) return null;
        }

        const channelId = explicitChannelId || await __engineCtx.resolveHubSystemChannelId(ds, hub, eng);
        if (!channelId) return null;

        let content = '';
        let systemData = {
            kind,
            colonyId: hub.id,
            colonyName: hub.name,
        };

        if (kind === 'welcome') {
            const tpl = __engineCtx.WELCOME_SYSTEM_TEMPLATES[Math.floor(Math.random() * __engineCtx.WELCOME_SYSTEM_TEMPLATES.length)];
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
async function ensureTablesCoreSchema(ds) {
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
    }
    Object.assign(__engineCtx, { dispatchColonySystemMessage, ensureKvHydrated, ensureTablesCoreSchema });
}

module.exports = { registerChunk005 };
