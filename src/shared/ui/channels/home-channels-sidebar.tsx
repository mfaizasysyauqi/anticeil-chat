import { useState, useEffect } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { friendsApi } from '@/shared/api/friends/friends-api';
import type { ColonyChannel, ColonyMember } from '@/core/types';
import { formatSidebarBadge } from '@/shared/ui/channels/home/home-sidebar-badge.ts';
import { HomeSidebarHeader } from '@/shared/ui/channels/home/home-sidebar-header.tsx';
import { HomeSidebarNav } from '@/shared/ui/channels/home/home-sidebar-nav.tsx';
import { HomeDmList } from '@/shared/ui/channels/home/home-dm-list.tsx';
import { ClearDmHistoryDialog } from '@/shared/ui/channels/home/clear-dm-history-dialog.tsx';

export interface HomeChannelsSidebarProps {
  currentUser?: any;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  homeView?: 'ai' | 'friends' | 'colonies' | 'servers' | 'message-requests' | 'notifications' | 'calendar' | 'assignments' | 'calls' | 'apps' | 'shop' | 'quests';
  setHomeView?: (view: 'ai' | 'friends' | 'colonies' | 'servers' | 'message-requests' | 'notifications' | 'calendar' | 'assignments' | 'calls' | 'apps' | 'shop' | 'quests') => void;
  messageRequestsCount?: number | string;
  unreadNotificationsCount?: number | string;
  unreadCounts?: Record<string, number | string>;
  coloniesUnreadCount?: number;
  setFriendsTab: (tab: any) => void;
  friendRequests: any[];
  dmChannels: ColonyChannel[];
  members: ColonyMember[];
  activeCallCounts?: Record<string, number>;
  onItemClick?: () => void;
  onCloseDM?: (id: string) => void;
  onLeaveGroupDM?: (id: string) => void;
  onOpenDmSearch: () => void;
  onOpenCreateGroupDm?: () => void;
  onToggleCollapseSidebar?: () => void;
  storyRow?: React.ReactNode;
  storyRingUserIds?: string[];
  t: (key: string, params?: Record<string, any>) => string;
}

export function HomeChannelsSidebar({
  currentUser,
  activeChannelId,
  setActiveChannelId,
  homeView = 'apps',
  setHomeView,
  messageRequestsCount = 0,
  unreadNotificationsCount: _unreadNotificationsCount = 0,
  unreadCounts,
  coloniesUnreadCount = 0,
  setFriendsTab,
  friendRequests,
  dmChannels,
  members,
  activeCallCounts = {},
  onItemClick,
  onCloseDM,
  onLeaveGroupDM,
  onOpenDmSearch,
  onOpenCreateGroupDm,
  onToggleCollapseSidebar,
  storyRow,
  storyRingUserIds,
  t,
}: HomeChannelsSidebarProps) {
  const [clearTargetDm, setClearTargetDm] = useState<{ id: string; peerId?: string | null; name: string } | null>(null);
  const [isClearingDm, setIsClearingDm] = useState(false);
  const [pinnedFriendIds, setPinnedFriendIds] = useState<string[]>([]);
  const [isDmCollapsed, setIsDmCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('anticeil_dm_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });

  const toggleDmSection = () => {
    setIsDmCollapsed((value) => {
      const next = !value;
      try {
        window.localStorage.setItem('anticeil_dm_sidebar_collapsed', next ? '1' : '0');
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    let mounted = true;
    if (currentUser?.id) {
      friendsApi.getPinnedFriends(currentUser.id).then((ids) => {
        if (mounted) setPinnedFriendIds(Array.isArray(ids) ? ids.slice(0, 3) : []);
      });
    } else {
      setPinnedFriendIds([]);
    }
    const handlePinnedUpdate = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setPinnedFriendIds(e.detail.slice(0, 3));
      }
    };
    window.addEventListener('anticeil_pinned_friends_updated', handlePinnedUpdate);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_pinned_friends_updated', handlePinnedUpdate);
    };
  }, [currentUser?.id]);

  const handleConfirmClearDm = async (scope: 'me' | 'everyone' = 'me') => {
    if (!clearTargetDm) return;
    setIsClearingDm(true);
    try {
      const params = new URLSearchParams();
      if (clearTargetDm.peerId) params.set('peerId', clearTargetDm.peerId);
      if (scope === 'everyone') params.set('scope', 'everyone');
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res: any = await api.delete(`/v1/colony/channels/${encodeURIComponent(clearTargetDm.id)}/messages${qs}`);
      const candidateIds =
        Array.isArray(res?.clearedIds) && res.clearedIds.length > 0 ? res.clearedIds : [clearTargetDm.id];
      window.dispatchEvent(
        new CustomEvent('anticeil_dm_history_cleared', {
          detail: { channelId: clearTargetDm.id, candidateIds, forEveryone: scope === 'everyone' },
        }),
      );
      setClearTargetDm(null);
      toast.success(t('Riwayat DM berhasil dihapus.'));
    } catch {
      toast.error(t('Gagal menghapus riwayat DM'));
    } finally {
      setIsClearingDm(false);
    }
  };
  const msgReqBadge = formatSidebarBadge(messageRequestsCount);
  const friendReqBadge = formatSidebarBadge(friendRequests?.length);
  const coloniesBadge = formatSidebarBadge(coloniesUnreadCount);
  return (
    <>
      <HomeSidebarHeader
        onOpenDmSearch={onOpenDmSearch}
        onToggleCollapseSidebar={onToggleCollapseSidebar}
        t={t}
      />

      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 pb-16 custom-scrollbar">
        <HomeSidebarNav
          activeChannelId={activeChannelId}
          homeView={homeView}
          setActiveChannelId={setActiveChannelId}
          setHomeView={setHomeView}
          onItemClick={onItemClick}
          coloniesBadge={coloniesBadge}
          friendReqBadge={friendReqBadge}
          msgReqBadge={msgReqBadge}
          t={t}
        />

        {storyRow && <div className="mb-1.5">{storyRow}</div>}

 <div className="px-2 mb-1.5 flex items-center justify-between text-2xs font-bold text-muted-foreground/80 label-caps">
          <button
            type="button"
            onClick={toggleDmSection}
            aria-expanded={!isDmCollapsed}
            className="flex min-w-0 cursor-pointer items-center gap-1 transition-colors select-none hover:text-foreground"
          >
            <ChevronDown
              className={cn(
                'size-3 shrink-0 transition-transform duration-200',
                isDmCollapsed && '-rotate-90',
              )}
            />
            <span className="truncate">{t('Pesan Langsung')}</span>
          </button>
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                onClick={() => (onOpenCreateGroupDm ? onOpenCreateGroupDm() : onOpenDmSearch())}
                className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors cursor-pointer"
              >
                <Plus className="size-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
              {t('Buat Group DM / Mulai DM')}
            </TooltipContent>
          </Tooltip>
        </div>

        {!isDmCollapsed && (
          <HomeDmList
            currentUser={currentUser}
          activeChannelId={activeChannelId}
          setActiveChannelId={setActiveChannelId}
          setFriendsTab={setFriendsTab}
          dmChannels={dmChannels}
          members={members}
          unreadCounts={unreadCounts}
          activeCallCounts={activeCallCounts}
          pinnedFriendIds={pinnedFriendIds}
          setPinnedFriendIds={setPinnedFriendIds}
          onItemClick={onItemClick}
          onCloseDM={onCloseDM}
          onLeaveGroupDM={onLeaveGroupDM}
          setClearTargetDm={setClearTargetDm}
          storyRingUserIds={storyRingUserIds}
          t={t}
        />
        )}
      </div>

      <ClearDmHistoryDialog
        clearTargetDm={clearTargetDm}
        onClose={() => setClearTargetDm(null)}
        onConfirm={() => handleConfirmClearDm('me')}
        onConfirmEveryone={() => handleConfirmClearDm('everyone')}
        isClearingDm={isClearingDm}
        t={t}
      />
    </>
  );
}
