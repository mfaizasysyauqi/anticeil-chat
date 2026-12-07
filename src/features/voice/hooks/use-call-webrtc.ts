import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { Track, type Room } from 'livekit-client';
import { Bot } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { connectLivekitRoom } from '../services/livekit-room';
import { useCallMediaToggles } from './use-call-media-toggles';
import { useCallActivitySync } from './use-call-activity-sync';
import { DISCORD_APPS, DiscordAppDefinition } from '../data/voice-activities';
import { api } from '@/lib/api';
import { loadVoiceSettings, type VoiceSettingsState } from './use-voice-settings';
import {
  acquireCameraStream,
  acquireMicrophoneStream,
  createProcessedAudioStream,
  createVideoBackgroundStream,
  type ProcessedAudioHandle,
  type VideoBackgroundHandle,
} from '../utils/voice-media-pipeline';
import { playPreviewSound, playVoiceCue } from '@/features/user-settings/utils/sound-preview';
import { notificationsApi } from '@/features/notifications/api/notifications-api';
import { useBadgeTelemetryHeartbeat } from '@/features/badges';
import { isVoiceE2eeEnabled, deriveVoiceVerificationCode } from '@/lib/e2ee';
import { resolveEffectiveStreamQuality } from '@/features/billing/lib/plan-entitlements';
import { resolveCssVarHex } from '@/lib/color-utils';
import { channelWatchStateCache, clearChannelWatchCache } from '../components/activities/hooks/use-youtube-player';
import type { CallParticipant } from '../types';
import type { ColonyChannel, Colony } from '@/chat/chat-types';

const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface UseCallWebRTCOptions {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  isPlusOrAbove: boolean;
  socket: Socket | null;
  isCallActive: boolean;
  initialAppId?: string | null;
  onToggleActivity?: (open?: boolean) => void;
  onActivityChange?: (appId: string | null) => void;
}

export function useCallWebRTC({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove,
  socket,
  isCallActive,
  initialAppId,
  onToggleActivity,
  onActivityChange,
}: UseCallWebRTCOptions) {
  const { t } = useTranslation();
  // Local Media states
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);

  // Remote Peers & WebRTC connections
  const [participants, setParticipants] = useState<CallParticipant[]>([]);
  const peerConnections = useRef<Record<string, RTCPeerConnection>>({});
  const iceCandidateQueues = useRef<Record<string, RTCIceCandidateInit[]>>({});
  const livekitRoomRef = useRef<Room | null>(null);
  const [isLivekitE2eeActive, setIsLivekitE2eeActive] = useState(false);

  const isStandaloneChannel =
    channel.colonyId === 'standalone' || String(channel.id || '').startsWith('standalone-');
  const roomSocket = isStandaloneChannel ? null : socket;

  const colonyId = activeColony?.id || channel.colonyId || 'anticeil';
  const inviteCode = activeColony?.inviteCode || activeColony?.id || channel.colonyId || '';

  // Upgrade modal state for Free Plan 2-person limit
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  // Activities & Games State
  const [activeAppId, setActiveAppId] = useState<string | null>(initialAppId || null);
  const activeAppIdRef = useRef<string | null>(activeAppId);
  activeAppIdRef.current = activeAppId;

  // Dynamically generate invite URL (specific canonical channel route or standalone activity route)
  const callInviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    if (isStandaloneChannel) {
      const targetActivity = activeAppId || String(channel.id || '').replace(/^standalone-/, '');
      return targetActivity
        ? `${window.location.origin}/applications?activity=${encodeURIComponent(targetActivity)}`
        : `${window.location.origin}/applications`;
    }
    const base = `${window.location.origin}/channels/${encodeURIComponent(colonyId)}/${encodeURIComponent(channel.id)}?invite=${encodeURIComponent(inviteCode)}`;
    return activeAppId ? `${base}&activity=${encodeURIComponent(activeAppId)}` : base;
  }, [isStandaloneChannel, colonyId, channel.id, inviteCode, activeAppId]);

  useEffect(() => {
    setActiveAppId(initialAppId || null);
    if (initialAppId) {
      onToggleActivity?.(true);
      onActivityChange?.(initialAppId);
    }
  }, [initialAppId, onToggleActivity, onActivityChange]);

  // Screen Sharing computed states
  const screenSharePeer = participants.find((p) => p.isScreenSharing);
  const isAnyoneScreenSharing = isScreenSharing || Boolean(screenSharePeer);
  const activeScreenStream = isScreenSharing ? screenStream : screenSharePeer?.stream || null;

  const currentActiveApp = useMemo(() => {
    if (!activeAppId) return null;
    const targetId =
      activeAppId === 'youtube'
        ? 'watch-together'
        : activeAppId === 'anticeil-platform' || activeAppId === 'platform' || activeAppId === 'flow'
          ? 'anticeil-flow'
          : activeAppId;
    const standardApp = DISCORD_APPS.find((app) => app.id === targetId);
    if (standardApp) return standardApp;

    const colonyApp = activeColony?.installedApps?.find((a) => a.id === activeAppId);
    if (colonyApp) {
      return {
        id: colonyApp.id,
        title: colonyApp.name,
        bannerTitle: colonyApp.name.toUpperCase(),
        developer: 'Colony Bot',
        category: 'game' as const,
        bannerGradient: 'from-primary via-accent-indigo to-surface-elevated',
        iconBg: 'bg-primary',
        iconColor: 'text-primary-foreground',
        icon: Bot,
        tagline: t('Aplikasi terpasang di Colony'),
        description: t('Aplikasi internal terpasang di koloni {{colony}}', { colony: activeColony?.name || '' }),
        accentColor: resolveCssVarHex('--primary', '#3b82f6'),
      };
    }
    return null;
  }, [activeAppId, activeColony?.installedApps, activeColony?.name, t]);
  const currentActiveAppRef = useRef(currentActiveApp);
  currentActiveAppRef.current = currentActiveApp;

  const handleLaunchApp = (appId: string) => {
    // If switching to a new activity, explicitly auto-stop the old activity first
    if (activeAppId && activeAppId !== appId) {
      clearChannelWatchCache(channel.id);
      roomSocket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channel.id,
        action: 'ACTIVITY_STOP',
        payload: { previousAppId: activeAppId },
      });
    }

    setActiveAppId(appId);
    onToggleActivity?.(true);
    onActivityChange?.(appId);

    const app = DISCORD_APPS.find((a) => a.id === appId);
    roomSocket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'ACTIVITY_LAUNCH',
      payload: {
        appId,
        appName: app?.title || appId,
        colonyId,
        hostUserId: currentUser?.id,
      },
    });
    toast.success(t('Aktivitas {{app}} diluncurkan di panggung panggilan!', { app: app?.title || appId }));
  };

  const handleStopActivity = () => {
    clearChannelWatchCache(channel.id);
    if (!isStandaloneChannel && typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('activity');
      window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
      window.dispatchEvent(
        new CustomEvent('anticeil_activity_close', {
          detail: { channelId: channel.id },
        }),
      );
    }
    setActiveAppId(null);
    onToggleActivity?.(false);
    onActivityChange?.(null);
    roomSocket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'ACTIVITY_STOP',
      payload: {},
    });
    if (!isStandaloneChannel) {
      toast.info(t('Aktivitas dihentikan, kembali ke tampilan kamera utama.'));
    }
  };

  // Audio meters, processed gain & background canvas handles
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processedAudioRef = useRef<ProcessedAudioHandle | null>(null);
  const livekitBgRef = useRef<VideoBackgroundHandle | null>(null);
  const entrancePlayedRef = useRef<string | null>(null);

  const [cameraPreviewStream, setCameraPreviewStream] = useState<MediaStream | null>(null);
  const previewBgRef = useRef<VideoBackgroundHandle | null>(null);
  const previewRawRef = useRef<MediaStream | null>(null);

  const [fallbackUserId] = useState(() => `u_${Math.random().toString(36).slice(2, 9)}`);
  const currentUserId = currentUser?.id || fallbackUserId;
  const currentUserName =
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.email?.split('@')[0] ||
    'Pengguna Anticeil';

  // 1. Initialize Local Media (only acquire audio for voice channels, never force mic on text channels)
  const startLocalMedia = useCallback(async () => {
    if (channel.type !== 'voice' && channel.type !== 'stage') {
      return null;
    }
    try {
      const voiceSettings = loadVoiceSettings();
      const rawStream = await acquireMicrophoneStream(voiceSettings);
      processedAudioRef.current?.cleanup();
      const processed = createProcessedAudioStream(rawStream, voiceSettings);
      processedAudioRef.current = processed;
      const stream = processed.stream;
      if (voiceSettings.pushToTalk) {
        stream.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      setLocalStream(stream);
      setIsVideoOff(true);

      // Speaking detector respecting sensitivityThreshold / autoSensitivity
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        audioContextRef.current = audioCtx;
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyserRef.current = analyser;
        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        let prevSpeaking = false;
        const checkVolume = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
          const avg = sum / dataArray.length;
          const vsNow = loadVoiceSettings();
          const gate = vsNow.autoSensitivity
            ? vsNow.advancedVoiceActivity
              ? 14
              : 18
            : Math.max(4, Math.round(((vsNow.sensitivityThreshold ?? 50) / 100) * 60));
          const nowSpeaking = avg > gate;
          if (nowSpeaking !== prevSpeaking) {
            prevSpeaking = nowSpeaking;
            setIsSpeakingLocal(nowSpeaking);
            window.dispatchEvent(
              new CustomEvent('anticeil_local_speaking_changed', {
                detail: { speaking: nowSpeaking },
              }),
            );
          }
          requestAnimationFrame(checkVolume);
        };
        requestAnimationFrame(checkVolume);
      } catch (audioErr) {
        console.warn('Audio analyser setup failed:', audioErr);
      }

      return stream;
    } catch (err: any) {
      console.warn('Could not acquire audio stream:', err);
      return null;
    }
  }, [channel.type]);

  // 2. WebRTC Peer Connection Factory
  const createPeerConnection = (
    targetSocketId: string,
    peerInfo: CallParticipant,
    isInitiator: boolean,
    currentLocalStream: MediaStream | null,
  ): RTCPeerConnection => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnections.current[targetSocketId] = pc;

    let isMakingOffer = false;
    const sendOffer = async () => {
      try {
        if (pc.signalingState !== 'stable' || isMakingOffer) return;
        isMakingOffer = true;
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        if (pc.signalingState !== 'stable') return;
        await pc.setLocalDescription(offer);
        socket?.emit('COMMUNITY_CALL_SIGNAL', {
          channelId: channel.id,
          targetSocketId,
          fromSocketId: socket?.id,
          signal: offer,
        });
      } catch (err) {
        console.error('Failed to negotiate peer connection', err);
      } finally {
        isMakingOffer = false;
      }
    };

    pc.onnegotiationneeded = sendOffer;

    pc.onicecandidate = (event) => {
      if (event.candidate && socket) {
        socket.emit('COMMUNITY_CALL_SIGNAL', {
          channelId: channel.id,
          targetSocketId,
          fromSocketId: socket.id,
          signal: { candidate: event.candidate },
        });
      }
    };

    pc.ontrack = (event) => {
      const track = event.track;
      const remoteStream = event.streams[0] || new MediaStream([track]);
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.socketId === targetSocketId) {
            const existingTracks = p.stream
              ? p.stream.getTracks().filter((t) => t.id !== track.id && t.kind !== track.kind)
              : [];
            const mergedStream = new MediaStream([...existingTracks, track]);
            return {
              ...p,
              stream: mergedStream,
              hasVideo: mergedStream.getVideoTracks().some((t) => t.readyState === 'live'),
              hasAudio: mergedStream.getAudioTracks().some((t) => t.readyState === 'live'),
            };
          }
          return p;
        }),
      );
    };

    if (currentLocalStream) {
      currentLocalStream.getTracks().forEach((track) => {
        if (track.kind === 'video' && isScreenSharing && screenStream && screenStream.getVideoTracks()[0]) {
          pc.addTrack(screenStream.getVideoTracks()[0], screenStream);
        } else {
          pc.addTrack(track, currentLocalStream);
        }
      });
      if (isScreenSharing && screenStream && screenStream.getVideoTracks()[0] && !currentLocalStream.getVideoTracks().length) {
        pc.addTrack(screenStream.getVideoTracks()[0], screenStream);
      }
    } else if (isScreenSharing && screenStream) {
      screenStream.getTracks().forEach((track) => {
        pc.addTrack(track, screenStream);
      });
    }

    if (isInitiator) {
      setTimeout(() => {
        sendOffer();
      }, 50);
    }

    return pc;
  };

  // 3. Join / Leave Call Lifecycle & Socket Listeners (LiveKit SFU for Colony Voice/Stage, WebRTC Mesh fallback/DM)
  useEffect(() => {
    if (!isCallActive || !channel.id) return;

    let cancelled = false;
    let localMediaStream: MediaStream | null = null;
    let activeLivekitRoom: Room | null = null;
    let cleanupMesh: (() => void) | null = null;

    const startMeshMode = () => {
      if (!socket) return;

      const joinRoom = (stream: MediaStream | null) => {
        localMediaStream = stream;
        const initialHasVideo = !isVideoOff && Boolean(stream?.getVideoTracks().length);
        const initialHasAudio = !isMuted;
        socket.emit(
          'COMMUNITY_CALL_JOIN',
          {
            channelId: channel.id,
            user: {
              id: currentUserId,
              name: currentUserName,
              avatar: currentUser?.imageUrl,
            },
            hasVideo: initialHasVideo,
            hasAudio: initialHasAudio,
            isScreenSharing: false,
            mediaState: {
              hasVideo: initialHasVideo,
              hasAudio: initialHasAudio,
              isScreenSharing: false,
            },
            plan: isPlusOrAbove ? 'plus' : 'free',
          },
          (res: any) => {
            if (res?.success && Array.isArray(res.participants)) {
              res.participants.forEach((existingPeer: any) => {
                setParticipants((prev) => {
                  if (
                    prev.some((p) => p.socketId === existingPeer.socketId) ||
                    existingPeer.socketId === socket?.id ||
                    existingPeer.userId === currentUserId ||
                    (existingPeer.userName && existingPeer.userName.toLowerCase() === currentUserName.toLowerCase())
                  ) {
                    return prev;
                  }
                  const newPeer: CallParticipant = {
                    socketId: existingPeer.socketId,
                    userId: existingPeer.userId,
                    userName: existingPeer.userName,
                    userAvatar: existingPeer.userAvatar,
                    hasVideo: existingPeer.mediaState?.hasVideo ?? existingPeer.hasVideo ?? true,
                    hasAudio: existingPeer.mediaState?.hasAudio ?? existingPeer.hasAudio ?? true,
                    isScreenSharing: existingPeer.mediaState?.isScreenSharing ?? existingPeer.isScreenSharing ?? false,
                  };
                  createPeerConnection(existingPeer.socketId, newPeer, true, localMediaStream);
                  return [...prev, newPeer];
                });
              });
            }
            socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
              channelId: channel.id,
              action: 'ACTIVITY_QUERY',
            });
          },
        );
      };

      startLocalMedia().then((stream) => {
        if (cancelled) {
          stream?.getTracks().forEach((t) => t.stop());
          return;
        }
        if (!socket.connected) {
          socket.connect();
          socket.once('connect', () => {
            joinRoom(stream);
          });
        } else {
          joinRoom(stream);
        }
      });

      const handleUserJoined = (data: {
        socketId: string;
        userId: string;
        userName: string;
        userAvatar?: string;
        mediaState?: { hasVideo?: boolean; hasAudio?: boolean; isScreenSharing?: boolean };
        hasVideo?: boolean;
        hasAudio?: boolean;
        isScreenSharing?: boolean;
        roomSize?: number;
      }) => {
        const roomSize = data.roomSize || 2;
        if (!isPlusOrAbove && roomSize > 2) {
          setIsUpgradeModalOpen(true);
        }

        const hasVideo = data.mediaState?.hasVideo ?? data.hasVideo ?? true;
        const hasAudio = data.mediaState?.hasAudio ?? data.hasAudio ?? true;
        const isScreenSharing = data.mediaState?.isScreenSharing ?? data.isScreenSharing ?? false;

        setParticipants((prev) => {
          if (
            prev.some((p) => p.socketId === data.socketId) ||
            data.socketId === socket?.id ||
            data.userId === currentUserId ||
            (data.userName && data.userName.toLowerCase() === currentUserName.toLowerCase())
          ) {
            return prev;
          }
          const newPeer: CallParticipant = {
            socketId: data.socketId,
            userId: data.userId,
            userName: data.userName,
            userAvatar: data.userAvatar,
            hasVideo,
            hasAudio,
            isScreenSharing,
          };
          createPeerConnection(data.socketId, newPeer, false, localMediaStream);
          return [...prev, newPeer];
        });

        if (activeAppIdRef.current) {
          socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId: channel.id,
            action: 'ACTIVITY_LAUNCH',
            payload: {
              appId: activeAppIdRef.current,
              appName: currentActiveAppRef.current?.title || activeAppIdRef.current,
              colonyId,
              hostUserId: currentUser?.id,
              isSync: true,
            },
          });
        }

        toast.info(t('{{name}} bergabung dalam panggilan.', { name: data.userName }));
      };

      const handleUserLeft = (data: { socketId: string; userId?: string }) => {
        setParticipants((prev) => {
          const leaving = prev.find((p) => p.socketId === data.socketId);
          if (leaving) {
            toast.info(t('{{name}} keluar dari panggilan.', { name: leaving.userName }));
          }
          return prev.filter((p) => p.socketId !== data.socketId);
        });
        if (peerConnections.current[data.socketId]) {
          peerConnections.current[data.socketId].close();
          delete peerConnections.current[data.socketId];
        }
        delete iceCandidateQueues.current[data.socketId];
      };

      const handleSignal = async (data: {
        fromSocketId: string;
        targetSocketId?: string;
        fromUserId?: string;
        signal: any;
      }) => {
        if (data.targetSocketId && socket?.id && data.targetSocketId !== socket.id) {
          return;
        }
        const peerSocketId = data.fromSocketId;
        if (!peerSocketId || peerSocketId === socket?.id) return;

        let pc = peerConnections.current[peerSocketId];
        if (!pc) {
          const dummyPeer: CallParticipant = {
            socketId: peerSocketId,
            userId: data.fromUserId || 'unknown',
            userName: 'Rekan Panggilan',
            hasVideo: true,
            hasAudio: true,
          };
          pc = createPeerConnection(peerSocketId, dummyPeer, false, localMediaStream);
        }

        if (data.signal?.type === 'offer') {
          if (pc.signalingState !== 'stable') {
            try {
              await pc.setLocalDescription({ type: 'rollback' });
            } catch (e) {
              console.warn('Rollback failed:', e);
            }
          }
          await pc.setRemoteDescription(new RTCSessionDescription(data.signal));
          if (iceCandidateQueues.current[peerSocketId]) {
            for (const cand of iceCandidateQueues.current[peerSocketId]) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch (e) {}
            }
            delete iceCandidateQueues.current[peerSocketId];
          }
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('COMMUNITY_CALL_SIGNAL', {
            channelId: channel.id,
            targetSocketId: peerSocketId,
            fromSocketId: socket.id,
            signal: answer,
          });
        } else if (data.signal?.type === 'answer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.signal));
          if (iceCandidateQueues.current[peerSocketId]) {
            for (const cand of iceCandidateQueues.current[peerSocketId]) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch (e) {}
            }
            delete iceCandidateQueues.current[peerSocketId];
          }
        } else if (data.signal?.candidate) {
          if (!pc.remoteDescription) {
            if (!iceCandidateQueues.current[peerSocketId]) {
              iceCandidateQueues.current[peerSocketId] = [];
            }
            iceCandidateQueues.current[peerSocketId].push(data.signal.candidate);
          } else {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(data.signal.candidate));
            } catch (e) {
              console.warn('ICE candidate addition failed:', e);
            }
          }
        }
      };

      const handlePeerMediaUpdated = (data: {
        socketId: string;
        hasVideo?: boolean;
        hasAudio?: boolean;
        isScreenSharing?: boolean;
        isSpeaking?: boolean;
      }) => {
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.socketId !== data.socketId) return p;
            return {
              ...p,
              hasVideo: data.hasVideo !== undefined ? data.hasVideo : p.hasVideo,
              hasAudio: data.hasAudio !== undefined ? data.hasAudio : p.hasAudio,
              isScreenSharing: data.isScreenSharing !== undefined ? data.isScreenSharing : p.isScreenSharing,
            };
          }),
        );
      };

      socket.on('COMMUNITY_CALL_USER_JOINED', handleUserJoined);
      socket.on('COMMUNITY_CALL_USER_LEFT', handleUserLeft);
      socket.on('COMMUNITY_CALL_SIGNAL', handleSignal);
      socket.on('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMediaUpdated);

      cleanupMesh = () => {
        socket.off('COMMUNITY_CALL_USER_JOINED', handleUserJoined);
        socket.off('COMMUNITY_CALL_USER_LEFT', handleUserLeft);
        socket.off('COMMUNITY_CALL_SIGNAL', handleSignal);
        socket.off('COMMUNITY_CALL_PEER_MEDIA_UPDATED', handlePeerMediaUpdated);

        socket.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
        for (const id in peerConnections.current) {
          peerConnections.current[id].close();
        }
        peerConnections.current = {};

        if (localMediaStream) {
          localMediaStream.getTracks().forEach((track) => track.stop());
        }
        setLocalStream(null);
      };
    };

    const announceJoinAndEntrance = () => {
      if (entrancePlayedRef.current === channel.id) return;
      entrancePlayedRef.current = channel.id;
      playVoiceCue('voiceConnected');
      if (isStandaloneChannel) return;

      const vs = loadVoiceSettings();
      const colonySound = vs.entranceSoundsByColony?.[colonyId];
      const chosenSound =
        colonySound && colonySound !== 'none'
          ? colonySound
          : vs.entranceServer === 'all' || vs.entranceServer === colonyId
            ? vs.entranceSound
            : 'none';
      if (chosenSound && chosenSound !== 'none') {
        void playPreviewSound(chosenSound, { isSoundboard: true });
        api
          .post(`/v1/channels/${encodeURIComponent(channel.id)}/soundboard`, {
            soundId: chosenSound,
            soundType: chosenSound,
            name: chosenSound,
            hubId: colonyId,
          })
          .catch(() => {});
      }
    };

    const initCall = async () => {
      if (isStandaloneChannel) {
        const stream = await startLocalMedia();
        if (cancelled) {
          stream?.getTracks().forEach((tr) => tr.stop());
          return;
        }
        localMediaStream = stream;
        cleanupMesh = () => {
          localMediaStream?.getTracks().forEach((tr) => tr.stop());
          setLocalStream(null);
        };
        announceJoinAndEntrance();
        return;
      }

      const shouldUseSfu =
        !channel.isDirectMessage &&
        !channel.isGroupDm &&
        (channel.type === 'voice' || channel.type === 'stage');

      if (channel.userLimit && channel.userLimit > 0 && participants.length >= channel.userLimit) {
        toast.error(t('Batas maksimum {{limit}} peserta di channel ini sudah tercapai.', { limit: channel.userLimit }));
        return;
      }

      if (shouldUseSfu) {
        try {
          const room = await connectLivekitRoom({
            channelId: channel.id,
            channelType: channel.type,
            userId: currentUserId,
            userName: currentUserName,
            userAvatar: currentUser?.imageUrl,
            isMuted,
            isCancelled: () => cancelled,
            onParticipantsChange: setParticipants,
            onLocalStreamChange: setLocalStream,
            onScreenStreamChange: setScreenStream,
            onSpeakingChange: setIsSpeakingLocal,
            onPeerJoined: (name) => {
              playVoiceCue('userJoin');
              toast.info(t('{{name}} bergabung dalam panggilan.', { name }));
            },
            onPeerLeft: (name) => {
              playVoiceCue('userLeave');
              toast.info(t('{{name}} keluar dari panggilan.', { name }));
            },
            onMicPermissionFallback: () => toast.warning(t('Izin mikrofon belum aktif. Anda bergabung sebagai pendengar.')),
            onE2eeStateChanged: (active) => {
              if (!cancelled) setIsLivekitE2eeActive(active);
            },
          });

          if (room) {
            activeLivekitRoom = room;
            livekitRoomRef.current = room;
            setIsLivekitE2eeActive(Boolean((room as any).__anticeilE2eeActive));
            announceJoinAndEntrance();
            socket?.emit('COMMUNITY_CALL_JOIN', {
              channelId: channel.id,
              user: { id: currentUserId, name: currentUserName, avatar: currentUser?.imageUrl },
              hasVideo: false,
              hasAudio: !isMuted,
              isScreenSharing: false,
              isSfu: true,
            });
            return;
          }
        } catch (err) {
          console.warn('[LiveKit] Falling back to WebRTC Mesh:', err);
        }
      }

      if (!cancelled) {
        announceJoinAndEntrance();
        startMeshMode();
      }
    };

    void initCall();

    // Hot-swap devices / gains / backgrounds mid-call + Push-to-Talk + Telemetry
    let lastSettings: VoiceSettingsState = loadVoiceSettings();
    let pttReleaseTimer: ReturnType<typeof setTimeout> | null = null;
    let pttHeld = false;

    const handleSettingsChanged = async (e: Event) => {
      const next = (e as CustomEvent<VoiceSettingsState>).detail || loadVoiceSettings();
      processedAudioRef.current?.updateSettings(next);
      livekitBgRef.current?.updateBackground(
        next.videoBackground || 'none',
        next.customVideoBackgroundUrl,
      );

      const room = livekitRoomRef.current;
      if (room) {
        if (next.inputDeviceId !== lastSettings.inputDeviceId && next.inputDeviceId !== 'default') {
          await room.switchActiveDevice('audioinput', next.inputDeviceId).catch(() => {});
        }
        if (next.cameraDeviceId !== lastSettings.cameraDeviceId && next.cameraDeviceId !== 'default') {
          await room.switchActiveDevice('videoinput', next.cameraDeviceId).catch(() => {});
        }
        if (
          next.echoCancellation !== lastSettings.echoCancellation ||
          next.noiseSuppression !== lastSettings.noiseSuppression ||
          next.automaticGainControl !== lastSettings.automaticGainControl
        ) {
          const micPub = room.localParticipant.getTrackPublication(Track.Source.Microphone);
          await micPub?.audioTrack?.restartTrack({
            deviceId: next.inputDeviceId !== 'default' ? next.inputDeviceId : undefined,
            echoCancellation: next.echoCancellation,
            noiseSuppression: next.noiseSuppression !== 'none',
            autoGainControl: next.automaticGainControl,
          }).catch(() => {});
        }
      } else if (next.inputDeviceId !== lastSettings.inputDeviceId && localMediaStream) {
        try {
          const rawMic = await acquireMicrophoneStream(next);
          processedAudioRef.current?.cleanup();
          const proc = createProcessedAudioStream(rawMic, next);
          processedAudioRef.current = proc;
          const newAudioTrack = proc.stream.getAudioTracks()[0];
          if (newAudioTrack) {
            localMediaStream.getAudioTracks().forEach((tr) => {
              tr.stop();
              localMediaStream?.removeTrack(tr);
            });
            localMediaStream.addTrack(newAudioTrack);
            for (const sId in peerConnections.current) {
              const sender = peerConnections.current[sId]
                .getSenders()
                .find((s) => s.track?.kind === 'audio');
              await sender?.replaceTrack(newAudioTrack).catch(() => {});
            }
          }
        } catch {}
      }
      lastSettings = next;
    };

    const setMicTransmission = (enabled: boolean) => {
      const room = livekitRoomRef.current;
      if (room) {
        void room.localParticipant.setMicrophoneEnabled(enabled).catch(() => {});
      } else {
        localMediaStream?.getAudioTracks().forEach((t) => {
          t.enabled = enabled;
        });
      }
    };

    const handlePttKeyDown = (e: KeyboardEvent) => {
      const vs = loadVoiceSettings();
      if (!vs.pushToTalk) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      const keyMatch = vs.pushToTalkKey || 'Space';
      if ((e.code === keyMatch || e.key === keyMatch) && !pttHeld) {
        pttHeld = true;
        if (pttReleaseTimer) clearTimeout(pttReleaseTimer);
        playVoiceCue('pttActivate');
        setMicTransmission(true);
      }
    };

    const handlePttKeyUp = (e: KeyboardEvent) => {
      const vs = loadVoiceSettings();
      if (!vs.pushToTalk) return;
      const keyMatch = vs.pushToTalkKey || 'Space';
      if (e.code === keyMatch || e.key === keyMatch) {
        pttHeld = false;
        const delay = vs.pttReleaseDelay ?? 200;
        if (pttReleaseTimer) clearTimeout(pttReleaseTimer);
        pttReleaseTimer = setTimeout(() => {
          playVoiceCue('pttDeactivate');
          setMicTransmission(false);
        }, delay);
      }
    };

    const handleDockMute = (e: Event) => {
      const dockMuted = Boolean((e as CustomEvent<{ isMuted?: boolean }>).detail?.isMuted);
      setIsMuted(dockMuted);
      setMicTransmission(!dockMuted);
    };

    const telemetryInterval = setInterval(async () => {
      const vs = loadVoiceSettings();
      if (!vs.debugLogging && !vs.diagnosticPacketCapture) return;
      const peerReports: Record<string, any> = {};
      for (const [id, pc] of Object.entries(peerConnections.current)) {
        try {
          const stats = await pc.getStats();
          peerReports[id] = Array.from(stats.values()).slice(0, 12);
        } catch {}
      }
      const snapshot = {
        timestamp: new Date().toISOString(),
        channelId: channel.id,
        mode: livekitRoomRef.current ? 'livekit_sfu' : 'webrtc_mesh',
        livekitState: livekitRoomRef.current?.state || null,
        participants: participants.length,
        peerReports,
      };
      if (typeof window !== 'undefined') {
        (window as any).__anticeilLatestRtcStats = snapshot;
      }
      if (vs.debugLogging) {
        console.info('[VoiceDebug]', snapshot);
      }
    }, 4000);

    window.addEventListener('anticeil_voice_settings_changed', handleSettingsChanged);
    window.addEventListener('keydown', handlePttKeyDown);
    window.addEventListener('keyup', handlePttKeyUp);
    window.addEventListener('anticeil_mute_changed', handleDockMute);

    return () => {
      cancelled = true;
      clearInterval(telemetryInterval);
      if (pttReleaseTimer) clearTimeout(pttReleaseTimer);
      window.removeEventListener('anticeil_voice_settings_changed', handleSettingsChanged);
      window.removeEventListener('keydown', handlePttKeyDown);
      window.removeEventListener('keyup', handlePttKeyUp);
      window.removeEventListener('anticeil_mute_changed', handleDockMute);
      if (entrancePlayedRef.current === channel.id) {
        entrancePlayedRef.current = null;
        playVoiceCue('voiceDisconnected');
      }
      processedAudioRef.current?.cleanup();
      processedAudioRef.current = null;
      livekitBgRef.current?.cleanup();
      livekitBgRef.current = null;
      if (activeLivekitRoom) {
        socket?.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
        void activeLivekitRoom.disconnect();
        livekitRoomRef.current = null;
      }
      cleanupMesh?.();
      setParticipants([]);
      setLocalStream(null);
      setScreenStream(null);
      setIsLivekitE2eeActive(false);
    };
  }, [isCallActive, channel.id, socket, isPlusOrAbove]);

  // 4. Media Control Actions
  const {
    handleToggleMute: handleMeshToggleMute,
    handleToggleVideo: handleMeshToggleVideo,
    handleToggleScreenShare: handleMeshToggleScreenShare,
  } = useCallMediaToggles({
    localStream,
    setLocalStream,
    screenStream,
    setScreenStream,
    isMuted,
    setIsMuted,
    isVideoOff,
    setIsVideoOff,
    isScreenSharing,
    setIsScreenSharing,
    peerConnections,
    channel,
    socket: roomSocket,
    participants,
  });

  const handleToggleMute = async () => {
    const room = livekitRoomRef.current;
    if (room) {
      const next = !isMuted;
      try {
        await room.localParticipant.setMicrophoneEnabled(!next);
        setIsMuted(next);
        playVoiceCue(next ? 'mute' : 'unmute');
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasAudio: !next,
        });
      } catch {
        toast.error(t('Gagal mengubah status mikrofon. Pastikan izin mikrofon aktif.'));
      }
      return;
    }
    handleMeshToggleMute();
  };

  const executeToggleVideo = async () => {
    const room = livekitRoomRef.current;
    if (room) {
      const turnOn = isVideoOff;
      const nextVideoOff = !turnOn;
      try {
        const vs = loadVoiceSettings();
        if (turnOn) {
          await room.localParticipant.setCameraEnabled(true, {
            deviceId: vs.cameraDeviceId !== 'default' ? vs.cameraDeviceId : undefined,
          });
          setIsVideoOff(false);
          playVoiceCue('cameraOn');
        } else {
          await room.localParticipant.setCameraEnabled(false);
          livekitBgRef.current?.cleanup();
          livekitBgRef.current = null;
          setIsVideoOff(true);
          playVoiceCue('cameraOff');
        }
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          hasVideo: !nextVideoOff,
        });
      } catch {
        toast.error(t('Tidak dapat mengakses kamera. Pastikan izin kamera aktif.'));
      }
      return;
    }
    await handleMeshToggleVideo();
  };

  const closeCameraPreview = () => {
    previewBgRef.current?.cleanup();
    previewBgRef.current = null;
    previewRawRef.current?.getTracks().forEach((t) => t.stop());
    previewRawRef.current = null;
    setCameraPreviewStream(null);
  };

  const handleToggleVideo = async () => {
    const vs = loadVoiceSettings();
    if (isVideoOff && vs.alwaysPreviewVideo && !cameraPreviewStream) {
      try {
        const raw = await acquireCameraStream(vs);
        previewRawRef.current = raw;
        const bg = createVideoBackgroundStream(
          raw,
          vs.videoBackground || 'none',
          vs.customVideoBackgroundUrl,
        );
        previewBgRef.current = bg;
        setCameraPreviewStream(bg.stream);
        return;
      } catch {
        toast.error(t('Tidak dapat mengakses kamera. Pastikan izin kamera aktif.'));
        return;
      }
    }
    await executeToggleVideo();
  };

  const confirmCameraPreview = async () => {
    closeCameraPreview();
    await executeToggleVideo();
  };

  const cancelCameraPreview = () => {
    closeCameraPreview();
  };

  const handleToggleScreenShare = async () => {
    const room = livekitRoomRef.current;
    if (room) {
      const next = !isScreenSharing;
      try {
        const vs = loadVoiceSettings();
        const quality = resolveEffectiveStreamQuality(vs.streamResolution, vs.streamFps);
        await room.localParticipant.setScreenShareEnabled(next, {
          audio: true,
          resolution: {
            width: quality.width,
            height: quality.height,
            frameRate: quality.fps,
          },
        });
        setIsScreenSharing(next);
        playVoiceCue(next ? 'screenShareStart' : 'screenShareStop');
        socket?.emit('COMMUNITY_CALL_TOGGLE_MEDIA', {
          channelId: channel.id,
          isScreenSharing: next,
        });
        if (next && channel?.colonyId) {
          notificationsApi
            .emitActivityNotification({
              activityType: 'stream_started',
              colonyId: channel.colonyId,
              channelId: channel.id,
            })
            .catch(() => {});
        }
      } catch {
        toast.error(t('Berbagi layar dibatalkan atau izin tidak diberikan.'));
      }
      return;
    }
    await handleMeshToggleScreenShare();
  };

  // Activity Socket Sync Events
  useCallActivitySync({
    socket: roomSocket,
    channelId: channel.id,
    colonyId,
    activeAppIdRef,
    currentActiveAppRef,
    setActiveAppId,
    onToggleActivity,
    onActivityChange,
    currentUserId: currentUser?.id,
    participantsCount: participants.length,
  });

  useBadgeTelemetryHeartbeat({
    active: Boolean(isCallActive && isScreenSharing),
    kind: 'stream',
  });

  useBadgeTelemetryHeartbeat({
    active: Boolean(activeAppId),
    kind: 'game',
    gameName: currentActiveApp?.title || activeAppId || undefined,
    appId: activeAppId || undefined,
  });

  // Automatic AFK voice channel migration & mute when idle exceeds Engagement afkTimeout
  const lastActiveRef = useRef<number>(Date.now());
  useEffect(() => {
    if (isSpeakingLocal || isScreenSharing || !isVideoOff) {
      lastActiveRef.current = Date.now();
    }
  }, [isSpeakingLocal, isScreenSharing, isVideoOff]);

  useEffect(() => {
    const afkChannelId = activeColony?.engagementSettings?.afkChannelId;
    const afkTimeoutSec = Number(activeColony?.engagementSettings?.afkTimeout || 0);
    if (!isCallActive || !afkChannelId || afkChannelId === channel.id || afkTimeoutSec <= 0) {
      return;
    }
    lastActiveRef.current = Date.now();
    const markActive = () => {
      lastActiveRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });

    const interval = window.setInterval(() => {
      if (Date.now() - lastActiveRef.current >= afkTimeoutSec * 1000) {
        setIsMuted(true);
        const room = livekitRoomRef.current;
        if (room) {
          void room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
          socket?.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
          void room.disconnect().catch(() => {});
        } else {
          localStream?.getAudioTracks().forEach((tr) => {
            tr.enabled = false;
          });
          socket?.emit('COMMUNITY_CALL_LEAVE', { channelId: channel.id });
        }
        window.dispatchEvent(new CustomEvent('anticeil_mute_changed', { detail: { isMuted: true } }));
        window.dispatchEvent(
          new CustomEvent('anticeil_switch_voice_channel', {
            detail: { targetChannelId: afkChannelId },
          }),
        );
        toast.info(t('Dipindahkan ke saluran tidak aktif dan mikrofon dibisukan karena idle.'));
      }
    }, 10_000);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
    };
  }, [
    isCallActive,
    channel.id,
    activeColony?.engagementSettings?.afkChannelId,
    activeColony?.engagementSettings?.afkTimeout,
    socket,
    localStream,
    t,
  ]);

  const totalInCall = participants.length + 1;
  const isVoiceE2eeActive = Boolean(isVoiceE2eeEnabled() && isLivekitE2eeActive);
  const voiceTransportMode: 'dave_e2ee' | 'dtls_srtp' | 'disabled' = !isVoiceE2eeEnabled()
    ? 'disabled'
    : isLivekitE2eeActive
      ? 'dave_e2ee'
      : 'dtls_srtp';
  const [voiceVerificationCode, setVoiceVerificationCode] = useState('');

  useEffect(() => {
    if (!isCallActive || !isVoiceE2eeActive) {
      setVoiceVerificationCode('');
      return;
    }
    let cancelled = false;
    const participantKeys = [
      currentUserId,
      ...participants.map((p) => p.userId || p.socketId),
    ];
    void deriveVoiceVerificationCode(channel.id, participantKeys).then((code) => {
      if (!cancelled) setVoiceVerificationCode(code);
    });
    return () => {
      cancelled = true;
    };
  }, [isCallActive, isVoiceE2eeActive, channel.id, currentUserId, participants]);

  return {
    localStream,
    screenStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    currentUserName,
    totalInCall,
    isVoiceE2eeActive,
    voiceTransportMode,
    voiceVerificationCode,
    activeAppId,
    currentActiveApp,
    isAnyoneScreenSharing,
    screenSharePeer,
    activeScreenStream,
    callInviteUrl,
    isUpgradeModalOpen,
    setIsUpgradeModalOpen,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
    handleLaunchApp,
    handleStopActivity,
    cameraPreviewStream,
    confirmCameraPreview,
    cancelCameraPreview,
  };
}
