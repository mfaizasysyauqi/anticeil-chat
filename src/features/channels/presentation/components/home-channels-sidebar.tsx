import { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { friendsApi } from '@/features/friends/data/datasources/friends-api';
import type { ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';
import { formatSidebarBadge } from '@/features/channels/presentation/components/home/home-sidebar-badge';
import { HomeSidebarHeader } from '@/features/channels/presentation/components/home/home-sidebar-header';
import { HomeSidebarNav } from '@/features/channels/presentation/components/home/home-sidebar-nav';
import { HomeDmList } from '@/features/channels/presentation/components/home/home-dm-list';
import { ClearDmHistoryDialog } from '@/features/channels/presentation/components/home/clear-dm-history-dialog';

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
  t,
}: HomeChannelsSidebarProps) {
  const [clearTargetDm, setClearTargetDm] = useState<{ id: string; peerId?: string | null; name: string } | null>(null);
  const [isClearingDm, setIsClearingDm] = useState(false);
  const [pinnedFriendIds, setPinnedFriendIds] = useState<string[]>([]);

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

  const handleConfirmClearDm = async () => {
    if (!clearTargetDm) return;
    setIsClearingDm(true);
    try {
      const qs = clearTargetDm.peerId ? `?peerId=${encodeURIComponent(clearTargetDm.peerId)}` : '';
      const res: any = await api.delete(`/v1/colony/channels/${encodeURIComponent(clearTargetDm.id)}/messages${qs}`);
      const candidateIds =
        Array.isArray(res?.clearedIds) && res.clearedIds.length > 0 ? res.clearedIds : [clearTargetDm.id];
      window.dispatchEvent(
        new CustomEvent('anticeil_dm_history_cleared', {
          detail: { channelId: clearTargetDm.id, candidateIds },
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

        <div className="px-2 mb-1.5 flex items-center justify-between text-2xs font-bold text-muted-foreground/80 tracking-wider uppercase">
          <span>{t('Pesan Langsung')}</span>
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                onClick={() => (onOpenCreateGroupDm ? onOpenCreateGroupDm() : onOpenDmSearch())}
                className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
              {t('Buat Group DM / Mulai DM')}
            </TooltipContent>
          </Tooltip>
        </div>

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
          t={t}
        />
      </div>

      <ClearDmHistoryDialog
        clearTargetDm={clearTargetDm}
        onClose={() => setClearTargetDm(null)}
        onConfirm={handleConfirmClearDm}
        isClearingDm={isClearingDm}
        t={t}
      />
    </>
  );
}
