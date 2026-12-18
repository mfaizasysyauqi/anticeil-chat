import { useEffect, useRef } from 'react';
import type { ColonyMessage } from '@/core/types';

export interface UseFeedAutoScrollOptions {
  activeChannelId?: string;
  messages: ColonyMessage[];
  endRef: React.RefObject<HTMLDivElement>;
  unreadCount?: number;
}

export function useFeedAutoScroll({
  activeChannelId,
  messages,
  endRef,
  unreadCount = 0,
}: UseFeedAutoScrollOptions) {
  const lastMessageId = messages[messages.length - 1]?.id;
  const openedChannelRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeChannelId) return;

    const isOpeningChannel = openedChannelRef.current !== activeChannelId;
    if (!isOpeningChannel) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (unreadCount > 0) {
      const divider = document.getElementById('anticeil-unread-divider');
      if (divider) {
        openedChannelRef.current = activeChannelId;
        divider.scrollIntoView({ behavior: 'auto', block: 'center' });
        return;
      }
      if (messages.length === 0) {
        return;
      }
    }

    openedChannelRef.current = activeChannelId;
    endRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [activeChannelId, lastMessageId, unreadCount, messages.length, endRef]);
}
