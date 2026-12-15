import { useEffect, useState } from 'react';
import { hasByokAccess } from '@/shared/contracts/billing/plan-entitlements';

export function useByokAccess(): boolean {
  const [allowed, setAllowed] = useState<boolean>(() => hasByokAccess());

  useEffect(() => {
    const sync = () => setAllowed(hasByokAccess());
    window.addEventListener('anticeil_subscription_changed', sync);
    return () => window.removeEventListener('anticeil_subscription_changed', sync);
  }, []);

  return allowed;
}
