import { useEffect, useState } from 'react';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface UseColonyTimeoutParams {
  activeColony: Colony | null;
  currentUser?: any;
}

export function useColonyTimeout({ activeColony, currentUser }: UseColonyTimeoutParams) {
  const [myTimeoutUntil, setMyTimeoutUntil] = useState<string | null>(null);

  const canModerate = Boolean(
    activeColony?.role === 'owner' ||
      activeColony?.role === 'admin' ||
      currentUser?.role === 'owner' ||
      currentUser?.role === 'admin' ||
      currentUser?.platformRole === 'ADMIN' ||
      (currentUser?.id && activeColony?.ownerId && String(activeColony.ownerId) === String(currentUser.id)),
  );

  useEffect(() => {
    let active = true;
    const colonyId = activeColony?.id;
    const uid = currentUser?.id;
    if (!colonyId || colonyId === 'anticeil' || !uid) {
      setMyTimeoutUntil(null);
      return;
    }
    const refreshTimeout = () => {
      if (!canModerate) return;
      colonyApi.getTimeouts(colonyId).then((list) => {
        if (!active) return;
        const hit = (list || []).find((x) => x.userId === uid);
        if (hit?.until && new Date(hit.until).getTime() > Date.now()) {
          setMyTimeoutUntil(hit.until);
        } else {
          setMyTimeoutUntil(null);
        }
      });
    };
    refreshTimeout();
    const onTimeoutChanged = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail?.hubId === colonyId && detail?.userId === uid) {
        setMyTimeoutUntil(
          detail.until && new Date(detail.until).getTime() > Date.now() ? detail.until : null,
        );
      }
    };
    window.addEventListener('anticeil_colony_timeouts_changed', onTimeoutChanged);
    return () => {
      active = false;
      window.removeEventListener('anticeil_colony_timeouts_changed', onTimeoutChanged);
    };
  }, [activeColony?.id, currentUser?.id, canModerate]);

  return { myTimeoutUntil, canModerate };
}

export type { UseColonyTimeoutParams };
