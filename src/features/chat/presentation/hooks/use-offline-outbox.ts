import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import {
  deleteOutboxMessage,
  listOutboxMessages,
  updateOutboxMessage,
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
        if (item.failed) continue;

        try {
          if (item.op === 'edit' && item.targetId) {
            await api.request('PATCH', `/v1/colony/messages/${item.targetId}`, item.payload);
            await deleteOutboxMessage(item.id);
            changed = true;
            toast.success(t('Perubahan tertunda diterapkan.'));
            continue;
          }

          if (item.op === 'delete' && item.targetId) {
            await api.request('DELETE', `/v1/colony/messages/${item.targetId}?scope=everyone`);
            await deleteOutboxMessage(item.id);
            changed = true;
            toast.success(t('Perubahan tertunda diterapkan.'));
            continue;
          }

          const saved = await messageApi.sendMessage(item.channelId, item.payload);
          await deleteOutboxMessage(item.id);
          changed = true;

          if (saved?.id) {
            setMessagesMap((prev) => {
              const list = (prev[item.channelId] || []).filter(
                (message) => message.id !== `pending_${item.id}`,
              );

              if (!list.some((message) => message.id === saved.id)) list.push(saved);
              return { ...prev, [item.channelId]: list };
            });
          }

          toast.success(t('Pesan tertunda terkirim.'));
        } catch (err) {
          if (isPermanentFailure(err)) {
            await updateOutboxMessage(item.id, { failed: true, error: errorText(err) });
            setMessagesMap((prev) => ({
              ...prev,
              [item.channelId]: (prev[item.channelId] || []).filter(
                (message) => message.id !== `pending_${item.id}`,
              ),
            }));
            changed = true;
            continue;
          }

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

  useEffect(() => {
    const reconcilePending = async () => {
      const outbox = await listOutboxMessages();
      const valid = new Set(outbox.map((item) => `pending_${item.id}`));

      setMessagesMap((prev) => {
        let changed = false;
        const next: Record<string, ColonyMessage[]> = {};

        for (const [key, list] of Object.entries(prev)) {
          const filtered = list.filter((message) => !message.pending || valid.has(message.id));
          if (filtered.length !== list.length) changed = true;
          next[key] = filtered;
        }

        return changed ? next : prev;
      });
    };

    void reconcilePending();
    window.addEventListener('anticeil_outbox_changed', reconcilePending);

    return () => window.removeEventListener('anticeil_outbox_changed', reconcilePending);
  }, [setMessagesMap]);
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

export function retryOutboxMessage(id: string): void {
  void updateOutboxMessage(id, { failed: false }).then(() => {
    notifyOutboxChanged();
    window.dispatchEvent(new Event('anticeil_outbox_retry'));
  });
}

export function discardOutboxMessage(id: string): void {
  void deleteOutboxMessage(id).then(notifyOutboxChanged);
}

export function notifyOutboxChanged(): void {
  window.dispatchEvent(new Event('anticeil_outbox_changed'));
}

function isPermanentFailure(err: unknown): boolean {
  const status = readStatus(err);
  return status !== null && status >= 400 && status < 500 && status !== 429;
}

function readStatus(err: unknown): number | null {
  if (typeof err !== 'object' || err === null || !('status' in err)) return null;
  const status = (err as { status?: unknown }).status;
  return typeof status === 'number' ? status : null;
}

function errorText(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim() !== '') return message;
  }

  return '';
}
