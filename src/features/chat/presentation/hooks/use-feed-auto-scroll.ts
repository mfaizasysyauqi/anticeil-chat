import { useEffect } from 'react';
import type { ColonyMessage } from '@/features/chat/domain/entities/chat-types';

export interface UseFeedAutoScrollOptions {
  activeChannelId?: string;
  messages: ColonyMessage[];
  endRef: React.RefObject<HTMLDivElement | null>;
}

export function useFeedAutoScroll({ activeChannelId, messages, endRef }: UseFeedAutoScrollOptions) {
  const lastMessageId = messages[messages.length - 1]?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeChannelId, lastMessageId, endRef]);
}
