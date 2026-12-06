import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Users, Globe, UserPlus, Compass, LayoutGrid, Sparkles, PanelLeftOpen, Folder, FolderOpen, Pencil, Pin, Bell, BellOff } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { CountBadge } from '@/components/ui/badge';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { notificationsApi, loadColonyNotifCache } from '@/features/notifications/api/notifications-api';
import type { ColonyNotificationSetting } from '@/features/notifications/types';
import { getCachedNotificationSettings } from '@/lib/native-notifications';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import { AnticeilAppIcon } from '@/features/user-settings/utils/app-icon-definitions';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { type Colony, DEFAULT_COLONIES } from '@/lib/colony';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { ServerIcon, ColonyAvatar, GroupDmAvatar } from './colony-icon';
import { friendsApi } from '@/features/friends/api/friends-api';
import { toast } from 'sonner';
import { loadStoredDmChannels } from '@/chat/chat-defaults';

export interface RailFolder {
  id: string;
  name?: string;
  color?: string;
  itemIds: string[];
  expanded?: boolean;
}

export interface MiniRailProps {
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
  platformName?: string;
  renderServerIcon?: (server: Colony) => React.ReactNode;
  renderHubIcon?: (hub: Colony) => React.ReactNode;
  railMode?: 'colonies' | 'servers' | 'friends';
  onToggleRailMode?: () => void;
  friends?: any[];
  dmChannels?: any[];
  members?: any[];
  activeChannelId?: string;
  onSelectFriend?: (friend: any) => void;
  onOpenAddFriend?: () => void;
  isAiActive?: boolean;
  onSelectAiCenter?: () => void;
  homeView?: string;
  isSidebarCollapsed?: boolean;
  onToggleCollapseSidebar?: () => void;
  pendingFriendsCount?: number;
  messageRequestsCount?: number;
}

export type ColonyRailProps = MiniRailProps;
export type ServerRailProps = MiniRailProps;

function formatUnreadBadge(count: number | string | undefined): string | null {
  if (count === undefined || count === null || count === 0 || count === '0' || count === '') return null;
  const num = typeof count === 'string' ? Number(count) : count;
  if (!isNaN(num)) {
    if (num >= 9000) return '9K+';
    if (num >= 1000) return `${Math.floor(num / 1000)}K+`;
    return String(num);
  }
  return String(count);
}

/** Sum all server (non-DM, non-anticeil) unread counts */
function sumServerUnread(counts: Record<string, number | string> | undefined, servers: Colony[]): string | null {
  if (!counts) return null;
  let total = 0;
  for (const srv of servers) {
    const v = counts[srv.id];
    if (!v) continue;
    const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
    total += n;
  }
  return formatUnreadBadge(total);
}

/** Sum all DM/friend unread counts */
function sumFriendUnread(counts: Record<string, number | string> | undefined, friends: any[]): string | null {
  if (!counts) return null;
  let total = 0;
  const countedKeys = new Set<string>();

  for (const f of friends) {
    const directKey = f.id;
    const dmKey = `dm-${f.id}`;
    const v = counts[directKey] ?? counts[dmKey];
    if (counts[directKey] !== undefined) countedKeys.add(directKey);
    if (counts[dmKey] !== undefined) countedKeys.add(dmKey);
    if (v) {
      const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
      total += n;
    }
  }

  // Also catch any other 'dm-*' unread keys
  for (const [k, v] of Object.entries(counts)) {
    if (k.startsWith('dm-') && !countedKeys.has(k)) {
      const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
      total += n;
    }
  }

  return formatUnreadBadge(total);
}

export function MiniRail({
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
  platformName,
  renderServerIcon,
  renderHubIcon,
  railMode,
  onToggleRailMode,
  friends = [],
  dmChannels = [],
  members = [],
  activeChannelId,
  onSelectFriend,
  onOpenAddFriend,
  isAiActive,
  onSelectAiCenter,
  homeView,
  isSidebarCollapsed,
  onToggleCollapseSidebar,
  pendingFriendsCount = 0,
  messageRequestsCount = 0,
}: ColonyRailProps) {
  const { t } = useTranslation();

  const [internalMode, setInternalMode] = useState<'colonies' | 'servers' | 'friends'>(() => {
    try {
      return (localStorage.getItem('anticeil_rail_mode') as any) || 'colonies';
    } catch {
      return 'servers';
    }
  });

  const mode = railMode || internalMode;
  const isFriendsMode = mode === 'friends';

  // Anticeil App Icon state (Fullstack & Live Theme reactive)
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

  // Collateral pinned IDs (friends + Group DMs, max 3) shown at top of MiniRail
  const [pinnedFriendIds, setPinnedFriendIds] = useState<string[]>([]);
  useEffect(() => {
    const uid = currentUser?.id;
    friendsApi.getPinnedFriends(uid).then(setPinnedFriendIds).catch(() => {});
    const onPinsUpdated = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setPinnedFriendIds(e.detail);
      } else {
        friendsApi.getPinnedFriends(uid).then(setPinnedFriendIds).catch(() => {});
      }
    };
    window.addEventListener('anticeil_pinned_friends_updated', onPinsUpdated);
    return () => window.removeEventListener('anticeil_pinned_friends_updated', onPinsUpdated);
  }, [currentUser?.id]);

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
  const renderIcon = (srv: Colony, active?: boolean) => {
    if (renderServerIcon) return renderServerIcon(srv);
    if (renderHubIcon) return renderHubIcon(srv);
    return <ServerIcon hub={srv} isActive={active} />;
  };

  const mainServer = serverList.find((s) => s.id === 'anticeil') || serverList[0];
  const otherServers = serverList.filter((s) => s.id !== 'anticeil');

  // Derive friends: use explicit friends list + active dmChannels only (no colony member / bot fallback)
  const friendList = useMemo(() => {
    if (!currentUser?.id) return [];
    const list: any[] = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();

    const currentUserId = currentUser?.id;
    const currentUserName = currentUser?.name?.toLowerCase().trim();

    const isSelfOrBot = (id?: string | null, name?: string | null, isBot?: boolean) => {
      if (isBot) return true;
      if (!id && !name) return false;
      if (id === 'atlas_agent' || id === 'u1') return true;
      if (currentUserId && id === currentUserId) return true;
      const n = (name || '').toLowerCase().trim();
      if (currentUserName && n && n === currentUserName) return true;
      if (n === 'atlas agent' || n === 'atlas') return true;
      return false;
    };

    // 1. Explicit friends list (from database or props)
    if (Array.isArray(friends) && friends.length > 0) {
      for (const f of friends) {
        if (!f || !f.id || seenIds.has(f.id)) continue;
        if (isSelfOrBot(f.id, f.name || f.username, f.isBot || f.role === 'bot')) continue;
        const normName = (f.name || '').toLowerCase().trim();
        if (normName && seenNames.has(normName)) continue;
        seenIds.add(f.id);
        if (normName) seenNames.add(normName);
        list.push(f);
      }
    }

    // 2. Derive from active dmChannels prop only (never resurrect stale localStorage DMs or dump colony members)
    const allDms = Array.isArray(dmChannels) ? dmChannels : [];

    for (const dm of allDms) {
      if (!dm?.id || dm.type === 'voice' || dm.type === 'forum' || dm.type === 'kanban') continue;

      if (dm.isGroupDm || dm.id.startsWith('gdm-')) {
        if (seenIds.has(dm.id)) continue;
        seenIds.add(dm.id);
        list.push({
          id: dm.id,
          dmChannelId: dm.id,
          isGroupDm: true,
          name: (dm.name || 'Group DM').trim(),
          imageUrl: (dm as any).avatar || (dm as any).iconUrl || (dm as any).imageUrl || null,
          unreadCount: unreadCounts?.[dm.id] ?? 0,
        });
        continue;
      }

      let otherId = dm.dmUserId || null;
      if (!otherId && dm.id.startsWith('dm-')) {
        const parts = dm.id.slice(3).split('-').filter(Boolean);
        otherId = parts.find((p: string) => p !== currentUserId) || parts[0] || null;
      }

      if (isSelfOrBot(otherId, dm.name)) continue;

      const otherMember = members?.find((m: any) => {
        if (isSelfOrBot(m.id, m.name || m.username, m.isBot || m.role === 'bot')) return false;
        if (otherId && m.id === otherId) return true;
        if (m.name && dm.name && m.name.toLowerCase() === dm.name.toLowerCase()) return true;
        if (m.id && dm.id.includes(m.id)) return true;
        return false;
      });

      const resolvedName = (otherMember?.name || dm.name || '').trim();
      const lowerName = resolvedName.toLowerCase();
      const lowerUsername = (otherMember?.username || (dm as any)?.username || '').toLowerCase();
      if (
        !resolvedName ||
        lowerName === 'pengguna' ||
        lowerName === 'pengguna anticeil' ||
        lowerName === 'user' ||
        lowerName === 'direct message' ||
        lowerName.includes('probe x') ||
        lowerUsername.includes('apcheck')
      ) {
        continue;
      }

      const friendId = otherMember?.id || otherId || dm.id.replace('dm-', '');
      if (isSelfOrBot(friendId, resolvedName, otherMember?.isBot || otherMember?.role === 'bot')) continue;
      if (seenIds.has(friendId) || seenNames.has(lowerName)) continue;
      const unreadCount = unreadCounts?.[dm.id] ?? 0;
      const isKnownFriend = Array.isArray(friends) && friends.some((f) => f.id === friendId);
      if (Array.isArray(friends) && !isKnownFriend && unreadCount === 0) continue;
      seenIds.add(friendId);
      seenNames.add(lowerName);

      list.push({
        id: friendId,
        dmChannelId: dm.id,
        name: resolvedName,
        username: otherMember?.username || null,
        imageUrl: otherMember?.avatar || (otherMember as any)?.imageUrl || (dm as any).avatar || (dm as any).imageUrl || null,
        status: otherMember?.status || (dm as any).status || 'online',
        unreadCount,
      });
    }

    if (pinnedFriendIds.length > 0) {
      list.sort((a, b) => {
        const pa = pinnedFriendIds.indexOf(a.id);
        const pb = pinnedFriendIds.indexOf(b.id);
        if (pa !== -1 && pb !== -1) return pa - pb;
        if (pa !== -1) return -1;
        if (pb !== -1) return 1;
        return 0;
      });
    }

    return list;
  }, [friends, dmChannels, members, unreadCounts, currentUser, pinnedFriendIds]);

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

  const openColonyNotifModal = async (colony: Colony) => {
    setNotifDialogColony(colony);
    setColonyNotifForm(
      loadColonyNotifCache(colony.id, colony.engagementSettings?.defaultNotifications),
    );
    const latest = await notificationsApi.getColonyNotifications(colony.id);
    setColonyNotifForm(latest);
  };

  // Logo Anticeil: total notifications + unread DMs + pending requests (Discord style)
  const mainUnread = showUnreadBadges
    ? formatUnreadBadge(anticeilBase + dmUnreadTotal + pendingTotal)
    : null;

  // Switcher badges: total colony chats vs total DM chats + pending requests
  const serverModeBadge = showUnreadBadges ? sumServerUnread(unreadCounts, otherServers) : null;
  const friendModeBadge = showUnreadBadges ? formatUnreadBadge(dmUnreadTotal + pendingTotal) : null;

  const isAiCurrentlyActive =
    Boolean(isAiActive) ||
    (currentActiveId === 'anticeil' && (homeView === 'ai' || !homeView) && !activeChannelId);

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

  // Folders state (persisted in localStorage)
  const [colonyFolders, setColonyFolders] = useState<RailFolder[]>(() => {
    try {
      const saved = localStorage.getItem('anticeil_colony_folders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [friendFolders, setFriendFolders] = useState<RailFolder[]>(() => {
    try {
      const saved = localStorage.getItem('anticeil_friend_folders');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const updateColonyFolders = (newFolders: RailFolder[]) => {
    setColonyFolders(newFolders);
    try {
      localStorage.setItem('anticeil_colony_folders', JSON.stringify(newFolders));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_colony_folders_changed', { detail: newFolders }));
      }
    } catch {}
  };

  const updateFriendFolders = (newFolders: RailFolder[]) => {
    setFriendFolders(newFolders);
    try {
      localStorage.setItem('anticeil_friend_folders', JSON.stringify(newFolders));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('anticeil_friend_folders_changed', { detail: newFolders }));
      }
    } catch {}
  };

  const currentFolders = isFriendsMode ? friendFolders : colonyFolders;
  const updateCurrentFolders = isFriendsMode ? updateFriendFolders : updateColonyFolders;

  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState('');

  useEffect(() => {
    const handleColonyFoldersChanged = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setColonyFolders(e.detail);
      }
    };
    const handleFriendFoldersChanged = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setFriendFolders(e.detail);
      }
    };
    window.addEventListener('anticeil_colony_folders_changed', handleColonyFoldersChanged);
    window.addEventListener('anticeil_friend_folders_changed', handleFriendFoldersChanged);
    return () => {
      window.removeEventListener('anticeil_colony_folders_changed', handleColonyFoldersChanged);
      window.removeEventListener('anticeil_friend_folders_changed', handleFriendFoldersChanged);
    };
  }, []);

  const handleSaveFolderName = (folderId: string) => {
    const trimmed = folderNameDraft.trim();
    if (trimmed) {
      updateCurrentFolders(
        currentFolders.map((f) => (f.id === folderId ? { ...f, name: trimmed } : f)),
      );
    }
    setRenamingFolderId(null);
  };

  const renderFolderRenameControls = (folder: RailFolder, children: React.ReactNode) => (
    <Popover
      open={renamingFolderId === folder.id}
      onOpenChange={(open) => {
        if (!open) setRenamingFolderId(null);
      }}
    >
      <PopoverAnchor asChild>
        <div className="relative group/folder flex items-center justify-center">
          {children}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setFolderNameDraft(folder.name || '');
              setRenamingFolderId(folder.id);
            }}
            title={t('Ubah Nama Folder')}
            aria-label={t('Ubah Nama Folder')}
            className="absolute -top-1 -right-1 z-20 size-4 rounded-full bg-background border border-border text-muted-foreground hover:text-foreground hover:border-primary/60 shadow-xs flex items-center justify-center opacity-0 group-hover/folder:opacity-100 transition-opacity cursor-pointer"
          >
            <Pencil className="size-2.5" />
          </button>
        </div>
      </PopoverAnchor>
      <PopoverContent side="right" align="start" sideOffset={10} className="w-56 p-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveFolderName(folder.id);
          }}
          className="space-y-2"
        >
          <div className="text-[11px] font-semibold text-muted-foreground">
            {t('Ubah Nama Folder')}
          </div>
          <Input
            value={folderNameDraft}
            onChange={(e) => setFolderNameDraft(e.target.value)}
            placeholder={t('Nama folder...')}
            autoFocus
            className="h-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                setRenamingFolderId(null);
              }
            }}
          />
          <div className="flex justify-end gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px]"
              onClick={() => setRenamingFolderId(null)}
            >
              {t('Batal')}
            </Button>
            <Button type="submit" size="sm" className="h-6 px-2 text-[11px]">
              {t('Simpan')}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );

  // Drag and drop state
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [draggedFromFolderId, setDraggedFromFolderId] = useState<string | null>(null);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  const allCurrentItems = isFriendsMode ? friendList : otherServers;

  const validFolders = useMemo(() => {
    return currentFolders
      .map((f) => ({
        ...f,
        itemIds: f.itemIds.filter((id) => allCurrentItems.some((it) => it.id === id)),
      }))
      .filter((f) => f.itemIds.length > 0);
  }, [currentFolders, allCurrentItems]);

  const handleDropOnItem = (sourceId: string, targetId: string, sourceFolderId: string | null) => {
    setDragOverTargetId(null);
    setDragOverFolderId(null);
    setDraggedItemId(null);
    setDraggedFromFolderId(null);
    if (!sourceId || !targetId || sourceId === targetId) return;

    // Check if target is inside an existing folder
    const targetFolder = currentFolders.find((f) => f.itemIds.includes(targetId));
    if (targetFolder) {
      handleDropOnFolder(sourceId, targetFolder.id, sourceFolderId);
      return;
    }

    // Both are standalone or source is from folder
    let nextFolders = currentFolders
      .map((f) => {
        if (sourceFolderId && f.id === sourceFolderId) {
          return { ...f, itemIds: f.itemIds.filter((id) => id !== sourceId) };
        }
        return f;
      })
      .filter((f) => f.itemIds.length > 0);

    const sourceItem = allCurrentItems.find((x) => x.id === sourceId);
    const targetItem = allCurrentItems.find((x) => x.id === targetId);
    const folderName = targetItem && sourceItem ? `${targetItem.name}, ${sourceItem.name}` : t('Folder');

    const newFolder: RailFolder = {
      id: `folder-${Date.now()}`,
      name: folderName,
      itemIds: [targetId, sourceId],
      expanded: false,
    };

    nextFolders.push(newFolder);
    updateCurrentFolders(nextFolders);
    toast.success(isFriendsMode ? t('Folder Teman dibuat') : t('Folder Colony dibuat'));
  };

  const handleDropOnFolder = (sourceId: string, folderId: string, sourceFolderId: string | null) => {
    setDragOverTargetId(null);
    setDragOverFolderId(null);
    setDraggedItemId(null);
    setDraggedFromFolderId(null);
    if (!sourceId || !folderId) return;

    let nextFolders = currentFolders
      .map((f) => {
        if (sourceFolderId && f.id === sourceFolderId && f.id !== folderId) {
          return { ...f, itemIds: f.itemIds.filter((id) => id !== sourceId) };
        }
        if (f.id === folderId) {
          const nextIds = f.itemIds.includes(sourceId) ? f.itemIds : [...f.itemIds, sourceId];
          return { ...f, itemIds: nextIds };
        }
        return f;
      })
      .filter((f) => f.itemIds.length > 0);

    updateCurrentFolders(nextFolders);
    toast.success(t('Ditambahkan ke folder'));
  };

  const handleRemoveFromFolder = (sourceId: string, folderId: string) => {
    const nextFolders = currentFolders
      .map((f) => {
        if (f.id === folderId) {
          return { ...f, itemIds: f.itemIds.filter((id) => id !== sourceId) };
        }
        return f;
      })
      .filter((f) => f.itemIds.length > 0);

    updateCurrentFolders(nextFolders);
    toast.info(t('Dikeluarkan dari folder'));
  };

  const toggleFolderExpanded = (folderId: string) => {
    const nextFolders = currentFolders.map((f) =>
      f.id === folderId ? { ...f, expanded: !f.expanded } : f
    );
    updateCurrentFolders(nextFolders);
  };

  const handleDissolveFolder = (folderId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextFolders = currentFolders.filter((f) => f.id !== folderId);
    updateCurrentFolders(nextFolders);
    toast.success(t('Folder dibongkar'));
  };

  const getFolderUnreadBadge = (itemIds: string[]) => {
    if (!unreadCounts) return null;
    let total = 0;
    for (const id of itemIds) {
      const v = unreadCounts[id] ?? unreadCounts[`dm-${id}`];
      if (v) {
        const n = typeof v === 'string' ? parseInt(v, 10) || 0 : v;
        total += n;
      }
    }
    return formatUnreadBadge(total);
  };

  const railEntries = useMemo(() => {
    const folderByItemId = new Map<string, RailFolder>();
    validFolders.forEach((f) => {
      f.itemIds.forEach((id) => folderByItemId.set(id, f));
    });

    const emittedFolderIds = new Set<string>();
    const entries: (
      | { type: 'item'; item: any }
      | { type: 'folder'; folder: RailFolder; items: any[] }
    )[] = [];

    for (const it of allCurrentItems) {
      const folder = folderByItemId.get(it.id);
      if (folder) {
        if (!emittedFolderIds.has(folder.id)) {
          emittedFolderIds.add(folder.id);
          const fItems = folder.itemIds
            .map((id) => allCurrentItems.find((x) => x.id === id))
            .filter(Boolean);
          entries.push({ type: 'folder', folder, items: fItems });
        }
      } else {
        entries.push({ type: 'item', item: it });
      }
    }

    for (const f of validFolders) {
      if (!emittedFolderIds.has(f.id)) {
        emittedFolderIds.add(f.id);
        const fItems = f.itemIds
          .map((id) => allCurrentItems.find((x) => x.id === id))
          .filter(Boolean);
        if (fItems.length > 0) {
          entries.push({ type: 'folder', folder: f, items: fItems });
        }
      }
    }

    return entries;
  }, [allCurrentItems, validFolders]);

  const renderRailFriendItem = (f: any, parentFolderId?: string) => {
    const isDmActive =
      activeChannelId === `dm-${f.id}` ||
      activeChannelId === f.id ||
      (Boolean(activeChannelId?.startsWith('dm-')) && Boolean(activeChannelId?.includes(f.id)));
    const friendUnread = showUnreadBadges
      ? formatUnreadBadge(unreadCounts?.[f.id] ?? unreadCounts?.[`dm-${f.id}`] ?? f.unreadCount)
      : null;
    const hasProfileImage = Boolean(f.imageUrl || f.avatar);
    const isBeingDragged = draggedItemId === f.id;
    const isTargetOfDrag = dragOverTargetId === f.id;

    return (
      <div
        key={f.id}
        className={cn(
          'relative group w-full flex items-center justify-center transition-all',
          isBeingDragged && 'opacity-40 scale-95'
        )}
        draggable={true}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', f.id);
          e.dataTransfer.effectAllowed = 'move';
          setDraggedItemId(f.id);
          setDraggedFromFolderId(parentFolderId || null);
        }}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDraggedFromFolderId(null);
          setDragOverTargetId(null);
          setDragOverFolderId(null);
        }}
        onDragOver={(e) => {
          if (!draggedItemId || draggedItemId === f.id) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTargetId !== f.id) setDragOverTargetId(f.id);
        }}
        onDragLeave={() => {
          if (dragOverTargetId === f.id) setDragOverTargetId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (!draggedItemId || draggedItemId === f.id) return;
          handleDropOnItem(draggedItemId, f.id, draggedFromFolderId);
        }}
      >
        <span
          className={cn(
            'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
            isDmActive
              ? 'h-10'
              : friendUnread
              ? 'h-2 group-hover:h-5'
              : 'h-0 group-hover:h-3.5 opacity-80',
          )}
        />

        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => {
                try {
                  const uid = currentUser?.id || 'guest';
                  const key = `anticeil_recent_friends_${uid}`;
                  const raw = localStorage.getItem(key);
                  const prev = raw ? JSON.parse(raw) : [];
                  const next = [f.id, ...(Array.isArray(prev) ? prev : []).filter((id: string) => id !== f.id)].slice(0, 10);
                  localStorage.setItem(key, JSON.stringify(next));
                  window.dispatchEvent(new CustomEvent('anticeil_recent_friends_updated', { detail: next }));
                } catch {}
                onSelectFriend?.(f);
              }}
              className={cn(
                'relative size-10 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 rounded-full',
                isTargetOfDrag
                  ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar scale-105 shadow-md'
                  : isDmActive
                  ? hasProfileImage
                    ? 'ring-1 ring-primary/30 shadow-xs'
                    : 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                  : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
              )}
            >
              {f.isGroupDm ? (
                <GroupDmAvatar
                  name={f.name}
                  imageUrl={f.imageUrl || f.avatar}
                  size={40}
                  isActive={isDmActive}
                />
              ) : (
                <CommunityAvatar
                  name={f.name}
                  imageUrl={f.imageUrl || f.avatar}
                  size={40}
                  isActive={isDmActive}
                  className="rounded-full"
                />
              )}

              {/* Pinned indicator */}
              {pinnedFriendIds.includes(f.id) && (
                <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-sidebar border border-border/80 flex items-center justify-center z-20 shadow-xs">
                  <Pin className="size-2 text-primary rotate-45" />
                </span>
              )}

              {/* Online Status Dot (1-on-1 Friends only) */}
              {!f.isGroupDm && (
                <span
                  className={cn(
                    'absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-sidebar',
                    f.status === 'online'
                      ? 'bg-success'
                      : f.status === 'idle'
                      ? 'bg-warning'
                      : f.status === 'dnd'
                      ? 'bg-destructive'
                      : 'bg-muted-foreground/40',
                  )}
                />
              )}

              {/* Discord-style bottom-right unread badge pill for friend */}
              <CountBadge count={friendUnread} placement="corner" className="animate-in zoom-in-75" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            <div>
              <div className="font-bold">{f.name}</div>
              <div className="text-[10px] text-muted-foreground capitalize">
                {f.isGroupDm ? t('Group DM') : t(f.status || 'Offline')}
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    );
  };

  const renderRailServerItem = (srv: Colony, parentFolderId?: string) => {
    const isActive = currentActiveId === srv.id;
    const serverUnread = showUnreadBadges
      ? formatUnreadBadge(unreadCounts?.[srv.id] ?? srv.unreadCount)
      : null;
    const colPref = loadColonyNotifCache(srv.id);
    const isColonyMuted = Boolean(
      colPref.isMuted &&
        (!colPref.mutedUntil || Number.isNaN(Date.parse(colPref.mutedUntil)) || Date.parse(colPref.mutedUntil) > Date.now()),
    );
    const hasCustomIcon = Boolean(srv.iconUrl);
    const isBeingDragged = draggedItemId === srv.id;
    const isTargetOfDrag = dragOverTargetId === srv.id;

    return (
      <div
        key={srv.id}
        className={cn(
          'relative group w-full flex items-center justify-center transition-all',
          isBeingDragged && 'opacity-40 scale-95'
        )}
        draggable={true}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', srv.id);
          e.dataTransfer.effectAllowed = 'move';
          setDraggedItemId(srv.id);
          setDraggedFromFolderId(parentFolderId || null);
        }}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDraggedFromFolderId(null);
          setDragOverTargetId(null);
          setDragOverFolderId(null);
        }}
        onDragOver={(e) => {
          if (!draggedItemId || draggedItemId === srv.id) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTargetId !== srv.id) setDragOverTargetId(srv.id);
        }}
        onDragLeave={() => {
          if (dragOverTargetId === srv.id) setDragOverTargetId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (!draggedItemId || draggedItemId === srv.id) return;
          handleDropOnItem(draggedItemId, srv.id, draggedFromFolderId);
        }}
      >
        <span
          className={cn(
            'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
            isActive
              ? 'h-10'
              : serverUnread
              ? 'h-2 group-hover:h-5'
              : 'h-0 group-hover:h-3.5 opacity-80',
          )}
        />

        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              onClick={() => handleSelect(srv.id)}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void openColonyNotifModal(srv);
              }}
              className={cn(
                'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px]',
                isTargetOfDrag
                  ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar scale-105 shadow-md'
                  : isActive
                  ? hasCustomIcon
                    ? 'ring-1 ring-primary/30 shadow-xs'
                    : 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                  : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
              )}
            >
              {renderIcon(srv, isActive)}

              {isColonyMuted && (
                <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-sidebar border border-border/80 flex items-center justify-center z-20 shadow-xs">
                  <BellOff className="size-2 text-muted-foreground" />
                </span>
              )}

              {/* Discord-style bottom-right unread badge pill for server */}
              <CountBadge count={serverUnread} placement="corner" className="animate-in zoom-in-75" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            <div>
              <div>{srv.name}</div>
              <div className="text-[10px] text-muted-foreground">
                {isColonyMuted ? t('Dibisukan · ') : ''}
                {t('Klik kanan: Pengaturan Notifikasi')}
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    );
  };

  return (
    <div id="anticeil-mini-rail" className="w-14 shrink-0 bg-sidebar border-r border-sidebar-border flex flex-col items-center select-none z-10 h-full overflow-hidden">
      {/* 1. Fixed top buttons: AI Command Center (Logo), Hub Fitur (LayoutGrid) with symmetrical gap-2 */}
      <div className="w-full flex flex-col items-center gap-2 pt-2 shrink-0">
        {/* 1. Top Button: Logo Anticeil -> AI Command Center (Halaman Utama) */}
        <div className="relative group w-full flex items-center justify-center">
          <span
            className={cn(
              'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
              isAiCurrentlyActive
                ? 'h-10'
                : 'h-0 group-hover:h-3.5 opacity-80',
            )}
          />

          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              {(() => {
                const isDefaultIcon = !currentAppIcon || currentAppIcon === 'default';
                return (
                  <button
                    onClick={() => {
                      if (onSelectAiCenter) {
                        onSelectAiCenter();
                      } else {
                        handleSelect('ai-center');
                      }
                    }}
                    className={cn(
                      'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px] overflow-hidden group/logo',
                      isDefaultIcon
                        ? isAiCurrentlyActive
                          ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                          : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground'
                        : isAiCurrentlyActive
                        ? 'ring-2 ring-primary shadow-sm scale-105'
                        : 'hover:scale-105 hover:shadow-xs',
                    )}
                  >
                    {isDefaultIcon ? (
                      <AnticeilLogo className="size-6 transition-transform duration-200 group-hover/logo:scale-110" />
                    ) : (
                      <AnticeilAppIcon
                        iconId={currentAppIcon}
                        className="w-full h-full"
                        rounded="rounded-[14px]"
                      />
                    )}
                  </button>
                );
              })()}
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
              {t('Atlas Agent')}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* 2. Dedicated Button: Direct Messages & Home Activities (Pesan Langsung & Aktivitas) */}
        <div className="relative group w-full flex items-center justify-center">
          <span
            className={cn(
              'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
              isDirectMessagesActive
                ? 'h-10'
                : mainUnread
                ? 'h-2 group-hover:h-5'
                : 'h-0 group-hover:h-3.5 opacity-80',
            )}
          />

          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                onClick={() => handleSelect('anticeil')}
                className={cn(
                  'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px]',
                  isDirectMessagesActive
                    ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                    : 'bg-sidebar-accent text-muted-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
                )}
              >
                <LayoutGrid className="w-5 h-5 transition-transform duration-200 group-hover:scale-105" />

                {/* Discord-style bottom-right unread badge pill */}
                <CountBadge count={mainUnread} placement="corner" className="animate-in zoom-in-75" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
              {t('Hub Fitur & Pesan Langsung')}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* 3. Button Expand Sidebar (Ditaruh tepat di bawah tombol 4 kotak dan di atas button switch colony/teman) */}
        {isSidebarCollapsed && onToggleCollapseSidebar && (
          <div className="relative group w-full flex items-center justify-center animate-in fade-in zoom-in-75 duration-150">
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleCollapseSidebar}
                  className="group relative size-10 rounded-[14px] bg-sidebar-accent hover:bg-sidebar-accent/80 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 font-bold text-muted-foreground hover:text-foreground shadow-xs"
                  aria-label={t('Buka Sidebar (Ctrl+B)')}
                >
                  <PanelLeftOpen className="w-5 h-5 transition-transform duration-200 group-hover:scale-110" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
                {t('Buka Sidebar')} <kbd className="ml-1 text-[10px] text-muted-foreground font-mono">Ctrl+B</kbd>
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>

      {/* Scrollable lower rail: Switcher, Add (+), then list */}
      <div
        className="flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden scrollbar-none [&::-webkit-scrollbar]:hidden flex flex-col items-center gap-2 pt-2 pb-16"
        onDragOver={(e) => {
          if (draggedItemId && draggedFromFolderId) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
          }
        }}
        onDrop={(e) => {
          if (draggedItemId && draggedFromFolderId) {
            e.preventDefault();
            handleRemoveFromFolder(draggedItemId, draggedFromFolderId);
            setDraggedItemId(null);
            setDraggedFromFolderId(null);
          }
        }}
      >
        {/* Switcher Button: Servers vs Friends (matches standard server icon aesthetic) */}
        <div className="relative group w-full flex items-center justify-center">
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleToggleMode}
                className={cn(
                  'group relative size-10 rounded-[14px] bg-sidebar-accent hover:bg-sidebar-accent/80 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 font-bold',
                  isFriendsMode ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                )}
                aria-label={isFriendsMode ? t('Mode Teman. Klik untuk ganti ke Mode Colony') : t('Mode Colony. Klik untuk ganti ke Mode Teman')}
              >
                {isFriendsMode ? (
                  <Users className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-foreground" />
                ) : (
                  <Compass className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-muted-foreground group-hover:text-foreground" />
                )}

                {/* Badge: total server unreads (when in server mode) or total DM unreads (when in friend mode) */}
                <CountBadge
                  count={isFriendsMode ? friendModeBadge : serverModeBadge}
                  placement="corner"
                />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
              {isFriendsMode ? t('Mode: Teman (Klik untuk Mode Colony)') : t('Mode: Colony (Klik untuk Mode Teman)')}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Add (+) Button: Add Server vs Add Friend */}
        <div className="relative group w-full flex items-center justify-center">
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={isFriendsMode ? onOpenAddFriend : handleCreate}
                className="group relative size-10 rounded-[14px] bg-sidebar-accent hover:bg-sidebar-accent/80 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 font-bold text-muted-foreground hover:text-foreground"
              >
                {isFriendsMode ? (
                  <UserPlus className="w-5 h-5 transition-transform duration-200 group-hover:scale-110 text-muted-foreground group-hover:text-foreground" />
                ) : (
                  <Plus className="w-5 h-5 transition-transform duration-200 group-hover:rotate-90 text-muted-foreground group-hover:text-foreground" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
              {isFriendsMode ? t('Tambah Teman Baru') : t('Buat Colony Baru')}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Separator before list */}
        {railEntries.length > 0 && (
          <div className="w-8 h-[2px] bg-border rounded-full my-0.5 shrink-0" />
        )}

        {/* Mode-specific list: Folders and Standalone Items */}
        {railEntries.map((entry) => {
          if (entry.type === 'item') {
            return isFriendsMode
              ? renderRailFriendItem(entry.item)
              : renderRailServerItem(entry.item);
          }

          const folder = entry.folder;
          const items = entry.items;
          const isAnyChildActive = items.some((it) =>
            isFriendsMode
              ? activeChannelId === `dm-${it.id}` ||
                activeChannelId === it.id ||
                (Boolean(activeChannelId?.startsWith('dm-')) && Boolean(activeChannelId?.includes(it.id)))
              : currentActiveId === it.id,
          );
          const folderUnread = getFolderUnreadBadge(folder.itemIds);
          const folderTooltipText = folder.name?.trim() || items.map((it) => it.name).join(', ');

          if (!folder.expanded) {
            return (
              <div
                key={folder.id}
                className="relative group w-full flex items-center justify-center"
                onDragOver={(e) => {
                  if (!draggedItemId || folder.itemIds.includes(draggedItemId)) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
                }}
                onDragLeave={() => {
                  if (dragOverFolderId === folder.id) setDragOverFolderId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!draggedItemId) return;
                  handleDropOnFolder(draggedItemId, folder.id, draggedFromFolderId);
                }}
              >
                <span
                  className={cn(
                    'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
                    isAnyChildActive
                      ? 'h-10'
                      : folderUnread
                      ? 'h-2 group-hover:h-5'
                      : 'h-0 group-hover:h-3.5 opacity-80',
                  )}
                />

                {renderFolderRenameControls(
                  folder,
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => toggleFolderExpanded(folder.id)}
                        onContextMenu={(e) => handleDissolveFolder(folder.id, e)}
                        className={cn(
                          'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px]',
                          dragOverFolderId === folder.id
                            ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar bg-primary/20 scale-105 shadow-md'
                            : isAnyChildActive
                            ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                            : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
                        )}
                      >
                        {items.length > 0 ? (
                          <div className="grid grid-cols-2 grid-rows-2 gap-[3px] p-[5px] w-full h-full">
                            {items.slice(0, 4).map((child: any) =>
                              isFriendsMode ? (
                                <div
                                  key={child.id}
                                  className="w-full h-full rounded-full bg-sidebar flex items-center justify-center overflow-hidden text-[8px] font-bold text-foreground"
                                >
                                  {child.imageUrl ? (
                                    <img src={child.imageUrl} alt={child.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <span>{(child.name || 'F').slice(0, 1).toUpperCase()}</span>
                                  )}
                                </div>
                              ) : (
                                <ColonyAvatar
                                  key={child.id}
                                  hub={child}
                                  size="sm"
                                  className="w-full h-full rounded-[4px] text-[8px]"
                                />
                              ),
                            )}
                          </div>
                        ) : (
                          <Folder className="size-5 fill-primary text-primary transition-transform duration-200 group-hover:scale-110" />
                        )}

                        <CountBadge count={folderUnread} placement="corner" className="animate-in zoom-in-75" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs max-w-[220px]">
                      <div>
                        <div className="font-bold line-clamp-3">{folderTooltipText}</div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {t('Klik untuk membuka, klik kanan untuk membongkar')}
                        </div>
                      </div>
                    </TooltipContent>
                  </Tooltip>,
                )}
              </div>
            );
          }

          // Expanded folder
          return (
            <div
              key={folder.id}
              className={cn(
                'w-12 py-1.5 px-0.5 rounded-[14px] bg-transparent border border-border flex flex-col items-center gap-2 transition-all duration-200 animate-in fade-in zoom-in-95',
                dragOverFolderId === folder.id && 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar bg-primary/10',
              )}
              onDragOver={(e) => {
                if (!draggedItemId || folder.itemIds.includes(draggedItemId)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverFolderId !== folder.id) setDragOverFolderId(folder.id);
              }}
              onDragLeave={() => {
                if (dragOverFolderId === folder.id) setDragOverFolderId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (!draggedItemId) return;
                handleDropOnFolder(draggedItemId, folder.id, draggedFromFolderId);
              }}
            >
              {/* Folder header toggle */}
              {renderFolderRenameControls(
                folder,
                <Tooltip delayDuration={150}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => toggleFolderExpanded(folder.id)}
                      onContextMenu={(e) => handleDissolveFolder(folder.id, e)}
                      className="relative size-10 rounded-[14px] flex items-center justify-center cursor-pointer transition-all duration-200 hover:bg-sidebar-accent/80 text-primary"
                    >
                      <FolderOpen className="size-5 fill-primary/40 text-primary transition-transform duration-200 hover:scale-110" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
                    <div>
                      <div className="font-bold">{folder.name || t('Folder')}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {t('Klik untuk menutup folder, klik kanan untuk membongkar')}
                      </div>
                    </div>
                  </TooltipContent>
                </Tooltip>,
              )}

              {/* Items inside folder */}
              {items.map((it) =>
                isFriendsMode
                  ? renderRailFriendItem(it, folder.id)
                  : renderRailServerItem(it, folder.id),
              )}
            </div>
          );
        })}
      </div>

      {/* Per-Colony Notification Settings Dialog (Right-click on Colony icon) */}
      <Dialog
        open={Boolean(notifDialogColony)}
        onOpenChange={(open) => {
          if (!open) setNotifDialogColony(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Bell className="w-4 h-4 text-primary" />
              <span>{t('Pengaturan Notifikasi Colony')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {notifDialogColony?.name}
            </DialogDescription>
          </DialogHeader>

          {colonyNotifForm && notifDialogColony && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border/70 bg-muted/20">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    {t('Bisukan Colony')}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t('Sembunyikan notifikasi pesan baru kecuali @mention langsung.')}
                  </div>
                </div>
                <Switch
                  checked={colonyNotifForm.isMuted}
                  disabled={savingColonyNotif}
                  onCheckedChange={async (checked) => {
                    setSavingColonyNotif(true);
                    const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                      isMuted: checked,
                      muteDuration: checked ? 'forever' : null,
                      mutedUntil: null,
                    });
                    setColonyNotifForm(next);
                    setSavingColonyNotif(false);
                    toast.success(checked ? t('Colony dibisukan') : t('Colony dibunyikan kembali'));
                  }}
                />
              </div>

              {colonyNotifForm.isMuted && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Durasi Bisukan')}
                  </label>
                  <Select
                    value={colonyNotifForm.muteDuration || 'forever'}
                    onValueChange={async (val) => {
                      const mins =
                        val === '15m' ? 15 : val === '1h' ? 60 : val === '8h' ? 480 : val === '24h' ? 1440 : null;
                      const mutedUntil = mins ? new Date(Date.now() + mins * 60 * 1000).toISOString() : null;
                      const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                        isMuted: true,
                        muteDuration: val,
                        mutedUntil,
                      });
                      setColonyNotifForm(next);
                      toast.success(t('Durasi pembisuan diperbarui'));
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15m">{t('15 Menit')}</SelectItem>
                      <SelectItem value="1h">{t('1 Jam')}</SelectItem>
                      <SelectItem value="8h">{t('8 Jam')}</SelectItem>
                      <SelectItem value="24h">{t('24 Jam')}</SelectItem>
                      <SelectItem value="forever">{t('Sampai saya nyalakan lagi')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Tingkat Notifikasi')}
                </label>
                <Select
                  value={colonyNotifForm.level}
                  onValueChange={async (val: 'all' | 'mentions' | 'nothing') => {
                    const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                      level: val,
                    });
                    setColonyNotifForm(next);
                    toast.success(t('Tingkat notifikasi colony diperbarui'));
                  }}
                >
                  <SelectTrigger className="h-9 text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('Semua Pesan')}</SelectItem>
                    <SelectItem value="mentions">{t('Hanya @mentions')}</SelectItem>
                    <SelectItem value="nothing">{t('Tidak Ada Notifikasi')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-xl border border-border/70 divide-y divide-border/60 overflow-hidden">
                <div className="p-3 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-foreground">
                    {t('Abaikan @everyone dan @here')}
                  </span>
                  <Switch
                    checked={colonyNotifForm.suppressEveryone}
                    onCheckedChange={async (checked) => {
                      const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                        suppressEveryone: checked,
                      });
                      setColonyNotifForm(next);
                      toast.success(t('Pengaturan disimpan'));
                    }}
                  />
                </div>
                <div className="p-3 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-foreground">
                    {t('Abaikan semua @role mentions')}
                  </span>
                  <Switch
                    checked={colonyNotifForm.suppressRoles}
                    onCheckedChange={async (checked) => {
                      const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                        suppressRoles: checked,
                      });
                      setColonyNotifForm(next);
                      toast.success(t('Pengaturan disimpan'));
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Backward-compatible aliases
export const ColonyRail = MiniRail;
export const ServerRail = MiniRail;
