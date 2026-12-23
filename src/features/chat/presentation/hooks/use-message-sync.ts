import { useCallback, useEffect, useRef } from 'react';
import { api } from '@/core/network/api';
import {
  mirrorChannelMessages,
  reconcileChannelMessages,
  setChannelSyncedAt,
} from '@/shared/storage/offline-message-store';
import type { ColonyMessage } from '@/core/types';

interface ChannelSnapshot {
  messages: ColonyMessage[];
  complete: boolean;
}

export function useMessageSync(activeChannelId: string | undefined) {
  const syncingRef = useRef(false);

  const sync = useCallback(async () => {
    if (!activeChannelId || syncingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    syncingRef.current = true;

    try {
      const snapshot = await fetchChannelMessages(activeChannelId);

      if (snapshot.messages.length > 0) {
        if (snapshot.complete) {
          await reconcileChannelMessages(activeChannelId, snapshot.messages);
        } else {
          await mirrorChannelMessages(activeChannelId, snapshot.messages);
        }

        await setChannelSyncedAt(activeChannelId, Date.now());
      }
    } catch {
    } finally {
      syncingRef.current = false;
    }
  }, [activeChannelId]);

  useEffect(() => {
    void sync();
    window.addEventListener('online', sync);
    const timer = window.setInterval(() => void sync(), 60_000);

    return () => {
      window.removeEventListener('online', sync);
      window.clearInterval(timer);
    };
  }, [sync]);
}

async function fetchChannelMessages(channelId: string): Promise<ChannelSnapshot> {
  if (!channelId.startsWith('dm-')) {
    const messages = await api.get<ColonyMessage[]>(`/v1/colony/channels/${channelId}/messages`);
    return { messages: Array.isArray(messages) ? messages : [], complete: true };
  }

  const parts = channelId.slice(3).split('-').filter(Boolean);
  const urls = [`/v1/colony/channels/${channelId}/messages`];

  if (parts.length === 2) {
    urls.push(
      `/v1/colony/channels/dm-${parts[0]}/messages`,
      `/v1/colony/channels/dm-${parts[1]}/messages`,
    );
  }

  const results = await Promise.allSettled(urls.map((url) => api.get<ColonyMessage[]>(url)));
  const byId = new Map<string, ColonyMessage>();
  let complete = true;

  for (const result of results) {
    if (result.status === 'fulfilled' && Array.isArray(result.value)) {
      for (const message of result.value) {
        if (message?.id) byId.set(message.id, message);
      }
    } else {
      complete = false;
    }
  }

  const messages = [...byId.values()].sort((a, b) =>
    String(a.createdAt).localeCompare(String(b.createdAt)),
  );

  return { messages, complete };
}
