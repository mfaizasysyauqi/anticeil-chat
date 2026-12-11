"use strict";
const { preparePublicWebhookIngest, deliverFollowedChannelCrossposts } = require(".././integrations.service");
const { assertColonyModerationPermission } = require(".././moderation.service");
const { listOfflineUsers } = require(".././kv-parity.service");

function registerChunk011(app, __engineCtx) {
const getMembersHandler = async (req) => {
        const ds = await __engineCtx.getDb();
        const platformId = await __engineCtx.resolvePlatformId(req, ds);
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
const botWebhookHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const ds = await __engineCtx.getDb();
        const body = req.body || {};
        if (!req._webhookAuthorized) {
            const callerId = __engineCtx.getReqUserId(req);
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
                const perm = await assertColonyModerationPermission(req, __engineCtx.buildModerationCtx(ds), reqHubId, 'manage_messages');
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

        const platformId = await __engineCtx.resolvePlatformId(req, ds);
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

        if (ds && __engineCtx.dbReady) {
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
            targetChannel = __engineCtx.memoryChannels.find(c =>
                (rawTargetId && c.id === rawTargetId) ||
                (cleanTarget && c.name.toLowerCase() === cleanTarget)
            );
        }

        // 2. Prevent duplicate channels: Only auto-create if NO channel matches anywhere
        if (!targetChannel) {
            const rawName = String(rawTargetName || rawTargetId || 'general').replace(/^#/, '').trim() || 'general';
            const cleanName = rawName.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'general';

            // Check if ANY channel exists with this name (e.g. general, alerts, etc.)
            if (ds && __engineCtx.dbReady) {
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
                targetChannel = __engineCtx.memoryChannels.find(c => c.name.toLowerCase() === cleanName || c.id === rawName);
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

                if (ds && __engineCtx.dbReady) {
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

                __engineCtx.memoryChannels.push(formattedNewChannel);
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

        if (ds && __engineCtx.dbReady) {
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

        if (!__engineCtx.memoryMessages[channelId]) __engineCtx.memoryMessages[channelId] = [];
        __engineCtx.memoryMessages[channelId].push(newMessage);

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
async function resolveHubDisplayName(ds, hubId) {
        if (!hubId) return 'Colony';
        const mem = __engineCtx.memoryHubs.find(h => h.id === hubId);
        if (mem?.name) return mem.name;
        if (ds && __engineCtx.dbReady) {
            try {
                const rows = await ds.query('SELECT name FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [hubId]);
                if (rows?.[0]?.name) return rows[0].name;
            } catch {}
        }
        return hubId;
    }
async function resolveChannelMeta(ds, channelId) {
        const mem = __engineCtx.memoryChannels.find(c => c.id === channelId);
        let hubId = mem?.hubId || mem?.colonyId || null;
        let channelName = mem?.name || null;
        if ((!hubId || !channelName) && ds && __engineCtx.dbReady && channelId) {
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
        const profile = await __engineCtx.getDbUserProfile(ds, targetUserId).catch(() => null);
        if (profile?.name) return profile.name;
        const kvProf = await __engineCtx.kvGet(`user_profile_kv_${targetUserId}`, null);
        if (kvProf?.displayName || kvProf?.name) return kvProf.displayName || kvProf.name;
        return targetUserId;
    }
    Object.assign(__engineCtx, { getMembersHandler, botWebhookHandler, resolveHubDisplayName, resolveChannelMeta, resolveMemberDisplayName });
}

module.exports = { registerChunk011 };
