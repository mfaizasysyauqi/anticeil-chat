import { useCallback, useEffect, useRef } from 'react';
import { api } from '@/core/network/api';
import {
  reconcileChannelMessages,
  setChannelSyncedAt,
} from '@/shared/storage/offline-message-store';
import type { ColonyMessage } from '@/core/types';

export function useMessageSync(activeChannelId: string | undefined) {
  const syncingRef = useRef(false);

  const sync = useCallback(async () => {
    if (!activeChannelId || syncingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (activeChannelId.startsWith('dm-')) return;

    syncingRef.current = true;

    try {
      const serverMessages = await api.get<ColonyMessage[]>(
        `/v1/colony/channels/${activeChannelId}/messages`,
      );

      if (Array.isArray(serverMessages) && serverMessages.length > 0) {
        await reconcileChannelMessages(activeChannelId, serverMessages);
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
