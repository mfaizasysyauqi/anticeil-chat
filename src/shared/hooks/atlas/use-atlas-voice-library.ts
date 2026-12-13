import { useCallback, useEffect, useState } from 'react';
import { copilotApi, type CopilotEntitlementStateDto } from '@/shared/api/copilot/copilot-api';

export function useAtlasVoiceLibrary() {
  const [state, setState] = useState<CopilotEntitlementStateDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    setIsLoading(true);
    const next = await copilotApi.getState();
    setState(next);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    reload().catch(() => undefined);
  }, [reload]);

  return { state, setState, isLoading, reload };
}
