import { useState, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from '@/core/i18n';
import type { Colony } from '@/core/types';
import {
  loadStoredColonyInvitations,
  saveStoredColonies,
  loadStoredColonies,
  type ColonyInvitation,
} from '@/shared/contracts/colonies/colony';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { useRailFolders, useRecentItemIds } from '@/shared/ui/rail-folder-section';

interface UseColoniesDataParams {
  colonies?: Colony[];
  servers?: Colony[];
  onSelectColony?: (colonyId: string) => void;
  onSelectServer?: (serverId: string) => void;
  onOpenCreateColony?: () => void;
  onOpenCreateServer?: () => void;
  currentUser?: any;
}

export function useColoniesData({
  colonies,
  servers,
  onSelectColony,
  onSelectServer,
  onOpenCreateColony,
  onOpenCreateServer,
  currentUser,
}: UseColoniesDataParams) {
  const colonyList = colonies ?? servers ?? [];
  const rawSelectColony = onSelectColony ?? onSelectServer ?? (() => {});
  const handleOpenCreateColony = onOpenCreateColony ?? onOpenCreateServer ?? (() => {});
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'joined' | 'pending' | 'explore'>('joined');
  const [searchQuery, setSearchQuery] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [isJoiningByCode, setIsJoiningByCode] = useState(false);

  const invitesKey = ['server-invitations', currentUser?.id ?? ''] as const;
  const discoverKey = ['discover-colonies', currentUser?.id ?? ''] as const;

  const invitationsQuery = useQuery({
    queryKey: invitesKey,
    queryFn: async (): Promise<ColonyInvitation[]> => {
      const live = await colonyApi.getServerInvitations();
      return Array.isArray(live) ? live : loadStoredColonyInvitations();
    },
  });

  const discoverQuery = useQuery({
    queryKey: discoverKey,
    queryFn: async (): Promise<Colony[]> => {
      const all = await colonyApi.getDiscoverColonies();

      if (!Array.isArray(all)) return [];
      return all.filter(
        (h) =>
          h.id !== 'anticeil' &&
          h.id !== 'direct-messages' &&
          h.isPublic !== false &&
          h.visibility !== 'private'
      );
    },
  });

  const { refetch: refetchInvitations } = invitationsQuery;
  const { refetch: refetchDiscover } = discoverQuery;

  const colonyInvitations = invitationsQuery.data ?? [];
  const publicColonies = discoverQuery.data ?? [];
  const isLoadingPublic = discoverQuery.isFetching && publicColonies.length === 0;

  const setColonyInvitations = (
    updater:
      | ColonyInvitation[]
      | ((prev: ColonyInvitation[]) => ColonyInvitation[]),
  ): void => {
    queryClient.setQueryData<ColonyInvitation[]>(invitesKey, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const setPublicColonies = (
    updater: Colony[] | ((prev: Colony[]) => Colony[]),
  ): void => {
    queryClient.setQueryData<Colony[]>(discoverKey, (prev) => {
      const current = prev ?? [];
      return typeof updater === 'function' ? updater(current) : updater;
    });
  };

  const recentColonyStorageKey = useMemo(() => {
    const uid =
      currentUser?.id ||
      (typeof window !== 'undefined'
        ? (() => {
            try {
              return (
                JSON.parse(localStorage.getItem('anticeil_current_user') || '{}')?.id ||
                JSON.parse(localStorage.getItem('user') || '{}')?.id ||
                JSON.parse(localStorage.getItem('currentUser') || '{}')?.id
              );
            } catch {
              return null;
            }
          })()
        : null) ||
      'guest';
    return `anticeil_recent_colonies_${uid}`;
  }, [currentUser?.id]);

  const {
    recentIds: recentColonyIds,
    removeRecent: removeRecentColony,
  } = useRecentItemIds(recentColonyStorageKey, 'anticeil_recent_colonies_updated', 10);

  const {
    folders: colonyFolders,
    collapsedSectionIds,
    toggleCollapse: toggleFolderSectionCollapse,
    saveFolderName: handleSaveFolderName,
  } = useRailFolders(currentUser?.id);

  const handleSelectColony = useCallback(
    (colonyId: string) => {
      const stored = loadStoredColonies();
      if (!stored.some((c) => c.id === colonyId)) {
        const match =
          publicColonies.find((c) => c.id === colonyId) ||
          colonyList.find((c) => c.id === colonyId);
        if (match) {
          saveStoredColonies([...stored, { ...match, role: match.role || 'member' }]);
          window.dispatchEvent(new Event('anticeil_colonies_changed'));
        }
      }
      rawSelectColony(colonyId);
    },
    [rawSelectColony, publicColonies, colonyList],
  );

  useEffect(() => {
    const handleUpdate = () => {
      void refetchInvitations();
    };
    window.addEventListener('anticeil_server_invites_changed', handleUpdate);
    return () => window.removeEventListener('anticeil_server_invites_changed', handleUpdate);
  }, [refetchInvitations, currentUser?.id]);

  useEffect(() => {
    const handleColoniesChange = () => {
      void refetchDiscover();
    };
    window.addEventListener('anticeil_colonies_changed', handleColoniesChange);
    return () => window.removeEventListener('anticeil_colonies_changed', handleColoniesChange);
  }, [refetchDiscover]);

  useEffect(() => {
    void refetchDiscover();
  }, [activeTab]);

  useEffect(() => {
    if (!currentUser?.id) return;
    let cancelled = false;

    colonyApi
      .getColonies(currentUser.id)
      .then((serverColonies) => {
        if (cancelled || !Array.isArray(serverColonies) || serverColonies.length === 0) return;

        const stored = loadStoredColonies();
        let changed = false;

        const merged = stored.map((s) => {
          const match = serverColonies.find((c) => c.id === s.id);

          if (
            match &&
            (s.membersCount !== match.membersCount || s.onlineCount !== match.onlineCount)
          ) {
            changed = true;
            return { ...s, membersCount: match.membersCount, onlineCount: match.onlineCount };
          }

          return s;
        });

        if (changed) saveStoredColonies(merged);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  return {
    t,
    colonyList,
    handleOpenCreateColony,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    colonyInvitations,
    setColonyInvitations,
    publicColonies,
    setPublicColonies,
    isLoadingPublic,
    inviteCodeInput,
    setInviteCodeInput,
    isJoiningByCode,
    setIsJoiningByCode,
    recentColonyIds,
    removeRecentColony,
    colonyFolders,
    collapsedSectionIds,
    toggleFolderSectionCollapse,
    handleSaveFolderName,
    handleSelectColony,
  };
}
