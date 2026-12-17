import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { ColonyMessage } from '@/core/types';
import { messagesApi } from '@/features/chat/data/datasources/chat-api';;

const MESSAGES_PAGE_SIZE = 200;

export interface UseOlderMessagesPagingOptions {
  activeChannelId?: string;
  messages: ColonyMessage[];
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
}

export function useOlderMessagesPaging({
  activeChannelId,
  messages,
  setMessagesMap,
}: UseOlderMessagesPagingOptions) {
  const [olderMessagePages, setOlderMessagePages] = useState<
    Record<string, { hasMore: boolean; isLoading: boolean }>
  >({});
  const loadingOlderRef = useRef(false);
  const activeOlderPage = activeChannelId ? olderMessagePages[activeChannelId] : undefined;
  const hasMoreOlderMessages = activeOlderPage
    ? activeOlderPage.hasMore
    : messages.length >= MESSAGES_PAGE_SIZE;
  const isLoadingOlderMessages = Boolean(activeOlderPage?.isLoading);

  const loadOlderMutation = useMutation({
    mutationFn: ({ channelId, before }: { channelId: string; before: string }) =>
      messagesApi.getMessages(channelId, { before, limit: MESSAGES_PAGE_SIZE }),
  });

  const handleLoadOlderMessages = async (): Promise<number> => {
    const channelId = activeChannelId;
    if (!channelId || loadingOlderRef.current) return 0;
    const existing = messages;
    const oldest = existing[0];
    if (!oldest?.createdAt) {
      setOlderMessagePages((prev) => ({ ...prev, [channelId]: { hasMore: false, isLoading: false } }));
      return 0;
    }
    loadingOlderRef.current = true;
    setOlderMessagePages((prev) => ({
      ...prev,
      [channelId]: { hasMore: prev[channelId]?.hasMore ?? true, isLoading: true },
    }));
    try {
      const before = new Date(new Date(oldest.createdAt).getTime() + 1).toISOString();
      const page = await loadOlderMutation.mutateAsync({ channelId, before });
      const seen = new Set(existing.map((m) => m.id));
      const fresh = page.filter((m) => m.id && !seen.has(m.id));
      if (fresh.length > 0) {
        setMessagesMap((prev) => {
          const current = prev[channelId] || [];
          const currentIds = new Set(current.map((m) => m.id));
          const toPrepend = fresh.filter((m) => !currentIds.has(m.id));
          if (toPrepend.length === 0) return prev;
          return { ...prev, [channelId]: [...toPrepend, ...current] };
        });
      }
      setOlderMessagePages((prev) => ({
        ...prev,
        [channelId]: { hasMore: page.length > 0 && fresh.length > 0, isLoading: false },
      }));
      return fresh.length;
    } finally {
      loadingOlderRef.current = false;
    }
  };

  return { hasMoreOlderMessages, isLoadingOlderMessages, handleLoadOlderMessages };
}
