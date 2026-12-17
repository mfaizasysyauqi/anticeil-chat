import { useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { colonyApi } from '@/shared/api/colonies/colonies-api';
import type { Colony } from '@/core/types';

interface UseColonyTimeoutParams {
  activeColony: Colony | null;
  currentUser?: any;
}

export function useColonyTimeout({ activeColony, currentUser }: UseColonyTimeoutParams) {
  const queryClient = useQueryClient();
  const colonyId = activeColony?.id;
  const uid = currentUser?.id;

  const canModerate = Boolean(
    activeColony?.role === 'owner' ||
      activeColony?.role === 'admin' ||
      currentUser?.role === 'owner' ||
      currentUser?.role === 'admin' ||
      currentUser?.platformRole === 'ADMIN' ||
      (currentUser?.id && activeColony?.ownerId && String(activeColony.ownerId) === String(currentUser.id)),
  );

  const enabled = Boolean(colonyId && colonyId !== 'anticeil' && uid && canModerate);
  const queryKey = ['colony-timeouts', colonyId ?? '', uid ?? ''] as const;

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const list = await colonyApi.getTimeouts(colonyId as string);
      return Array.isArray(list) ? list : [];
    },
    enabled,
  });

  useEffect(() => {
    const onTimeoutChanged = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!colonyId || !uid) return;
      if (detail?.hubId !== colonyId || detail?.userId !== uid) return;

      queryClient.setQueryData(queryKey, (prev: any[] | undefined) => {
        const list = Array.isArray(prev) ? prev : [];
        const rest = list.filter((x: any) => x?.userId !== uid);
        return detail.until ? [...rest, { userId: uid, until: detail.until }] : rest;
      });
    };

    window.addEventListener('anticeil_colony_timeouts_changed', onTimeoutChanged);
    return () => window.removeEventListener('anticeil_colony_timeouts_changed', onTimeoutChanged);
  }, [colonyId, uid, queryClient]);

  const myTimeoutUntil = useMemo(() => {
    const hit = (query.data ?? []).find((x: any) => x?.userId === uid);
    if (hit?.until && new Date(hit.until).getTime() > Date.now()) return hit.until;
    return null;
  }, [query.data, uid]);

  return { myTimeoutUntil, canModerate };
}

export type { UseColonyTimeoutParams };
