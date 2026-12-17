import { useState, useMemo, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { notificationsApi, loadColonyNotifCache } from '@/shared/api/notifications/notifications-api';
import type { ColonyNotificationSetting } from '@/shared/contracts/notifications/types';
import { getCachedNotificationSettings } from '@/shared/native/native-notifications';
import { friendsApi } from '@/shared/api/friends/friends-api';
import { type Colony } from '@/shared/contracts/colonies/colony';
import { deriveRailFriends } from '@/shared/utils/colonies/derive-rail-friends';
import { formatUnreadBadge, sumServerUnread } from '@/shared/utils/rail-utils';
import { useRailFolders } from '@/shared/hooks/colonies/use-rail-folders';
import { useRailFolderStore } from '@/shared/hooks/folders/use-rail-folder-store';

export interface UseMiniRailParams {
  currentUser?: any;
  servers?: Colony[];
  colonies?: Colony[];
  activeServerId?: string;
  activeColonyId?: string;
  unreadCounts?: Record<string, number | string>;
  onSelectServer?: (serverId: string) => void;
  onSelectHub?: (colonyId: string) => void;
  onOpenCreateServer?: () => void;
  onOpenCreateHub?: () => void;
  railMode?: 'colonies' | 'servers' | 'friends';
  onToggleRailMode?: () => void;
  friends?: any[];
  dmChannels?: any[];
  members?: any[];
  activeChannelId?: string;
  homeView?: string;
  isAiActive?: boolean;
  pendingFriendsCount?: number;
  messageRequestsCount?: number;
}

export function useMiniRail({
  currentUser,
  servers,
  colonies,
  activeServerId,
  activeColonyId,
  unreadCounts,
  onSelectServer,
  onSelectHub,
  onOpenCreateServer,
  onOpenCreateHub,
  railMode,
  onToggleRailMode,
  friends = [],
  dmChannels = [],
  members = [],
  activeChannelId,
  homeView,
  isAiActive,
  pendingFriendsCount = 0,
  messageRequestsCount = 0,
}: UseMiniRailParams) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [internalMode, setInternalMode] = useState<'colonies' | 'servers' | 'friends'>(() => {
    try {
      return (localStorage.getItem('anticeil_rail_mode') as any) || 'colonies';
    } catch {
      return 'servers';
    }
  });

  const mode = railMode || internalMode;
  const isFriendsMode = mode === 'friends';

  const [currentAppIcon, setCurrentAppIcon] = useState<string>(() => {
    try {
      const direct = localStorage.getItem('anticeil_app_icon');
      if (direct) return direct;
      const raw = localStorage.getItem('anticeil_user_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.appearance?.selectedAppIcon) {
          return parsed.appearance.selectedAppIcon;
        }
      }
    } catch {}
    return 'default';
  });

  useEffect(() => {
    const handleIconChanged = (e: any) => {
      if (e.detail?.icon) {
        setCurrentAppIcon(e.detail.icon);
      }
    };
    const handleIconPreview = (e: any) => {
      if (e.detail?.icon) {
        setCurrentAppIcon(e.detail.icon);
      }
    };
    window.addEventListener('anticeil_app_icon_changed', handleIconChanged);
    window.addEventListener('anticeil_app_icon_preview', handleIconPreview);
    return () => {
      window.removeEventListener('anticeil_app_icon_changed', handleIconChanged);
      window.removeEventListener('anticeil_app_icon_preview', handleIconPreview);
    };
  }, []);

  const pinnedFriendsQuery = useQuery({
    queryKey: ['pinned-friends', currentUser?.id ?? ''],
    queryFn: async () => {
      const pinned = await friendsApi.getPinnedFriends(currentUser?.id);
      return Array.isArray(pinned) ? pinned : [];
    },
    enabled: Boolean(currentUser?.id),
  });

  const pinnedFriendIds = pinnedFriendsQuery.data ?? [];
  const { refetch: refetchPinnedFriends } = pinnedFriendsQuery;

  useEffect(() => {
    const onPinsUpdated = (e: any) => {
      if (Array.isArray(e?.detail)) {
        queryClient.setQueryData(['pinned-friends', currentUser?.id ?? ''], e.detail);
      } else {
        void refetchPinnedFriends();
      }
    };

    window.addEventListener('anticeil_pinned_friends_updated', onPinsUpdated);
    return () => window.removeEventListener('anticeil_pinned_friends_updated', onPinsUpdated);
  }, [currentUser?.id, queryClient, refetchPinnedFriends]);

  const handleToggleMode = () => {
    if (onToggleRailMode) {
      onToggleRailMode();
    } else {
      const next = isFriendsMode ? 'servers' : 'friends';
      setInternalMode(next);
      try {
        localStorage.setItem('anticeil_rail_mode', next);
      } catch {}
      toast.info(next === 'friends' ? t('Beralih ke Mode Teman') : t('Beralih ke Mode Colony'));
    }
  };

  const serverList = servers || colonies || [];
  const currentActiveId = activeServerId || activeColonyId || '';
  const handleSelect = onSelectServer || onSelectHub || (() => {});
  const handleCreate = onOpenCreateServer || onOpenCreateHub || (() => {});

  const otherServers = serverList.filter((s) => s.id !== 'anticeil');

  const friendList = useMemo(
    () => deriveRailFriends({ friends, dmChannels, members, unreadCounts, currentUser, pinnedFriendIds }),
    [friends, dmChannels, members, unreadCounts, currentUser, pinnedFriendIds],
  );

  const pendingTotal = (Number(pendingFriendsCount) || 0) + (Number(messageRequestsCount) || 0);
  const dmUnreadTotal = friendList.reduce((acc, f) => {
    const val = f.unreadCount ?? 0;
    const n = typeof val === 'string' ? parseInt(val, 10) || 0 : val;
    return acc + n;
  }, 0);
  const anticeilBase = Number(unreadCounts?.['anticeil']) || 0;
  const [showUnreadBadges, setShowUnreadBadges] = useState<boolean>(
    () => getCachedNotificationSettings().enableUnreadBadges !== false,
  );
  const [notifDialogColony, setNotifDialogColony] = useState<Colony | null>(null);
  const [colonyNotifForm, setColonyNotifForm] = useState<ColonyNotificationSetting | null>(null);
  const [savingColonyNotif, setSavingColonyNotif] = useState(false);

  useEffect(() => {
    const syncBadgePref = () => {
      setShowUnreadBadges(getCachedNotificationSettings().enableUnreadBadges !== false);
    };
    window.addEventListener('anticeil_user_settings_updated', syncBadgePref);
    window.addEventListener('anticeil_colony_notifications_updated', syncBadgePref);
    return () => {
      window.removeEventListener('anticeil_user_settings_updated', syncBadgePref);
      window.removeEventListener('anticeil_colony_notifications_updated', syncBadgePref);
    };
  }, []);

  const colonyNotifMutation = useMutation({
    mutationFn: async (colony: Colony) => {
      const latest = await notificationsApi.getColonyNotifications(colony.id);
      return latest;
    },
  });

  const openColonyNotifModal = async (colony: Colony) => {
    setNotifDialogColony(colony);
    setColonyNotifForm(
      loadColonyNotifCache(colony.id, colony.engagementSettings?.defaultNotifications),
    );
    const latest = await colonyNotifMutation.mutateAsync(colony);
    setColonyNotifForm(latest);
  };

  const anticeilUnread = Math.max(anticeilBase, dmUnreadTotal);
  const mainUnread = showUnreadBadges ? formatUnreadBadge(anticeilUnread) : null;

  const serverModeBadge = showUnreadBadges ? sumServerUnread(unreadCounts, otherServers) : null;
  const friendModeBadge = showUnreadBadges ? formatUnreadBadge(dmUnreadTotal + pendingTotal) : null;

  const isAiCurrentlyActive =
    Boolean(isAiActive) ||
    (currentActiveId === 'anticeil' && homeView === 'ai' && !activeChannelId);

  const activeFriendSelected =
    isFriendsMode &&
    friendList.some(
      (f) =>
        activeChannelId === f.dmChannelId ||
        activeChannelId === `dm-${f.id}` ||
        activeChannelId === f.id ||
        (Boolean(activeChannelId?.startsWith('dm-')) && Boolean(activeChannelId?.includes(f.id))),
    );

  const isDirectMessagesActive =
    currentActiveId === 'anticeil' &&
    (homeView !== 'ai' || Boolean(activeChannelId)) &&
    !activeFriendSelected;

  const colonyFolderStore = useRailFolderStore({
    userId: currentUser?.id,
    knownItemIds: otherServers.map((server) => server.id),
  });

  const friendFolderStore = useRailFolderStore({
    userId: currentUser?.id,
    knownItemIds: friendList.map((friend) => friend.id),
  });

  const {
    getFolderUnreadBadge,
    handleDissolveFolder,
    handleDropOnFolder,
    handleDropOnItem,
    handleRemoveFromFolder,
    railEntries,
    renderFolderRenameControls,
    toggleFolderExpanded,
    draggedItemId,
    draggedFromFolderId,
    dragOverTargetId,
    dragOverFolderId,
    setDraggedItemId,
    setDraggedFromFolderId,
    setDragOverTargetId,
    setDragOverFolderId,
  } = useRailFolders({
    colonyFolders: colonyFolderStore.folders,
    friendFolders: friendFolderStore.folders,
    friendList,
    isFriendsMode,
    otherServers,
    unreadCounts,
    setColonyFolders: colonyFolderStore.updateFolders,
    setFriendFolders: friendFolderStore.updateFolders,
  });

  return {
    mode,
    isFriendsMode,
    handleToggleMode,
    currentAppIcon,
    handleSelect,
    handleCreate,
    showUnreadBadges,
    pinnedFriendIds,
    mainUnread,
    serverModeBadge,
    friendModeBadge,
    isAiCurrentlyActive,
    isDirectMessagesActive,
    getFolderUnreadBadge,
    handleDissolveFolder,
    handleDropOnFolder,
    handleDropOnItem,
    handleRemoveFromFolder,
    railEntries,
    renderFolderRenameControls,
    toggleFolderExpanded,
    draggedItemId,
    draggedFromFolderId,
    dragOverTargetId,
    dragOverFolderId,
    setDraggedItemId,
    setDraggedFromFolderId,
    setDragOverTargetId,
    setDragOverFolderId,
    notifDialogColony,
    setNotifDialogColony,
    colonyNotifForm,
    setColonyNotifForm,
    savingColonyNotif,
    setSavingColonyNotif,
    openColonyNotifModal,
  };
}

export type MiniRailModel = ReturnType<typeof useMiniRail>;
