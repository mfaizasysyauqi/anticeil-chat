import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { clearChannelWatchCache } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

interface UseDisconnectCallParams {
  activeCallChannelId: string | null;
  activeChannel: ColonyChannel | null;
  socket: any;
  colonyChannels: ColonyChannel[];
  channels: ColonyChannel[];
  activeColonyId: string;
  setActiveCallCounts: Dispatch<SetStateAction<Record<string, number>>>;
  setActiveCallChannelId: (id: string | null) => void;
  setSelectedActivityAppId: (appId: string | null) => void;
  setIsActivityOpen: Dispatch<SetStateAction<boolean>>;
  setIsCallPiP: (pip: boolean) => void;
  setActiveChannelId: (id: string) => void;
}

export function useDisconnectCall({
  activeCallChannelId,
  activeChannel,
  socket,
  colonyChannels,
  channels,
  activeColonyId,
  setActiveCallCounts,
  setActiveCallChannelId,
  setSelectedActivityAppId,
  setIsActivityOpen,
  setIsCallPiP,
  setActiveChannelId,
}: UseDisconnectCallParams) {
  return useCallback(() => {
    const channelToLeave = activeCallChannelId || (activeChannel?.type === 'voice' ? activeChannel.id : null);
    if (channelToLeave && socket) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId: channelToLeave,
        action: 'ACTIVITY_STOP',
        payload: {},
      });
      socket.emit('COMMUNITY_VOICE_CALL_LEAVE', { channelId: channelToLeave });
    }
    if (channelToLeave) {
      setActiveCallCounts((prev) => {
        if (!prev[channelToLeave]) return prev;
        const next = { ...prev };
        delete next[channelToLeave];
        return next;
      });
    }
    setActiveCallChannelId(null);
    setSelectedActivityAppId(null);
    setIsActivityOpen(false);
    setIsCallPiP(false);

    if (channelToLeave) {
      clearChannelWatchCache(channelToLeave);
    }
    clearChannelWatchCache();

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('activity');
      window.history.replaceState(null, '', url.toString());
      window.dispatchEvent(new CustomEvent('anticeil_activity_close', { detail: { channelId: channelToLeave } }));
    }

    if (channelToLeave) {
      const currentColonyId = activeColonyId || activeChannel?.colonyId;
      const defaultText =
        colonyChannels.find((c) => (c.type === 'text' || !c.type) && !c.isDirectMessage) ||
        channels.find((c) => (c.colonyId || 'anticeil') === currentColonyId && (c.type === 'text' || !c.type) && !c.isDirectMessage) ||
        channels.find((c) => (c.type === 'text' || !c.type) && !c.isDirectMessage);
      if (defaultText) {
        setActiveChannelId(defaultText.id);
      } else {
        setActiveChannelId('');
      }
    }
  }, [
    activeCallChannelId,
    activeChannel,
    socket,
    colonyChannels,
    channels,
    activeColonyId,
    setActiveCallCounts,
    setActiveCallChannelId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setIsCallPiP,
    setActiveChannelId,
  ]);
}
