import React from 'react';
import { MiniRail } from '@/shared/ui/colonies/mini-rail';;
import type { Colony, ColonyChannel } from '@/core/types';

export interface MiniRailWrapperProps {
  colonies: Colony[];
  activeColonyId: string;
  unreadCounts: Record<string, number | string>;
  currentUser: any;
  channels: ColonyChannel[];
  dmChannels?: ColonyChannel[];
  members?: any[];
  platformName?: string;
  railMode: 'servers' | 'friends';
  friends: any[];
  pendingFriendsCount?: number;
  messageRequestsCount?: number;
  activeChannelId: string;
  homeView?: any;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setHomeView?: (view: any) => void;
  navigate?: (path: string) => void;
  onNavigateToApps?: () => void;
  onOpenNotetaker?: () => void;
  setAuthFeatureInfo: (info: { title: string; desc: string }) => void;
  setIsAuthRequiredOpen: (open: boolean) => void;
  requireAuth: (action: () => void, title?: string, desc?: string) => void;
  setIsCreateHubOpen: (open: boolean) => void;
  onToggleRailMode: () => void;
  handleStartDM: (member: any) => void;
  setIsAddFriendDialogOpen: (open: boolean) => void;
  isSidebarCollapsed?: boolean;
  onToggleCollapseSidebar?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export type ColonyRailWrapperProps = MiniRailWrapperProps;

export const MiniRailWrapper: React.FC<MiniRailWrapperProps> = ({
  colonies,
  activeColonyId,
  unreadCounts,
  currentUser,
  channels,
  dmChannels,
  members,
  platformName,
  railMode,
  friends,
  pendingFriendsCount = 0,
  messageRequestsCount = 0,
  activeChannelId,
  setActiveColonyId,
  setActiveChannelId,
  setHomeView,
  navigate,
  onNavigateToApps,
  onOpenNotetaker,
  setAuthFeatureInfo,
  setIsAuthRequiredOpen,
  requireAuth,
  setIsCreateHubOpen,
  onToggleRailMode,
  handleStartDM,
  setIsAddFriendDialogOpen,
  homeView,
  isSidebarCollapsed,
  onToggleCollapseSidebar,
  t,
}) => {
  return (
    <MiniRail
      currentUser={currentUser}
      servers={colonies}
      activeServerId={activeColonyId}
      unreadCounts={unreadCounts}
      pendingFriendsCount={pendingFriendsCount}
      messageRequestsCount={messageRequestsCount}
      homeView={homeView}
      isSidebarCollapsed={isSidebarCollapsed}
      onToggleCollapseSidebar={onToggleCollapseSidebar}
      isAiActive={activeColonyId === 'anticeil' && homeView === 'ai' && !activeChannelId}
      onOpenNotetaker={onOpenNotetaker}
      onSelectAiCenter={() => {
        setActiveColonyId('anticeil');
        setActiveChannelId('');
        setHomeView?.('ai');
        navigate?.('/ai');
      }}
      onSelectServer={(id) => {
        if (id === 'ai-center') {
          setActiveColonyId('anticeil');
          setActiveChannelId('');
          setHomeView?.('ai');
          navigate?.('/ai');
          return;
        }
        if (id !== 'anticeil' && !currentUser) {
          setAuthFeatureInfo({
            title: t('Akses Colony'),
            desc: t('Masuk ke Anticeil untuk mengakses saluran dan mengobrol di colony ini.'),
          });
          setIsAuthRequiredOpen(true);
          return;
        }
        if (id === 'anticeil') {
          setActiveColonyId('anticeil');
          setActiveChannelId('');
          if (onNavigateToApps) {
            onNavigateToApps();
          } else {
            setHomeView?.('apps');
            navigate?.('/applications');
          }
          return;
        }
        setActiveColonyId(id);
        const firstCh = channels.find(
          (c) => (c.colonyId || 'anticeil') === id && (c.type === 'text' || !c.type) && !c.isDirectMessage,
        );
        setActiveChannelId(firstCh?.id || '');
      }}
      onOpenCreateServer={() =>
        requireAuth(
          () => setIsCreateHubOpen(true),
          t('Buat Colony Komunitas'),
          t('Masuk ke Anticeil untuk membuat colony komunitas Anda sendiri.'),
        )
      }
      platformName={platformName}
      railMode={railMode}
      onToggleRailMode={onToggleRailMode}
      friends={friends}
      dmChannels={dmChannels || channels.filter((c) => c.isDirectMessage || c.id.startsWith('dm-'))}
      members={members}
      activeChannelId={activeChannelId}
      onSelectFriend={(f) => {
        if (f.dmChannelId) {
          setActiveColonyId('anticeil');
          setActiveChannelId(f.dmChannelId);
          setHomeView?.(undefined);
        } else {
          handleStartDM(f);
        }
      }}
      onOpenAddFriend={() =>
        requireAuth(
          () => setIsAddFriendDialogOpen(true),
          t('Tambah Teman Baru'),
          t('Masuk ke Anticeil untuk menambahkan teman baru.'),
        )
      }
    />
  );
};

export const ColonyRailWrapper = MiniRailWrapper;
