import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import type { MessageRequestItem, MessageRequestsTab } from '@/features/message-requests/domain/entities/index';
import { summarizeMessageRequests } from '@/features/message-requests/domain/usecases/summarize-message-requests';
import { messageRequestsRepository } from '@/features/message-requests/data/repositories/message-requests-repository';

export function useMessageRequests(initialData: MessageRequestItem[] = []) {
  const [requests, setRequests] = useState<MessageRequestItem[]>(initialData);
  const [activeTab, setActiveTab] = useState<MessageRequestsTab>('requests');
  const [isLoading, setIsLoading] = useState(false);

  const fetchRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await messageRequestsRepository.getMessageRequests();
      if (Array.isArray(data)) {
        setRequests(data);
      }
    } catch {
      // Keep optimistic
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onChanged = () => {
      fetchRequests();
    };
    window.addEventListener('anticeil_message_requests_changed', onChanged);
    return () => window.removeEventListener('anticeil_message_requests_changed', onChanged);
  }, [fetchRequests]);

  const handleAccept = async (item: MessageRequestItem) => {
    setRequests((prev) => prev.filter((r) => r.id !== item.id));
    try {
      await messageRequestsRepository.acceptMessageRequest(item.id);
      toast.success(t('Permintaan pesan dari {{name}} diterima.', { name: item.name }));
    } catch {
      toast.error(t('Gagal menerima permintaan pesan.'));
    }
  };

  const handleIgnore = async (item: MessageRequestItem) => {
    setRequests((prev) => prev.filter((r) => r.id !== item.id));
    try {
      await messageRequestsRepository.ignoreMessageRequest(item.id);
      toast(t('Permintaan pesan diabaikan.'));
    } catch {
      // Ignored
    }
  };

  const handleSpam = async (item: MessageRequestItem) => {
    setRequests((prev) =>
      prev.map((r) => (r.id === item.id ? { ...r, isSpam: true } : r)),
    );
    try {
      await messageRequestsRepository.spamMessageRequest(item.id);
      toast(t('Pengguna ditandai sebagai spam.'));
    } catch {
      // Ignored
    }
  };

  const { pendingCount, spamCount } = useMemo(
    () => summarizeMessageRequests(requests),
    [requests],
  );

  return {
    requests,
    setRequests,
    activeTab,
    setActiveTab,
    isLoading,
    handleAccept,
    handleIgnore,
    handleSpam,
    pendingCount,
    spamCount,
    refetch: fetchRequests,
  };
}
