import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import {
  deleteOutboxMessage,
  listOutboxMessages,
  type OutboxMessage,
} from '@/shared/storage/offline-message-store';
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
      let changed = false;

      for (const item of pending) {
        try {
          const saved = await messageApi.sendMessage(item.channelId, item.payload);
          await deleteOutboxMessage(item.id);
          changed = true;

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

      if (changed) notifyOutboxChanged();
    } finally {
      flushingRef.current = false;
    }
  }, [setMessagesMap, t]);

  useEffect(() => {
    const retry = () => void flush();

    void flush();
    window.addEventListener('online', retry);
    window.addEventListener('anticeil_outbox_retry', retry);
    const timer = window.setInterval(retry, 30_000);

    return () => {
      window.removeEventListener('online', retry);
      window.removeEventListener('anticeil_outbox_retry', retry);
      window.clearInterval(timer);
    };
  }, [flush]);
}

export function useOutboxMessages(channelId: string | undefined): OutboxMessage[] {
  const [items, setItems] = useState<OutboxMessage[]>([]);

  const refresh = useCallback(async () => {
    if (!channelId) {
      setItems([]);
      return;
    }

    const all = await listOutboxMessages();
    setItems(all.filter((item) => item.channelId === channelId));
  }, [channelId]);

  useEffect(() => {
    void refresh();
    window.addEventListener('anticeil_outbox_changed', refresh);
    return () => window.removeEventListener('anticeil_outbox_changed', refresh);
  }, [refresh]);

  return items;
}

export function notifyOutboxChanged(): void {
  window.dispatchEvent(new Event('anticeil_outbox_changed'));
}
