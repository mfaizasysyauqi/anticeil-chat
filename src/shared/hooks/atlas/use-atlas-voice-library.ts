import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { copilotApi, type CopilotEntitlementStateDto } from '@/shared/api/copilot/copilot-api';

const COPILOT_STATE_KEY = ['copilot-state'] as const;

export function useAtlasVoiceLibrary() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: COPILOT_STATE_KEY,
    queryFn: () => copilotApi.getState(),
  });

  const reload = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const setState = useCallback(
    (
      updater:
        | CopilotEntitlementStateDto
        | null
        | ((prev: CopilotEntitlementStateDto | null) => CopilotEntitlementStateDto | null),
    ) => {
      queryClient.setQueryData<CopilotEntitlementStateDto | null>(
        COPILOT_STATE_KEY,
        (prev) => {
          const current = prev ?? null;
          return typeof updater === 'function' ? updater(current) : updater;
        },
      );
    },
    [queryClient],
  );

  return {
    state: query.data ?? null,
    setState,
    isLoading: query.isLoading,
    reload,
  };
}
