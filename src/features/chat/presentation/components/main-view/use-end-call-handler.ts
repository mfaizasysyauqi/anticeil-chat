import type React from 'react';
import { clearChannelWatchCache } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export interface EndCallHandlerParams {
  setIsActivityChatSplitOpen: React.Dispatch<React.SetStateAction<boolean>>;
  activeCallChannelId: string | null;
  activeChannel: ColonyChannel | null;
  socket: any;
  handleCreateCallLog?: (log: any) => void;
  currentUser: any;
  friends: { allFriends: any[]; [key: string]: any };
  activeColony: Colony | null;
  selectedActivityAppId: string | null;
  colonyChannels: ColonyChannel[];
  setActiveCallChannelId: (id: string | null) => void;
  setSelectedActivityAppId: (appId: string | null) => void;
  setIsActivityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveChannelId: (id: string) => void;
  callStartTimeRef: React.MutableRefObject<number | null>;
}

export function useEndCallHandler({
  setIsActivityChatSplitOpen,
  activeCallChannelId,
  activeChannel,
  socket,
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
}: EndCallHandlerParams) {
  return () => {
    setIsActivityChatSplitOpen(false);
    const channelToLeave = activeCallChannelId || activeChannel?.id;
    if (channelToLeave && socket) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channelToLeave,
        action: 'ACTIVITY_STOP',
        payload: {},
      });
      socket.emit('COMMUNITY_VOICE_CALL_LEAVE', { channelId: channelToLeave });
    }
    if (activeChannel) {
      const elapsedSec = callStartTimeRef.current
        ? Math.max(1, Math.floor((Date.now() - callStartTimeRef.current) / 1000))
        : 12;
      const mins = Math.floor(elapsedSec / 60);
      const secs = elapsedSec % 60;
      const durationStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      const isDmChannel = Boolean(
        activeChannel.category === 'DIRECT MESSAGES' ||
        activeChannel.isDirectMessage ||
        activeChannel.dmUserId ||
        activeChannel.id.startsWith('dm-'),
      );
      const myId = currentUser?.id ? String(currentUser.id) : '';
      const targetUserId =
        activeChannel.dmUserId && String(activeChannel.dmUserId) !== myId
          ? String(activeChannel.dmUserId)
          : activeChannel.id?.startsWith('dm-')
            ? activeChannel.id.slice(3).split('-').find((p: string) => p !== myId && p !== 'chat')
            : undefined;
      const dmFriend = isDmChannel && targetUserId
        ? friends.allFriends?.find((f: any) => String(f.id) === targetUserId && String(f.id) !== myId)
        : null;
      const myAvatar = currentUser?.imageUrl || currentUser?.avatar || null;
      const peerAvatar = dmFriend?.avatar || dmFriend?.imageUrl || null;
      const safePeerAvatar = peerAvatar && peerAvatar !== myAvatar ? peerAvatar : null;
      handleCreateCallLog?.({
        peerId: targetUserId || activeChannel.id,
        peerName: isDmChannel ? (dmFriend?.name || (activeChannel.name !== 'Direct Message' ? activeChannel.name : 'Teman')) : activeChannel.name,
        peerAvatar: isDmChannel ? safePeerAvatar : (activeColony?.iconUrl || null),
        colonyId: isDmChannel ? undefined : activeColony?.id,
        hubName: isDmChannel ? undefined : activeColony?.name,
        hubIcon: isDmChannel ? undefined : (activeColony?.iconUrl || null),
        isDm: isDmChannel,
        type: 'outgoing',
        isVideo: activeChannel.type === 'voice' || Boolean(selectedActivityAppId),
        duration: durationStr,
      });
    }
    callStartTimeRef.current = null;
    if (channelToLeave) {
      clearChannelWatchCache(channelToLeave);
    }
    clearChannelWatchCache();
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('activity');
      window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
      window.dispatchEvent(
        new CustomEvent('anticeil_activity_close', {
          detail: { channelId: channelToLeave },
        }),
      );
    }
    setActiveCallChannelId(null);
    setSelectedActivityAppId(null);
    setIsActivityOpen(false);
    const defaultTextChannel = colonyChannels.find(
      (c) => (c.type === 'text' || !c.type) && !c.isDirectMessage,
    );
    if (
      defaultTextChannel &&
      (activeChannel?.type === 'voice' || !selectedActivityAppId)
    ) {
      setActiveChannelId(defaultTextChannel.id);
    }
  };
}
