import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { useTranslation } from '@/core/i18n';
import { useCallWebRTC } from '../../hooks/use-call-webrtc';
import { ambientSynth } from './stage-ambient-synth';
import type { StageViewProps } from './stage-types';
import { partitionStageParticipants } from './stage-participant-partition';

export interface UseStageSessionOptions {
  channel: StageViewProps['channel'];
  activeColony?: StageViewProps['activeColony'];
  currentUser?: StageViewProps['currentUser'];
  socket?: StageViewProps['socket'];
  isPlusOrAbove?: boolean;
  onDisconnect?: () => void;
}

export function useStageSession({
  channel,
  activeColony,
  currentUser,
  socket,
  isPlusOrAbove = false,
  onDisconnect,
}: UseStageSessionOptions) {
  const { t } = useTranslation();
  const userName =
    currentUser?.firstName ||
    currentUser?.email?.split('@')[0] ||
    activeColony?.name ||
    'zmsta';

  const isColonyAdminOrOwner = useMemo(() => {
    if (!currentUser?.id) return false;
    if (activeColony?.ownerId && activeColony.ownerId === currentUser.id) return true;
    const role = (currentUser as any)?.role;
    return role === 'owner' || role === 'admin' || role === 'moderator';
  }, [activeColony?.ownerId, currentUser]);

  const initialTopic = channel.topic || channel.description || `Diskusi #${channel.name}`;
  const [stageStatus, setStageStatus] = useState<'waiting' | 'live'>('waiting');
  const [stageTopic, setStageTopic] = useState<string>(initialTopic);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [stageNotifMode, setStageNotifMode] = useState<'all' | 'mentions' | 'muted'>(() => {
    try {
      const saved = localStorage.getItem('anticeil_stage_notif_mode');
      return saved === 'all' || saved === 'muted' ? saved : 'mentions';
    } catch {
      return 'mentions';
    }
  });
  const [showOwnCamera, setShowOwnCamera] = useState<boolean>(() => {
    try {
      return localStorage.getItem('anticeil_stage_show_own_camera') !== 'false';
    } catch {
      return true;
    }
  });
  const [showMessagePreviews, setShowMessagePreviews] = useState<boolean>(() => {
    try {
      return localStorage.getItem('anticeil_stage_msg_previews') !== 'false';
    } catch {
      return true;
    }
  });
  const [userRole, setUserRole] = useState<'moderator' | 'speaker' | 'audience'>(
    isColonyAdminOrOwner ? 'moderator' : 'audience',
  );

  const [raisedHandUserIds, setRaisedHandUserIds] = useState<Set<string>>(new Set());
  const [speakerUserIds, setSpeakerUserIds] = useState<Set<string>>(new Set());

  const [isStartStageModalOpen, setIsStartStageModalOpen] = useState(false);
  const [isEndStageModalOpen, setIsEndStageModalOpen] = useState(false);
  const [isChangeTopicModalOpen, setIsChangeTopicModalOpen] = useState(false);
  const [newTopicInput, setNewTopicInput] = useState(initialTopic);
  const [notifyEveryone, setNotifyEveryone] = useState(true);

  const {
    localStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    isAnyoneScreenSharing,
    activeScreenStream,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
  } = useCallWebRTC({
    channel,
    activeColony,
    currentUser,
    isPlusOrAbove: !!isPlusOrAbove,
    socket: socket ?? null,
    isCallActive: stageStatus === 'live',
  });

  useEffect(() => {
    let isMounted = true;
    api
      .get(`/v1/colony/channels/${channel.id}/stage`)
      .then((res: any) => {
        if (isMounted && res) {
          if (res.status === 'live' || res.status === 'waiting') {
            setStageStatus(res.status);
          }
          if (res.topic) {
            setStageTopic(res.topic);
            setNewTopicInput(res.topic);
          }
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [channel.id]);

  useEffect(() => {
    if (!socket) return;
    const handleStageEvent = (event: any) => {
      if (!event || event.channelId !== channel.id) return;
      if (event.action === 'STAGE_START') {
        setStageStatus('live');
        if (event.topic) {
          setStageTopic(event.topic);
          setNewTopicInput(event.topic);
        }
        toast.info(t('Stage telah dimulai: {{topic}}', { topic: event.topic || channel.name }));
      } else if (event.action === 'STAGE_END') {
        setStageStatus('waiting');
        toast.info(t('Stage telah diakhiri oleh moderator'));
      } else if (event.action === 'STAGE_TOPIC_CHANGE') {
        if (event.topic) {
          setStageTopic(event.topic);
          setNewTopicInput(event.topic);
        }
      } else if (event.action === 'STAGE_HAND_RAISE') {
        setRaisedHandUserIds((prev) => {
          const next = new Set(prev);
          if (event.isHandRaised) {
            next.add(event.userId);
          } else {
            next.delete(event.userId);
          }
          return next;
        });
      } else if (event.action === 'STAGE_SPEAKER_PROMOTE') {
        if (event.userId === currentUser?.id) {
          setUserRole('speaker');
          toast.success(t('Anda telah dipromosikan menjadi pembicara!'));
        }
        setSpeakerUserIds((prev) => new Set([...prev, event.userId]));
      } else if (event.action === 'STAGE_SPEAKER_DEMOTE') {
        if (event.userId === currentUser?.id) {
          setUserRole('audience');
          toast.info(t('Anda kembali menjadi audiens'));
        }
        setSpeakerUserIds((prev) => {
          const next = new Set(prev);
          next.delete(event.userId);
          return next;
        });
      }
    };

    socket.on('COMMUNITY_STAGE_EVENT', handleStageEvent);
    return () => {
      socket.off('COMMUNITY_STAGE_EVENT', handleStageEvent);
    };
  }, [socket, channel.id, currentUser?.id, t]);

  const { speakers, audience } = useMemo(
    () =>
      partitionStageParticipants({
        userRole,
        currentUser,
        userName,
        isSpeakingLocal,
        isMuted,
        isVideoOff,
        isColonyAdminOrOwner,
        localStream,
        isHandRaised,
        participants,
        speakerUserIds,
        raisedHandUserIds,
      }),
    [
    userRole,
    currentUser?.id,
    currentUser?.imageUrl,
    userName,
    isSpeakingLocal,
    isMuted,
    isVideoOff,
    isColonyAdminOrOwner,
    localStream,
    isHandRaised,
    participants,
    speakerUserIds,
    raisedHandUserIds,
  ]);

  const activeSpeakingCount = useMemo(() => {
    return speakers.filter((s) => s.isSpeaking).length;
  }, [speakers]);

  const boostTier = activeColony?.boostTier || 0;
  const isVideoActiveOnStage = speakers.some((s) => s.isCameraOn) || isAnyoneScreenSharing;
  const maxStageAudience =
    boostTier >= 3
      ? isVideoActiveOnStage
        ? 300
        : 10000
      : boostTier >= 2
      ? isVideoActiveOnStage
        ? 150
        : 5000
      : isVideoActiveOnStage
      ? 50
      : 1000;

  const handleStageToggleVideo = () => {
    const currentVideoSpeakers = speakers.filter((s) => s.isCameraOn && !s.isLocal).length;
    if (isVideoOff && currentVideoSpeakers >= 5) {
      toast.error(t('Batas pembicara video di Stage tercapai (Maksimal 5 pembicara dengan video)'));
      return;
    }
    handleToggleVideo();
  };

  useEffect(() => {
    if (isMusicPlaying) {
      ambientSynth.start();
    } else {
      ambientSynth.stop();
    }
    return () => {
      ambientSynth.stop();
    };
  }, [isMusicPlaying]);

  const toggleMusic = () => {
    setIsMusicPlaying((prev) => !prev);
    toast.success(isMusicPlaying ? t('Musik latar dihentikan') : t('Musik latar dimainkan 🎵'));
  };

  const handlePromoteAudienceMember = (targetUserId: string, targetName: string) => {
    setSpeakerUserIds((prev) => new Set([...prev, targetUserId]));
    setRaisedHandUserIds((prev) => {
      const next = new Set(prev);
      next.delete(targetUserId);
      return next;
    });
    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_SPEAKER_PROMOTE',
      userId: targetUserId,
    });
    toast.success(t('{{name}} diundang ke panggung sebagai pembicara', { name: targetName }));
  };

  const handleStartStage = async () => {
    if (!newTopicInput.trim()) {
      toast.error(t('Topik Stage tidak boleh kosong'));
      return;
    }
    const finalTopic = newTopicInput.trim();
    setStageTopic(finalTopic);
    setStageStatus('live');
    setUserRole(isColonyAdminOrOwner ? 'moderator' : 'speaker');
    setIsStartStageModalOpen(false);

    try {
      await api.post(`/v1/colony/channels/${channel.id}/stage/start`, {
        topic: finalTopic,
        notifyEveryone,
      });
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_START',
      topic: finalTopic,
      startedBy: currentUser?.id,
      notifyEveryone,
    });

    toast.success(t('Stage berhasil dimulai! 🎙️'));
  };

  const handleEndStage = async () => {
    setStageStatus('waiting');
    setIsEndStageModalOpen(false);
    ambientSynth.stop();
    setIsMusicPlaying(false);

    try {
      await api.post(`/v1/colony/channels/${channel.id}/stage/end`);
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_END',
    });

    toast.info(t('Stage telah diakhiri untuk semua orang'));
    onDisconnect?.();
  };

  const handleToggleHandRaise = async () => {
    const next = !isHandRaised;
    setIsHandRaised(next);

    try {
      await api.post(`/v1/colony/channels/${channel.id}/stage/hand-raise`, {
        userId: currentUser?.id || 'usr_me',
        isHandRaised: next,
      });
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_HAND_RAISE',
      userId: currentUser?.id,
      isHandRaised: next,
    });

    toast.success(next ? t('Tangan diangkat! Moderator telah diberitahu ✋') : t('Batal mengangkat tangan'));
  };

  const handleSaveTopic = async () => {
    if (!newTopicInput.trim()) return;
    const finalTopic = newTopicInput.trim();
    setStageTopic(finalTopic);
    setIsChangeTopicModalOpen(false);

    try {
      await api.put(`/v1/colony/channels/${channel.id}/stage/topic`, {
        topic: finalTopic,
      });
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_TOPIC_CHANGE',
      topic: finalTopic,
    });

    toast.success(t('Topik Stage diperbarui!'));
  };

  const handleContinueWithoutStarting = () => {
    setStageStatus('live');
    setUserRole('audience');
    if (!isMuted) {
      handleToggleMute();
    }
    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_SPEAKER_DEMOTE',
      userId: currentUser?.id,
    });
    toast.success(t('Bergabung sebagai audiens'));
  };

  return {
    userName,
    isColonyAdminOrOwner,
    stageStatus,
    stageTopic,
    isMusicPlaying,
    isHandRaised,
    stageNotifMode,
    showOwnCamera,
    showMessagePreviews,
    userRole,
    isStartStageModalOpen,
    isEndStageModalOpen,
    isChangeTopicModalOpen,
    newTopicInput,
    notifyEveryone,
    isMuted,
    isVideoOff,
    isScreenSharing,
    participants,
    isAnyoneScreenSharing,
    activeScreenStream,
    speakers,
    audience,
    activeSpeakingCount,
    maxStageAudience,
    handleToggleMute,
    handleToggleScreenShare,
    handleStageToggleVideo,
    toggleMusic,
    handlePromoteAudienceMember,
    handleStartStage,
    handleEndStage,
    handleToggleHandRaise,
    handleSaveTopic,
    handleContinueWithoutStarting,
    setIsStartStageModalOpen,
    setIsEndStageModalOpen,
    setIsChangeTopicModalOpen,
    setNewTopicInput,
    setNotifyEveryone,
    setStageNotifMode,
    setUserRole,
    setShowOwnCamera,
    setShowMessagePreviews,
  };
}
