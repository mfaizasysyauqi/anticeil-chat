import { useState, useMemo } from 'react';
import type { StageViewProps } from '@/features/voice/presentation/components/stage/stage-types';

export interface UseStageSessionStateParams {
  channel: StageViewProps['channel'];
  activeColony?: StageViewProps['activeColony'];
  currentUser?: StageViewProps['currentUser'];
}

export function useStageSessionState({
  channel,
  activeColony,
  currentUser,
}: UseStageSessionStateParams) {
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
    raisedHandUserIds,
    speakerUserIds,
    isStartStageModalOpen,
    isEndStageModalOpen,
    isChangeTopicModalOpen,
    newTopicInput,
    notifyEveryone,
    setStageStatus,
    setStageTopic,
    setIsMusicPlaying,
    setIsHandRaised,
    setStageNotifMode,
    setShowOwnCamera,
    setShowMessagePreviews,
    setUserRole,
    setRaisedHandUserIds,
    setSpeakerUserIds,
    setIsStartStageModalOpen,
    setIsEndStageModalOpen,
    setIsChangeTopicModalOpen,
    setNewTopicInput,
    setNotifyEveryone,
  };
}
