"use strict";
const { isOfficialPlatformAdmin } = require("../../../infrastructure/db");
const { loadUserFullSettings, evaluateRelationship } = require("../../users/permissions.service");

function registerChunk048(app, __engineCtx) {
function attachCallEngineToSocket(socket) {
        if (!socket || socket._anticeilCallEngineAttached) return;
        socket._anticeilCallEngineAttached = true;
        try {
            app.log.info({ socketId: socket.id }, '[Anticeil Call Engine] Attached call handlers to socket');
        } catch (e) {}

        socket.on('COMMUNITY_CALL_JOIN', (data, callback) => {
            const { channelId, user, hasVideo, hasAudio, isScreenSharing, plan } = data || {};
            if (!channelId || !user || !user.id) {
                return callback && callback({ success: false, message: 'Invalid payload' });
            }

            if (!__engineCtx.activeCallRooms[channelId]) __engineCtx.activeCallRooms[channelId] = [];
            const room = __engineCtx.activeCallRooms[channelId];
            const isExisting = room.some(p => p.socketId === socket.id);
            const isPlus = Boolean(plan && (plan.includes('plus') || plan.includes('team') || plan.includes('enterprise')));

            // Free Plan Limit: Max 2 participants
            if (!isExisting && room.length >= 2 && !isPlus) {
                return callback && callback({
                    success: false,
                    code: 'UPGRADE_REQUIRED',
                    message: 'Batas peserta Free plan (maksimal 2 orang) tercapai. Upgrade ke Anticeil Plus untuk group call 3+ orang.'
                });
            }

            const resolvedHasVideo = Boolean(hasVideo || data?.mediaState?.hasVideo);
            const resolvedHasAudio = (hasAudio !== undefined ? hasAudio : data?.mediaState?.hasAudio) !== false;
            const resolvedIsScreenSharing = Boolean(isScreenSharing || data?.mediaState?.isScreenSharing);

            const participant = {
                socketId: socket.id,
                userId: user.id,
                userName: user.name || 'Pengguna Anticeil',
                userAvatar: user.avatar || null,
                hasVideo: resolvedHasVideo,
                hasAudio: resolvedHasAudio,
                isScreenSharing: resolvedIsScreenSharing,
                mediaState: {
                    hasVideo: resolvedHasVideo,
                    hasAudio: resolvedHasAudio,
                    isScreenSharing: resolvedIsScreenSharing
                },
                roomSize: room.length + (isExisting ? 0 : 1),
                joinedAt: Date.now()
            };

            const existingIdx = room.findIndex(p => p.socketId === socket.id);
            if (existingIdx >= 0) {
                room[existingIdx] = participant;
            } else {
                room.push(participant);
            }

            socket.join(`call_${channelId}`);
            socket.data.activeCallChannelId = channelId;
            socket.data.activeCallUserId = user.id;

            try {
                app.log.info({ channelId, userId: user.id, socketId: socket.id, roomSize: room.length }, '[Anticeil Call Engine] User joined call room');
            } catch (e) {}

            void __engineCtx.kvSet('colony_call_rooms_kv', __engineCtx.activeCallRooms);
            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_USER_JOINED', participant);
            const io = socket.server || __engineCtx.getIOServer();
            if (io) {
                io.emit('COMMUNITY_CALL_STATE', {
                    channelId,
                    active: true,
                    participantCount: room.length,
                    participants: room
                });
            }

            if (callback) {
                callback({
                    success: true,
                    participants: room.filter(p => p.socketId !== socket.id)
                });
            }
        });

        socket.on('COMMUNITY_CALL_SIGNAL', (data) => {
            const { channelId, targetSocketId, signal } = data || {};
            if (!channelId || !signal) return;
            const payload = {
                channelId,
                fromSocketId: socket.id,
                fromUserId: socket.data?.activeCallUserId,
                signal
            };
            const io = socket.server || __engineCtx.getIOServer();
            if (targetSocketId) {
                if (io) {
                    io.to(targetSocketId).emit('COMMUNITY_CALL_SIGNAL', payload);
                } else {
                    socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_SIGNAL', payload);
                }
            } else {
                socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_SIGNAL', payload);
            }
        });

        socket.on('COMMUNITY_CALL_TOGGLE_MEDIA', (data) => {
            const { channelId, hasVideo, hasAudio, isScreenSharing, isSpeaking } = data || {};
            if (!channelId || !__engineCtx.activeCallRooms[channelId]) return;
            const room = __engineCtx.activeCallRooms[channelId];
            const p = room.find(p => p.socketId === socket.id);
            if (p) {
                if (hasVideo !== undefined) p.hasVideo = hasVideo;
                if (hasAudio !== undefined) p.hasAudio = hasAudio;
                if (isScreenSharing !== undefined) p.isScreenSharing = isScreenSharing;
            }
            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_PEER_MEDIA_UPDATED', {
                socketId: socket.id,
                userId: socket.data?.activeCallUserId,
                hasVideo,
                hasAudio,
                isScreenSharing,
                isSpeaking
            });
        });

        socket.on('COMMUNITY_PRESENCE_UPDATE', async (data) => {
            try {
                const targetUid = socket.data?.userId || socket.data?.activeCallUserId || data?.userId;
                if (!targetUid || targetUid === 'default-user') return;
                const ds = await __engineCtx.getDb();
                await __engineCtx.setUserPresenceStatus(ds, targetUid, data?.status, data?.customText);
            } catch {}
        });

        socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', async (data) => {
            const { channelId, action, payload } = data || {};
            if (!channelId) return;

            if (!__engineCtx.activeCallActivities[channelId]) {
                __engineCtx.activeCallActivities[channelId] = {};
            }
            const act = __engineCtx.activeCallActivities[channelId];

            if (action === 'ACTIVITY_LAUNCH') {
                const hostUid = payload?.hostUserId || socket.data?.activeCallUserId || socket.data?.userId;
                act.appId = payload?.appId;
                act.appName = payload?.appName;
                act.colonyId = payload?.colonyId || act.colonyId || null;
                act.hostUserId = hostUid;
                act.hostUserName = payload?.hostUserName;
                act.hostUserAvatar = payload?.hostUserAvatar;
                if (hostUid && hostUid !== 'default-user') {
                    try {
                        const ds = await __engineCtx.getDb();
                        const { activityPrivacy } = await loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), hostUid);
                        act.joinPolicy = {
                            shareMyActivity: activityPrivacy.shareMyActivity !== false,
                            allowFriendsJoinGame: activityPrivacy.allowFriendsJoinGame !== false,
                            allowVoiceParticipantsJoinGame: activityPrivacy.allowVoiceParticipantsJoinGame !== false,
                            colonyPrivacyMap: activityPrivacy.colonyPrivacyMap || {},
                            activityJoinOverrides: activityPrivacy.activityJoinOverrides || {},
                        };
                    } catch {}
                }
            } else if (action === 'ACTIVITY_JOIN_REQUEST') {
                const requesterId = payload?.userId || socket.data?.activeCallUserId || socket.data?.userId;
                const hostUid = act.hostUserId || payload?.hostUserId;
                const colonyId = payload?.colonyId || act.colonyId || null;
                if (hostUid && requesterId && String(hostUid) !== String(requesterId)) {
                    try {
                        const ds = await __engineCtx.getDb();
                        const [{ activityPrivacy }, rel] = await Promise.all([
                            loadUserFullSettings(__engineCtx.buildPolicyCtx(ds), hostUid),
                            evaluateRelationship(__engineCtx.buildPolicyCtx(ds), requesterId, hostUid, channelId),
                        ]);
                        let isCommunityColony = false;
                        if (colonyId && colonyId !== 'anticeil' && !String(colonyId).startsWith('dm')) {
                            if (ds && __engineCtx.dbReady) {
                                try {
                                    const hRows = await ds.query(
                                        'SELECT is_public, visibility FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
                                        [colonyId]
                                    );
                                    if (hRows?.[0]) {
                                        isCommunityColony = hRows[0].is_public !== false && hRows[0].visibility !== 'private';
                                    }
                                } catch {}
                            } else {
                                const memHub = (__engineCtx.memoryHubs || []).find((h) => h.id === colonyId);
                                if (memHub) {
                                    isCommunityColony = memHub.isPublic !== false && memHub.visibility !== 'private';
                                }
                            }
                        }
                        const roomParticipants = __engineCtx.activeCallRooms[channelId] || [];
                        const inSameVoice = roomParticipants.some((p) => String(p.userId) === String(requesterId));
                        const override = colonyId ? activityPrivacy.activityJoinOverrides?.[colonyId] : undefined;
                        let allowed = false;
                        if (override === false) {
                            allowed = false;
                        } else if (override === true) {
                            allowed = Boolean(rel.areFriends || inSameVoice);
                        } else if (rel.areFriends && activityPrivacy.allowFriendsJoinGame !== false) {
                            allowed = true;
                        } else if (!isCommunityColony && inSameVoice && activityPrivacy.allowVoiceParticipantsJoinGame !== false) {
                            allowed = true;
                        }
                        if (!allowed) {
                            socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                                channelId,
                                fromSocketId: 'server',
                                fromUserId: 'server',
                                action: 'ACTIVITY_JOIN_DENIED',
                                payload: {
                                    appId: act.appId,
                                    reason: 'Pengaturan Privasi Aktivitas host tidak mengizinkan bergabung langsung tanpa permintaan.',
                                },
                            });
                            return;
                        }
                    } catch {}
                }
                socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                    channelId,
                    fromSocketId: 'server',
                    fromUserId: 'server',
                    action: 'ACTIVITY_JOIN_APPROVED',
                    payload: {
                        appId: act.appId,
                        appName: act.appName,
                        hostUserId: hostUid,
                    },
                });
                return;
            } else if (action === 'ACTIVITY_STOP') {
                delete __engineCtx.activeCallActivities[channelId];
            } else if (action === 'YOUTUBE_CHANGE_VIDEO') {
                act.videoId = payload?.videoId;
                act.currentTime = 0;
                act.isPlaying = true;
                act.updatedAt = Date.now();
                if (payload?.hostUserId) act.hostUserId = payload.hostUserId;
            } else if (action === 'YOUTUBE_PLAY') {
                act.isPlaying = true;
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_PAUSE') {
                act.isPlaying = false;
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_SEEK') {
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                if (payload?.isPlaying !== undefined) act.isPlaying = payload.isPlaying;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_TIME_SYNC') {
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                if (payload?.isPlaying !== undefined) act.isPlaying = payload.isPlaying;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_UPDATE_PLAYLIST') {
                if (Array.isArray(payload?.playlist)) act.playlist = payload.playlist;
            } else if (action === 'YOUTUBE_CHANGE_HOST') {
                if (payload?.hostUserId) act.hostUserId = payload.hostUserId;
                if (payload?.hostUserName) act.hostUserName = payload.hostUserName;
                if (payload?.hostUserAvatar !== undefined) act.hostUserAvatar = payload.hostUserAvatar;
            } else if (action === 'YOUTUBE_TOGGLE_EDIT_PERMISSION') {
                if (payload?.allowEveryoneEdit !== undefined) act.allowEveryoneEdit = payload.allowEveryoneEdit;
            } else if (action === 'YOUTUBE_SYNC_STATE') {
                if (payload?.videoId) act.videoId = payload.videoId;
                if (Array.isArray(payload?.playlist)) act.playlist = payload.playlist;
                if (payload?.hostUserId) act.hostUserId = payload.hostUserId;
                if (payload?.hostUserName) act.hostUserName = payload.hostUserName;
                if (payload?.hostUserAvatar !== undefined) act.hostUserAvatar = payload.hostUserAvatar;
                if (typeof payload?.currentTime === 'number') act.currentTime = payload.currentTime;
                if (payload?.isPlaying !== undefined) act.isPlaying = payload.isPlaying;
                act.updatedAt = Date.now();
            } else if (action === 'YOUTUBE_QUERY_STATE') {
                if (act.videoId) {
                    const elapsed = (act.isPlaying && act.updatedAt) ? (Date.now() - act.updatedAt) / 1000 : 0;
                    const estimatedTime = Math.max(0, (act.currentTime || 0) + elapsed);
                    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                        channelId,
                        fromSocketId: 'server',
                        fromUserId: 'server',
                        action: 'YOUTUBE_SYNC_STATE',
                        payload: {
                            videoId: act.videoId,
                            playlist: act.playlist || [],
                            hostUserId: act.hostUserId,
                            hostUserName: act.hostUserName,
                            hostUserAvatar: act.hostUserAvatar,
                            allowEveryoneEdit: act.allowEveryoneEdit ?? true,
                            currentTime: estimatedTime,
                            isPlaying: act.isPlaying ?? true,
                        }
                    });
                }
            } else if (action === 'ACTIVITY_QUERY' || action === 'QUERY_ACTIVE_ACTIVITY') {
                if (act.appId && act.joinPolicy?.shareMyActivity !== false) {
                    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                        channelId,
                        fromSocketId: 'server',
                        fromUserId: 'server',
                        action: 'ACTIVITY_LAUNCH',
                        payload: {
                            appId: act.appId,
                            appName: act.appName || act.appId,
                            hostUserId: act.hostUserId,
                            colonyId: act.colonyId,
                            joinPolicy: act.joinPolicy,
                        }
                    });
                }
            } else if (action === 'CHESS_MOVE') {
                act.chessFen = payload?.fen;
                act.chessHistory = payload?.history || [];
                act.chessLastMove = payload?.move;
                act.chessTurn = payload?.turn;
                if (payload?.whitePlayer) act.chessWhitePlayer = payload.whitePlayer;
                if (payload?.blackPlayer) act.chessBlackPlayer = payload.blackPlayer;
            } else if (action === 'CHESS_CLAIM_ROLE') {
                if (payload?.role === 'white') act.chessWhitePlayer = payload.player;
                if (payload?.role === 'black') act.chessBlackPlayer = payload.player;
            } else if (action === 'CHESS_RESET') {
                delete act.chessFen;
                delete act.chessHistory;
                delete act.chessLastMove;
                delete act.chessTurn;
            } else if (action === 'CHESS_QUERY_STATE') {
                if (act.chessFen || act.chessWhitePlayer || act.chessBlackPlayer) {
                    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                        channelId,
                        fromSocketId: 'server',
                        fromUserId: 'server',
                        action: 'CHESS_SYNC_STATE',
                        payload: {
                            fen: act.chessFen,
                            history: act.chessHistory || [],
                            lastMove: act.chessLastMove,
                            turn: act.chessTurn,
                            whitePlayer: act.chessWhitePlayer,
                            blackPlayer: act.chessBlackPlayer
                        }
                    });
                }
            }

            try {
                socket.join(`call_${channelId}`);
            } catch (e) {}

            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                channelId,
                fromSocketId: socket.id,
                fromUserId: socket.data?.activeCallUserId,
                action,
                payload
            });
        });

        const leaveCurrentCall = () => {
            const channelId = socket.data?.activeCallChannelId;
            if (!channelId || !__engineCtx.activeCallRooms[channelId]) return;
            __engineCtx.activeCallRooms[channelId] = __engineCtx.activeCallRooms[channelId].filter(p => p.socketId !== socket.id);
            socket.to(`call_${channelId}`).emit('COMMUNITY_CALL_USER_LEFT', {
                channelId,
                socketId: socket.id,
                userId: socket.data?.activeCallUserId
            });
            socket.leave(`call_${channelId}`);
            socket.data.activeCallChannelId = null;

            const room = __engineCtx.activeCallRooms[channelId];
            if (room && room.length === 0) {
                delete __engineCtx.activeCallRooms[channelId];
                delete __engineCtx.activeCallActivities[channelId];
            }
            void __engineCtx.kvSet('colony_call_rooms_kv', __engineCtx.activeCallRooms);
            const io = socket.server || __engineCtx.getIOServer();
            if (io) {
                io.emit('COMMUNITY_CALL_STATE', {
                    channelId,
                    active: (room && room.length > 0) || false,
                    participantCount: room ? room.length : 0,
                    participants: room || []
                });
            }
        };

        socket.on('COMMUNITY_CALL_LEAVE', () => {
            leaveCurrentCall();
        });

        socket.on('COMMUNITY_VOICE_CALL_LEAVE', () => {
            leaveCurrentCall();
        });

        socket.on('COMMUNITY_STAGE_EVENT', async (data) => {
            try {
                const payload = data && typeof data === 'object' ? data : {};
                const channelId = String(payload.channelId || '').trim();
                const senderId = socket.data?.activeCallUserId || null;
                const action = String(payload.action || '');
                const allowedActions = [
                    'STAGE_START',
                    'STAGE_END',
                    'STAGE_TOPIC_CHANGE',
                    'STAGE_HAND_RAISE',
                    'STAGE_SPEAKER_PROMOTE',
                    'STAGE_SPEAKER_DEMOTE',
                ];
                if (!channelId || !senderId || !allowedActions.includes(action)) return;

                if (action !== 'STAGE_HAND_RAISE') {
                    const ds = await __engineCtx.getDb();
                    const meta = await __engineCtx.resolveChannelMeta(ds, channelId).catch(() => null);
                    const hubId = meta?.hubId || null;
                    let canModerate = !hubId || hubId === 'anticeil';
                    if (!canModerate) {
                        if (ds && __engineCtx.dbReady) {
                            try {
                                const rows = await ds.query(
                                    'SELECT role FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
                                    [hubId, senderId]
                                );
                                canModerate = ['owner', 'admin', 'moderator'].includes(String(rows?.[0]?.role || ''));
                            } catch {}
                        }
                        if (!canModerate) {
                            canModerate = ['owner', 'admin', 'moderator'].includes(
                                String(__engineCtx.memoryHubMembers?.[hubId]?.[senderId] || '')
                            );
                        }
                    }
                    if (!canModerate && !(await isOfficialPlatformAdmin(senderId))) return;
                }

                const targetUserId =
                    action === 'STAGE_SPEAKER_PROMOTE' || action === 'STAGE_SPEAKER_DEMOTE'
                        ? String(payload.userId || '')
                        : null;
                if (targetUserId === '') return;

                const relay = {
                    channelId,
                    action,
                    ...(typeof payload.topic === 'string' ? { topic: payload.topic.slice(0, 200) } : {}),
                    ...(action === 'STAGE_HAND_RAISE'
                        ? { userId: senderId, isHandRaised: Boolean(payload.isHandRaised) }
                        : {}),
                    ...(targetUserId ? { userId: targetUserId } : {}),
                    senderId,
                    at: new Date().toISOString(),
                };
                const io = socket.server || __engineCtx.getIOServer();
                if (io) io.emit('COMMUNITY_STAGE_EVENT', relay);
            } catch {}
        });

        socket.on('disconnect', () => {
            leaveCurrentCall();
        });
    }
    Object.assign(__engineCtx, { attachCallEngineToSocket });
}

module.exports = { registerChunk048 };
