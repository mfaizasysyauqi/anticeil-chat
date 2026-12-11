import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from '@/core/i18n';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import {
  loadStoredColonyInvitations,
  saveStoredColonies,
  loadStoredColonies,
  type ColonyInvitation,
} from '@/features/colonies/domain/entities/colony';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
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
  const [activeTab, setActiveTab] = useState<'joined' | 'pending' | 'explore'>('joined');
  const [searchQuery, setSearchQuery] = useState('');
  const [colonyInvitations, setColonyInvitations] = useState<ColonyInvitation[]>(() =>
    loadStoredColonyInvitations()
  );

  const [publicColonies, setPublicColonies] = useState<Colony[]>([]);
  const [isLoadingPublic, setIsLoadingPublic] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [isJoiningByCode, setIsJoiningByCode] = useState(false);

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
  } = useRailFolders('anticeil_colony_folders', 'anticeil_colony_folders_changed');

  const fetchColonyInvitations = useCallback(async () => {
    try {
      const live = await colonyApi.getServerInvitations();
      if (Array.isArray(live)) {
        setColonyInvitations(live);
      }
    } catch {
      setColonyInvitations(loadStoredColonyInvitations());
    }
  }, []);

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
    fetchColonyInvitations();
    const handleUpdate = () => fetchColonyInvitations();
    window.addEventListener('anticeil_server_invites_changed', handleUpdate);
    return () => window.removeEventListener('anticeil_server_invites_changed', handleUpdate);
  }, [fetchColonyInvitations, currentUser?.id]);

  useEffect(() => {
    colonyApi.getColonies(currentUser?.id).then((serverColonies) => {
      if (Array.isArray(serverColonies) && serverColonies.length > 0) {
        const stored = loadStoredColonies();
        let changed = false;
        const merged = stored.map((s) => {
          const match = serverColonies.find((c) => c.id === s.id);
          if (match && (s.membersCount !== match.membersCount || s.onlineCount !== match.onlineCount)) {
            changed = true;
            return {
              ...s,
              membersCount: match.membersCount,
              onlineCount: match.onlineCount,
            };
          }
          return s;
        });
        if (changed) {
          saveStoredColonies(merged);
        }
      }
    }).catch(() => {});

    let mounted = true;
    const fetchPublicColonies = async () => {
      if (publicColonies.length === 0) {
        setIsLoadingPublic(true);
      }
      try {
        const all = await colonyApi.getDiscoverColonies();
        if (mounted && Array.isArray(all)) {
          const available = all.filter(
            (h) =>
              h.id !== 'anticeil' &&
              h.id !== 'direct-messages' &&
              h.isPublic !== false &&
              h.visibility !== 'private'
          );
          setPublicColonies(available);
        }
      } catch (err) {
        console.warn('Failed to load public hubs from API', err);
      } finally {
        if (mounted) setIsLoadingPublic(false);
      }
    };

    fetchPublicColonies();
    const handleColoniesChange = () => fetchPublicColonies();
    window.addEventListener('anticeil_colonies_changed', handleColoniesChange);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_colonies_changed', handleColoniesChange);
    };
  }, [activeTab, currentUser?.id]);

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
