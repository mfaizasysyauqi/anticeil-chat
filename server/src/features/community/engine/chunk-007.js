"use strict";
const { getEffectiveUserPlan, getMaxMessageCharsForPlan } = require("../../billing/order.service");
const { registerMessageMediaAttachments } = require("../../media/retention.service");
const { classifyMessageSensitivity, extractDmPeerId, evaluateDirectMessagePolicy, kvGetMessageRequests, kvSaveMessageRequests } = require("../../users/permissions.service");
const { deliverFollowedChannelCrossposts } = require(".././integrations.service");
const { dispatchUserNotifications } = require(".././notifications-audit.service");
const { loadColonySafetyContext, assertColonyModerationPermission, evaluateColonySafetyContent, verifyChannelAccess } = require(".././moderation.service");
const { persistCoreStoreKv } = require(".././kv-parity.service");

function registerChunk007(app, __engineCtx) {
const createMessageHandler = async (req, reply) => {
        await __engineCtx.ensureTables();
        const { channelId } = req.params;
        const access = await __engineCtx.requireChannelMembership(req, reply, channelId);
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
        if (!__engineCtx.messageRateLimitMap[clientKey]) __engineCtx.messageRateLimitMap[clientKey] = [];
        __engineCtx.messageRateLimitMap[clientKey] = __engineCtx.messageRateLimitMap[clientKey].filter(t => now - t < 5000);
        if (__engineCtx.messageRateLimitMap[clientKey].length >= 5) {
            return reply.status(429).send({ message: 'Terlalu cepat mengirim pesan. Harap tunggu beberapa detik.' });
        }
        __engineCtx.messageRateLimitMap[clientKey].push(now);

        const ds = await __engineCtx.getDb();
        const policyCtx = __engineCtx.buildPolicyCtx(ds);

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

                    if (ds && __engineCtx.dbReady) {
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
        const modCtx = __engineCtx.buildModerationCtx(ds);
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
                let dbRole = __engineCtx.memoryHubMembers?.[resolvedHubId]?.[effectiveSenderId] || null;
                if (!dbRole && ds && __engineCtx.dbReady) {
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

        if (ds && __engineCtx.dbReady) {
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
        if (!__engineCtx.memoryMessages[channelId]) __engineCtx.memoryMessages[channelId] = [];
        __engineCtx.memoryMessages[channelId].push(newMessage);
        await persistCoreStoreKv('messages', __engineCtx.memoryMessages);

        if (app.io) {
            app.io.emit('COMMUNITY_CHAT_MESSAGE', newMessage);
        }
        const isCurrentChannel = true;
        try {
            if (newMessage.replyTo && newMessage.replyTo.senderId && newMessage.replyTo.senderId !== newMessage.senderId) {
                const meta = await __engineCtx.resolveChannelMeta(ds, channelId);
                await dispatchUserNotifications({
                    ds,
                    dbReady: __engineCtx.dbReady,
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
                const meta = await __engineCtx.resolveChannelMeta(ds, channelId);
                if (meta.hubId && meta.hubId !== 'anticeil' && newMessage.senderId !== 'system') {
                    const lowerText = String(newMessage.content || '').toLowerCase();
                    const isEveryone = lowerText.includes('@everyone') || lowerText.includes('@here');
                    const mentionTokens = Array.from(lowerText.matchAll(/@([a-z0-9_.-]{2,32})/g)).map((m) => m[1]);
                    const memberIdsSet = new Set();
                    if (ds && __engineCtx.dbReady) {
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
                    const memMap = __engineCtx.memoryHubMembers[meta.hubId] || {};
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
                                const prof = await __engineCtx.getDbUserProfile(ds, uid).catch(() => null);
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
                                dbReady: __engineCtx.dbReady,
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
                                dbReady: __engineCtx.dbReady,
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
        await __engineCtx.ensureTables();
        const reqUserId = __engineCtx.requireAuth(req, reply);
        if (!reqUserId) return;
        const { id } = req.params;
        const scope = String(req.query?.scope || req.body?.scope || 'everyone').toLowerCase();
        let channelId = null;
        let msgSenderId = null;
        let msgSenderName = null;
        let msgPreview = '';
        const ds = await __engineCtx.getDb();

        if (ds && __engineCtx.dbReady) {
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
            for (const ch in __engineCtx.memoryMessages) {
                const foundMem = __engineCtx.memoryMessages[ch].find(m => m.id === id);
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

        const modCtx = __engineCtx.buildModerationCtx(ds);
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

        if (ds && __engineCtx.dbReady) {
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
        for (const ch in __engineCtx.memoryMessages) {
            const idx = __engineCtx.memoryMessages[ch].findIndex(m => m.id === id);
            if (idx >= 0) {
                channelId = ch;
                __engineCtx.memoryMessages[ch].splice(idx, 1);
                break;
            }
        }
        await persistCoreStoreKv('messages', __engineCtx.memoryMessages);
        if (isModeratorDelete && delMeta.hubId) {
            await __engineCtx.auditAction(req, ds, delMeta.hubId, 'MESSAGE_DELETED', msgSenderName || msgSenderId || id, {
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
    Object.assign(__engineCtx, { createMessageHandler, deleteMessageHandler });
}

module.exports = { registerChunk007 };
