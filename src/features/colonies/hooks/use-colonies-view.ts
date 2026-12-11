import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import type { Colony } from '@/chat/chat-types';
import {
  loadStoredColonyInvitations,
  saveStoredColonyInvitations,
  loadStoredColonies,
  saveStoredColonies,
  type ColonyInvitation,
} from '@/features/colonies/domain/entities/colony';
import { chatApi, colonyApi } from '@/chat/chat-api';
import { useRailFolders, useRecentItemIds } from '@/shared/ui/rail-folder-section';
import { extractInviteCode } from '../api/colonies-api';
import { useChatPrefs } from '@/features/chat/api/chat-prefs-api';
import type { ChatListFilter } from '@/shared/ui/chat-list-filter-bar';

export interface UseColoniesViewParams {
  colonies?: Colony[];
  servers?: Colony[];
  onSelectColony?: (colonyId: string) => void;
  onSelectServer?: (serverId: string) => void;
  onOpenCreateColony?: () => void;
  onOpenCreateServer?: () => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function useColoniesView({
  colonies,
  servers,
  onSelectColony,
  onSelectServer,
  onOpenCreateColony,
  onOpenCreateServer,
  currentUser,
  requireAuth,
}: UseColoniesViewParams) {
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

  const myColonies = colonyList.filter((s) => s.id !== 'anticeil');
  const { prefs, performAction, createList, toggleListItem, deleteList } = useChatPrefs(currentUser?.id);
  const [activeListFilter, setActiveListFilter] = useState<ChatListFilter>('all');
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListInitialIds, setNewListInitialIds] = useState<string[]>([]);

  const baseFilteredMyColonies = myColonies.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredMyColonies = useMemo(() => {
    if (activeListFilter === 'unread') {
      return baseFilteredMyColonies.filter((c) => prefs.unreadIds.includes(c.id));
    }
    if (activeListFilter === 'favourites') {
      return baseFilteredMyColonies.filter((c) => prefs.favouriteIds.includes(c.id));
    }
    if (activeListFilter === 'archived') {
      return baseFilteredMyColonies.filter((c) => prefs.archivedIds.includes(c.id));
    }
    if (activeListFilter !== 'all') {
      const targetList = prefs.lists.find((l) => l.id === activeListFilter);
      if (targetList) {
        return baseFilteredMyColonies.filter((c) => targetList.itemIds.includes(c.id));
      }
    }
    return baseFilteredMyColonies.filter((c) => !prefs.archivedIds.includes(c.id));
  }, [baseFilteredMyColonies, activeListFilter, prefs]);

  const isColonyUnread = (c: Colony) =>
    prefs.unreadIds.includes(c.id) || Boolean((c as any).unreadCount > 0);

  const colonyCountsByList = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of prefs.lists) {
      map[l.id] = myColonies.filter(
        (c) => l.itemIds.includes(c.id) && isColonyUnread(c),
      ).length;
    }
    return map;
  }, [prefs.lists, prefs.unreadIds, myColonies]);

  const handleLeaveColony = async (colony: Colony) => {
    try {
      await colonyApi.leaveColony(colony.id);
      toast.success(t('Berhasil keluar dari {{colony}}.', { colony: colony.name }));
    } catch {
      toast.error(t('Gagal keluar dari colony'));
    }
  };

  const filteredPendingInvites = colonyInvitations.filter(
    (inv) =>
      ((inv.colonyName || inv.serverName || "Colony") || inv.serverName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.inviterName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.colonyDescription && inv.colonyDescription.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredExplore = publicColonies.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleJoinPublic = async (community: Colony) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleJoinPublic(community),
        t('Gabung Komunitas'),
        t('Masuk ke Anticeil untuk bergabung dengan colony komunitas ini.'),
      );
      return;
    }
    try {
      const joined = await colonyApi.joinColony(community);
      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: community.name }));
      handleSelectColony(joined.id || community.id);
    } catch {
      toast.error(t('Colony sudah tidak tersedia atau gagal bergabung'));
      setPublicColonies((prev) => prev.filter((c) => c.id !== community.id));
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleJoinByCode(e),
        t('Gabung via Kode'),
        t('Masuk ke Anticeil untuk bergabung dengan colony via kode undangan.'),
      );
      return;
    }
    const code = extractInviteCode(inviteCodeInput) || inviteCodeInput.trim();
    if (!code) return;
    setIsJoiningByCode(true);
    try {
      const joined = await chatApi.joinHub(code);
      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: joined.name }));
      setInviteCodeInput('');
      handleSelectColony(joined.id);
    } catch (err: any) {
      toast.error(err?.message || t('Kode undangan tidak valid atau colony tidak ditemukan'));
    } finally {
      setIsJoiningByCode(false);
    }
  };

  const handleAcceptInvitation = async (invite: ColonyInvitation) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleAcceptInvitation(invite),
        t('Terima Undangan'),
        t('Masuk ke Anticeil untuk menerima undangan colony.'),
      );
      return;
    }
    try {
      const res = await colonyApi.acceptServerInvitation(invite.id);
      const joinedHub: Colony = res?.hub || {
        id: invite.colonyId || invite.serverId || invite.id,
        name: (invite.colonyName || invite.serverName || "Colony"),
        description: invite.colonyDescription,
        initials: (invite.colonyName || invite.serverName || "Colony").slice(0, 2).toUpperCase(),
        iconType: 'initials',
        iconUrl: invite.colonyIconUrl,
        role: 'member',
        membersCount: (invite.membersCount || 1) + 1,
      };

      const updated = colonyInvitations.filter((i) => i.id !== invite.id);
      setColonyInvitations(updated);
      saveStoredColonyInvitations(updated);

      const existing = loadStoredColonies();
      if (!existing.some((h) => h.id === joinedHub.id)) {
        saveStoredColonies([...existing, joinedHub]);
      }

      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: joinedHub.name }));
      handleSelectColony(joinedHub.id);
    } catch (e) {
      console.warn('Backend acceptColonyInvitation call:', e);
      toast.error(t('Gagal menerima undangan colony'));
    }
  };

  const handleRejectInvitation = async (invite: ColonyInvitation) => {
    const updated = colonyInvitations.filter((i) => i.id !== invite.id);
    setColonyInvitations(updated);
    saveStoredColonyInvitations(updated);
    try {
      await colonyApi.rejectServerInvitation(invite.id);
      toast.info(
        t('Undangan colony {{name}} telah ditolak.', {
          name: invite.colonyName || invite.serverName || t('Colony'),
        }),
      );
    } catch {
      toast.info(
        t('Undangan colony {{name}} telah dihapus.', {
          name: invite.colonyName || invite.serverName || t('Colony'),
        }),
      );
    }
  };

  return {
    t,
    colonyList,
    handleOpenCreateColony,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    colonyInvitations,
    publicColonies,
    isLoadingPublic,
    inviteCodeInput,
    setInviteCodeInput,
    isJoiningByCode,
    recentColonyIds,
    removeRecentColony,
    colonyFolders,
    collapsedSectionIds,
    toggleFolderSectionCollapse,
    handleSaveFolderName,
    handleSelectColony,
    myColonies,
    prefs,
    performAction,
    createList,
    toggleListItem,
    deleteList,
    activeListFilter,
    setActiveListFilter,
    isNewListOpen,
    setIsNewListOpen,
    newListInitialIds,
    setNewListInitialIds,
    filteredMyColonies,
    colonyCountsByList,
    handleLeaveColony,
    filteredPendingInvites,
    filteredExplore,
    handleJoinPublic,
    handleJoinByCode,
    handleAcceptInvitation,
    handleRejectInvitation,
  };
}

export type ColoniesViewModel = ReturnType<typeof useColoniesView>;
