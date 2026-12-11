import { useRef, useState, useMemo, useCallback } from 'react';
import { Socket } from 'socket.io-client';
import { type Room } from 'livekit-client';
import {
  acquireMicrophoneStream,
  createProcessedAudioStream,
  type ProcessedAudioHandle,
  type VideoBackgroundHandle,
} from '@/features/voice/utils/voice-media-pipeline';
import { useBadgeTelemetryHeartbeat } from '@/features/badges/index';
import type { CallParticipant } from '@/features/voice/domain/entities/index';
import type { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';
import { useCallActivity } from '@/features/voice/presentation/hooks/use-call-activity';
import { useCallActivitySync } from '@/features/voice/presentation/hooks/use-call-activity-sync';
import { useCallConnectionLifecycle } from '@/features/voice/presentation/hooks/use-call-connection-lifecycle';
import { useCallMediaActions } from '@/features/voice/presentation/hooks/use-call-media-actions';
import { useAfkVoiceMigration } from '@/features/voice/presentation/hooks/use-afk-voice-migration';
import { useVoiceVerificationCode } from '@/features/voice/presentation/hooks/use-voice-verification-code';
import { loadVoiceSettings } from '@/features/voice/presentation/hooks/use-voice-settings';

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
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(true);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isSpeakingLocal, setIsSpeakingLocal] = useState(false);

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

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);

  const {
    activeAppId,
    setActiveAppId,
    activeAppIdRef,
    currentActiveApp,
    currentActiveAppRef,
    handleLaunchApp,
    handleStopActivity,
  } = useCallActivity({
    channel,
    activeColony,
    currentUser,
    initialAppId,
    onToggleActivity,
    onActivityChange,
    roomSocket,
    isStandaloneChannel,
    colonyId,
  });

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

  const screenSharePeer = participants.find((p) => p.isScreenSharing);
  const isAnyoneScreenSharing = isScreenSharing || Boolean(screenSharePeer);
  const activeScreenStream = isScreenSharing ? screenStream : screenSharePeer?.stream || null;

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const processedAudioRef = useRef<ProcessedAudioHandle | null>(null);
  const livekitBgRef = useRef<VideoBackgroundHandle | null>(null);

  const [fallbackUserId] = useState(() => `u_${Math.random().toString(36).slice(2, 9)}`);
  const currentUserId = currentUser?.id || fallbackUserId;
  const currentUserName =
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.email?.split('@')[0] ||
    'Pengguna Anticeil';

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

  useCallConnectionLifecycle({
    isCallActive,
    channel,
    socket,
    isPlusOrAbove,
    currentUser,
    currentUserId,
    currentUserName,
    isMuted,
    isVideoOff,
    isScreenSharing,
    screenStream,
    participants,
    startLocalMedia,
    peerConnections,
    iceCandidateQueues,
    livekitRoomRef,
    livekitBgRef,
    processedAudioRef,
    activeAppIdRef,
    currentActiveAppRef,
    colonyId,
    isStandaloneChannel,
    setParticipants,
    setLocalStream,
    setScreenStream,
    setIsSpeakingLocal,
    setIsMuted,
    setIsLivekitE2eeActive,
    setIsUpgradeModalOpen,
  });

  const {
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
    cameraPreviewStream,
    confirmCameraPreview,
    cancelCameraPreview,
  } = useCallMediaActions({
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
    roomSocket,
    participants,
    livekitRoomRef,
    livekitBgRef,
  });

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

  useAfkVoiceMigration({
    isCallActive,
    channel,
    activeColony,
    socket,
    localStream,
    isSpeakingLocal,
    isScreenSharing,
    isVideoOff,
    setIsMuted,
    livekitRoomRef,
  });

  const { isVoiceE2eeActive, voiceTransportMode, voiceVerificationCode } = useVoiceVerificationCode({
    isCallActive,
    channelId: channel.id,
    currentUserId,
    participants,
    isLivekitE2eeActive,
  });

  return {
    localStream,
    screenStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    currentUserName,
    totalInCall: participants.length + 1,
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
