import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { CallLogItem } from '@/shared/contracts/calls/index';
import { callsApi } from '@/shared/api/calls/calls-api';
import { authenticationSession } from '@/shared/hooks/chat-init.shared';

const CALL_LOGS_KEY = ['call-logs'] as const;

export function useCallLogs(initialData: CallLogItem[] = []) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: CALL_LOGS_KEY,
    queryFn: async () => {
      const data = await callsApi.getCallLogs();
      return Array.isArray(data) ? data : [];
    },
    enabled: authenticationSession.hasSession(),
    initialData: initialData.length > 0 ? initialData : undefined,
  });

  const createMutation = useMutation({
    mutationFn: (logData: Partial<CallLogItem>) => callsApi.createCallLog(logData),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CALL_LOGS_KEY }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => callsApi.deleteCallLog(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CALL_LOGS_KEY }),
  });

  const setCalls = (
    updater: CallLogItem[] | ((prev: CallLogItem[]) => CallLogItem[]),
  ): void => {
    queryClient.setQueryData<CallLogItem[]>(CALL_LOGS_KEY, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const handleCreateCallLog = async (logData: Partial<CallLogItem>) => {
    try {
      const res = await createMutation.mutateAsync(logData);
      if (res && res.id) {
        return {
          id: res.id,
          peerId: logData.peerId || 'unknown',
          peerName: logData.peerName || 'User',
          peerAvatar: logData.peerAvatar || null,
          type: logData.type || 'outgoing',
          isVideo: Boolean(logData.isVideo),
          timestamp: new Date().toISOString(),
          duration: logData.duration,
          colonyId: logData.colonyId,
          hubName: logData.hubName,
          hubIcon: logData.hubIcon,
          isDm: logData.isDm,
        } as CallLogItem;
      }
    } catch {
      // Ignored
    }
    return null;
  };

  const handleDeleteCallLog = async (id: string) => {
    setCalls((prev) => prev.filter((c) => c.id !== id));
    try {
      await deleteMutation.mutateAsync(id);
      toast.success(t('Riwayat panggilan dihapus.'));
    } catch {
      // Ignored
    }
  };

  return {
    calls: query.data ?? [],
    setCalls,
    isLoading: query.isLoading || createMutation.isPending || deleteMutation.isPending,
    handleCreateCallLog,
    handleDeleteCallLog,
    refetch: query.refetch,
  };
}
