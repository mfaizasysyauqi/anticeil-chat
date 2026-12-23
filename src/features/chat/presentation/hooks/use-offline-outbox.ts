import { useCallback, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import { deleteOutboxMessage, listOutboxMessages } from '@/shared/storage/offline-message-store';
import type { ColonyMessage } from '@/core/types';

interface UseOfflineOutboxOptions {
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  t: (text: string, params?: Record<string, any>) => string;
}

export function useOfflineOutbox({ setMessagesMap, t }: UseOfflineOutboxOptions) {
  const flushingRef = useRef(false);

  const flush = useCallback(async () => {
    if (flushingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    flushingRef.current = true;

    try {
      const pending = await listOutboxMessages<Parameters<typeof messageApi.sendMessage>[1]>();

      for (const item of pending) {
        try {
          const saved = await messageApi.sendMessage(item.channelId, item.payload);
          await deleteOutboxMessage(item.id);

          if (saved?.id) {
            setMessagesMap((prev) => {
              const list = prev[item.channelId] || [];
              if (list.some((message) => message.id === saved.id)) return prev;
              return { ...prev, [item.channelId]: [...list, saved] };
            });
          }

          toast.success(t('Pesan tertunda terkirim.'));
        } catch {
          break;
        }
      }
    } finally {
      flushingRef.current = false;
    }
  }, [setMessagesMap, t]);

  useEffect(() => {
    void flush();
    window.addEventListener('online', flush);
    const timer = window.setInterval(() => void flush(), 30_000);

    return () => {
      window.removeEventListener('online', flush);
      window.clearInterval(timer);
    };
  }, [flush]);
}
