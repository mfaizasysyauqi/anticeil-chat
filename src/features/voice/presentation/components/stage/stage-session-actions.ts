import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { ambientSynth } from '@/features/voice/presentation/components/stage/stage-ambient-synth';
import type { StageViewProps } from '@/features/voice/presentation/components/stage/stage-types';

export interface CreateStageSessionActionsParams {
  t: (text: string, params?: Record<string, any>) => string;
  channel: StageViewProps['channel'];
  currentUser?: StageViewProps['currentUser'];
  socket?: StageViewProps['socket'];
  onDisconnect?: () => void;
  isColonyAdminOrOwner: boolean;
  newTopicInput: string;
  notifyEveryone: boolean;
  isMusicPlaying: boolean;
  isHandRaised: boolean;
  isMuted: boolean;
  handleToggleMute: () => void;
  setStageTopic: (topic: string) => void;
  setStageStatus: (status: 'waiting' | 'live') => void;
  setUserRole: (role: 'moderator' | 'speaker' | 'audience') => void;
  setIsStartStageModalOpen: (open: boolean) => void;
  setIsEndStageModalOpen: (open: boolean) => void;
  setIsChangeTopicModalOpen: (open: boolean) => void;
  setIsMusicPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setIsHandRaised: (raised: boolean) => void;
  setSpeakerUserIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  setRaisedHandUserIds: React.Dispatch<React.SetStateAction<Set<string>>>;
}

export function createStageSessionActions({
  t,
  channel,
  currentUser,
  socket,
  onDisconnect,
  isColonyAdminOrOwner,
  newTopicInput,
  notifyEveryone,
  isMusicPlaying,
  isHandRaised,
  isMuted,
  handleToggleMute,
  setStageTopic,
  setStageStatus,
  setUserRole,
  setIsStartStageModalOpen,
  setIsEndStageModalOpen,
  setIsChangeTopicModalOpen,
  setIsMusicPlaying,
  setIsHandRaised,
  setSpeakerUserIds,
  setRaisedHandUserIds,
}: CreateStageSessionActionsParams) {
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
    toggleMusic,
    handlePromoteAudienceMember,
    handleStartStage,
    handleEndStage,
    handleToggleHandRaise,
    handleSaveTopic,
    handleContinueWithoutStarting,
  };
}
