import { useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  getAiCreditsStatus,
  setCachedDewBalance,
  setCachedSeasonalDew,
  type AiCreditsStatus,
} from '@/features/atlas-agent/services/ai-credits-service';

export function useAtlasAiCreditsEvents({
  setCreditsStatus,
}: {
  setCreditsStatus: Dispatch<SetStateAction<AiCreditsStatus>>;
}) {
  useEffect(() => {
    const handleCreditsUpdate = () => {
      setCreditsStatus(getAiCreditsStatus());
    };
    const handleBalanceChange = (e: Event) => {
      const detail = (e as CustomEvent<{ dew?: number; paidDew?: number; seasonalDew?: number }>).detail;
      if (typeof detail?.seasonalDew === 'number') {
        setCachedSeasonalDew(detail.seasonalDew);
      }
      if (typeof detail?.paidDew === 'number') {
        setCachedDewBalance(detail.paidDew);
      } else if (typeof detail?.dew === 'number') {
        setCachedDewBalance(detail.dew);
      } else {
        setCreditsStatus(getAiCreditsStatus());
      }
    };
    window.addEventListener('anticeil_ai_credits_updated', handleCreditsUpdate);
    window.addEventListener('anticeil_balance_changed', handleBalanceChange);
    window.addEventListener('storage', handleCreditsUpdate);
    return () => {
      window.removeEventListener('anticeil_ai_credits_updated', handleCreditsUpdate);
      window.removeEventListener('anticeil_balance_changed', handleBalanceChange);
      window.removeEventListener('storage', handleCreditsUpdate);
    };
  }, []);
}
