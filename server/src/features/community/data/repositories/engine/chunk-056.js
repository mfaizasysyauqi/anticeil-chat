"use strict";
const { isOfficialPlatformAdmin } = require("../../../../../core/infrastructure/db");

function registerChunk056(app, __engineCtx) {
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

        socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', (data) => __engineCtx.handleCallActivityEvent({ data, socket }));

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
app.addHook('onReady', async () => {
        const io = __engineCtx.getIOServer();
        if (io) {
            try {
                app.log.info('[Anticeil Call Engine] Bound to Socket.IO server onReady');
            } catch (e) {}
            io.on('connection', (socket) => {
                attachCallEngineToSocket(socket);
            });
            if (io.sockets && io.sockets.sockets) {
                for (const [_, s] of io.sockets.sockets) {
                    attachCallEngineToSocket(s);
                }
            }
        }
    });
app.addHook('onClose', async () => {
        clearInterval(__engineCtx.schedInterval);
    });
}

module.exports = { registerChunk056 };
