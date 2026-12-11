"use strict";
const { loadUserFullSettings, evaluateRelationship } = require("../../../../users/data/repositories/permissions.service");

function registerChunk001(app, __engineCtx) {
async function handleCallActivityEvent({ data, socket }) {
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
        
    }
    Object.assign(__engineCtx, { handleCallActivityEvent });
}

module.exports = { registerChunk001 };
