import React, { useMemo } from 'react';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { usePermissionsSettings, isIosPlatformClient } from '@/features/user-settings/lib/permissions-evaluator';
import { useChatTranslations } from '@/features/chat/presentation/hooks/use-chat-translations';
import type { ColonyCustomRole } from '@/features/chat/domain/entities/chat-types';
import type { ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view-props';
import { useStageChatWidth } from '@/features/chat/presentation/components/main-view/use-stage-chat-width';
import { useActivityChatSplit } from '@/features/chat/presentation/components/main-view/use-activity-chat-split';
import { useEndCallHandler } from '@/features/chat/presentation/components/main-view/use-end-call-handler';

export function useChatChannelStageState(props: ChatChannelViewProps) {
  const {
    activeChannel,
    isHome,
    activeCallChannelId,
    setActiveCallChannelId,
    isCallPiP,
    isActivityOpen,
    selectedActivityAppId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setActiveChannelId,
    colonyChannels,
    activeColony,
    currentUser,
    friends,
    handleCreateCallLog,
    messageRequests = [],
    displayMembers,
  } = props;

  const callStartTimeRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    if ((activeCallChannelId === activeChannel?.id || activeChannel?.type === 'voice') && !callStartTimeRef.current) {
      callStartTimeRef.current = Date.now();
    } else if (!activeCallChannelId && activeChannel?.type !== 'voice') {
      callStartTimeRef.current = null;
    }
  }, [activeCallChannelId, activeChannel]);

  const [isActivityChatSplitOpen, setIsActivityChatSplitOpen] = React.useState(false);
  const { activitySplitHeight, splitContainerRef, handleSplitPointerDown } = useActivityChatSplit();

  const [colonyRoles, setColonyRoles] = React.useState<ColonyCustomRole[]>([]);
  const chatTranslations = useChatTranslations({
    activeChannel,
    activeColony,
    messages: props.filteredMessages,
    currentUserId: currentUser?.id,
  });
  const {
    roomScope,
    targetLang: trTargetLang,
    autoEnabled: trAutoEnabled,
    canUseAutoTranslate: trCanAuto,
    colonyBoostTier: trBoostTier,
    handleToggleAutoTranslate,
    handleChangeTargetLang,
  } = chatTranslations;

  React.useEffect(() => {
    if (activeColony?.id) {
      colonyApi.getRoles(activeColony.id).then((r) => {
        if (Array.isArray(r)) setColonyRoles(r);
      }).catch(() => {});
    }
  }, [activeColony?.id]);

  React.useEffect(() => {
    if (!isActivityOpen && !selectedActivityAppId && activeCallChannelId !== activeChannel?.id) {
      setIsActivityChatSplitOpen(false);
    }
  }, [activeChannel?.id, activeCallChannelId, isActivityOpen, selectedActivityAppId]);

  React.useEffect(() => {
    if (activeChannel?.type === 'voice' && !isCallPiP && activeCallChannelId !== activeChannel.id) {
      setActiveCallChannelId(activeChannel.id);
    } else if (selectedActivityAppId && isActivityOpen && !activeCallChannelId && activeChannel?.id) {
      setActiveCallChannelId(activeChannel.id);
    }
  }, [activeChannel?.id, activeChannel?.type, isCallPiP, selectedActivityAppId, isActivityOpen, activeCallChannelId, setActiveCallChannelId]);

  const {
    stageContainerRef,
    stageChatWidth,
    isResizingStageChat,
    handleStageChatResizeStart,
    handleStageChatResizeReset,
  } = useStageChatWidth();

  const isDm = Boolean(
    isHome ||
    activeChannel?.category === 'DIRECT MESSAGES' ||
    activeChannel?.isDirectMessage ||
    activeChannel?.id?.startsWith('dm-')
  );

  const perms = usePermissionsSettings();
  const isBlockedOnIosAgeColony = Boolean(
    !isDm &&
      (activeColony?.accessSettings?.ageRestricted || activeColony?.ageRestricted) &&
      isIosPlatformClient() &&
      !perms.allowAgeRestrictedIos,
  );

  const pendingDmRequest = React.useMemo(() => {
    if (!isDm || !activeChannel || !messageRequests || messageRequests.length === 0) return null;
    const dmUserId = activeChannel.dmUserId || (activeChannel.id.startsWith('dm-') ? activeChannel.id.replace('dm-', '') : null);
    if (!dmUserId) return null;
    return messageRequests.find((r: any) => r.userId === dmUserId || r.id === dmUserId || (r.username && activeChannel.name && r.username.toLowerCase() === activeChannel.name.toLowerCase()));
  }, [isDm, activeChannel, messageRequests]);

  const dmPeerDisplayName = useMemo(() => {
    if (!activeChannel) return undefined;
    const isDm = Boolean(
      activeChannel.category === 'DIRECT MESSAGES' ||
      activeChannel.isDirectMessage ||
      activeChannel.id?.startsWith('dm-'),
    );
    if (!isDm) return undefined;
    const isGeneric =
      !activeChannel.name ||
      activeChannel.name.toLowerCase() === 'direct message' ||
      activeChannel.name.toLowerCase() === 'pesan langsung' ||
      activeChannel.name === currentUser?.name;
    if (!isGeneric) {
      return activeChannel.name;
    }
    const myId = currentUser?.id ? String(currentUser.id) : '';
    const targetUserId =
      activeChannel.dmUserId && String(activeChannel.dmUserId) !== myId
        ? String(activeChannel.dmUserId)
        : activeChannel.id?.startsWith('dm-')
          ? activeChannel.id.slice(3).split('-').find((p: string) => p !== myId && p !== 'chat')
          : undefined;
    if (targetUserId) {
      const foundFriend = friends?.allFriends?.find(
        (f: any) => String(f.id) === targetUserId && String(f.id) !== myId,
      );
      if (foundFriend?.name) return foundFriend.name;
      const foundMember = displayMembers?.find(
        (m: any) => String(m.id) === targetUserId && String(m.id) !== myId,
      );
      if (foundMember?.name) return foundMember.name;
    }
    return undefined;
  }, [activeChannel, currentUser, friends?.allFriends, displayMembers]);

  const isCallOrActivityActive = Boolean(
    activeChannel &&
      (activeCallChannelId === activeChannel.id ||
        activeChannel.type === 'voice' ||
        (!activeCallChannelId && isActivityOpen && selectedActivityAppId)) &&
      (isActivityOpen || activeChannel.type === 'voice') &&
      !isCallPiP
  );

  const handleEndCall = useEndCallHandler({
    setIsActivityChatSplitOpen,
    activeCallChannelId,
    activeChannel,
    socket: props.socket,
    handleCreateCallLog,
    currentUser,
    friends,
    activeColony,
    selectedActivityAppId,
    colonyChannels,
    setActiveCallChannelId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setActiveChannelId,
    callStartTimeRef,
  });

  return {
    isActivityChatSplitOpen,
    setIsActivityChatSplitOpen,
    activitySplitHeight,
    splitContainerRef,
    handleSplitPointerDown,
    colonyRoles,
    chatTranslations,
    stageContainerRef,
    stageChatWidth,
    isResizingStageChat,
    handleStageChatResizeStart,
    handleStageChatResizeReset,
    isBlockedOnIosAgeColony,
    pendingDmRequest,
    dmPeerDisplayName,
    isCallOrActivityActive,
    handleEndCall,
    roomScope,
    trTargetLang,
    trAutoEnabled,
    trCanAuto,
    trBoostTier,
    handleToggleAutoTranslate,
    handleChangeTargetLang,
  };
}
