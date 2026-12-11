import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';
import type { MessageRequestItem, MessageRequestsTab } from '@/features/message-requests/domain/entities/index';
import { messageRequestsApi } from '@/features/message-requests/data/datasources/message-requests-api';

export function useMessageRequests(initialData: MessageRequestItem[] = []) {
  const [requests, setRequests] = useState<MessageRequestItem[]>(initialData);
  const [activeTab, setActiveTab] = useState<MessageRequestsTab>('requests');
  const [isLoading, setIsLoading] = useState(false);

  const fetchRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await messageRequestsApi.getMessageRequests();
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
      await messageRequestsApi.acceptMessageRequest(item.id);
      toast.success(t('Permintaan pesan dari {{name}} diterima.', { name: item.name }));
    } catch {
      toast.error(t('Gagal menerima permintaan pesan.'));
    }
  };

  const handleIgnore = async (item: MessageRequestItem) => {
    setRequests((prev) => prev.filter((r) => r.id !== item.id));
    try {
      await messageRequestsApi.ignoreMessageRequest(item.id);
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
      await messageRequestsApi.spamMessageRequest(item.id);
      toast(t('Pengguna ditandai sebagai spam.'));
    } catch {
      // Ignored
    }
  };

  const pendingCount = useMemo(() => requests.filter((r) => !r.isSpam).length, [requests]);
  const spamCount = useMemo(() => requests.filter((r) => r.isSpam).length, [requests]);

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
