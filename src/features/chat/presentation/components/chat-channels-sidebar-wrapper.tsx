import React from 'react';
import { ChannelsSidebar } from '@/shared/ui/channels/channels-sidebar';;;
import { resolveUnreadCount } from '@/shared/utils/rail-utils';
import { toast } from 'sonner';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import { saveStoredColonies } from '@/features/chat/data/chat-defaults';
import { useStories } from '@/features/stories/presentation/hooks/use-stories';
import { StorySidebarSection } from '@/features/stories/presentation/components/story-sidebar-section';
import type { Colony, ColonyChannel } from '@/core/types';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

export interface ChannelsSidebarWrapperProps {
  currentUser: any;
  colonies?: Colony[];
  isHome: boolean;
  activeColony: Colony | null;
  channels: ColonyChannel[];
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  isFriendsView: boolean;
  homeView: any;
  setHomeView: any;
  messageRequests: any[];
  unreadCounts: Record<string, number | string>;
  unreadNotifCount: number;
  friends: any;
  dmChannels: any[];
  allKnownMembers: any[];
  collapsedCategories: any;
  setCollapsedCategories: any;
  threadsMap: any;
  channelThreads: any[];
  activeThread: any;
  setActiveThread: (th: any) => void;
  activeCallCounts: Record<string, number>;
  calendarEvents: any[];
  channelModals: any;
  setIsColonyEventsModalOpen: (open: boolean) => void;
  requireAuth: (action: () => void, title?: string, desc?: string) => void;
  setIsDmSearchOpen: (open: boolean) => void;
  setDmSearchQuery: (q: string) => void;
  setIsCreateGroupDmOpen?: (open: boolean) => void;
  setIsInviteOpen: (open: boolean) => void;
  setColonySettingsSection: (section: any) => void;
  setIsServerSettingsOpen: (open: boolean) => void;
  setNewChannelCategory: (cat: any) => void;
  setNewChannelType: (type: any) => void;
  setIsCreateChannelOpen: (open: boolean) => void;
  setIsCreateHubOpen: (open: boolean) => void;
  handleOpenEditChannel: (ch: any) => void;
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  setColonyToEdit: (c: any) => void;
  setColonyToDelete: (c: any) => void;
  setColonyToLeave?: (c: any) => void;
  onOpenDeleteColony?: (c: any) => void;
  onLeaveColony?: (c: any) => void;
  setIsCallPiP: (pip: boolean) => void;
  selectedAntAppId: string | null;
  onItemClick?: () => void;
  onCloseDM?: (id: string) => void;
  onLeaveGroupDM?: (id: string) => void;
  onToggleCollapseSidebar?: () => void;
  onOpenAddonsSection?: (section: AtlasAddonsSection) => void;
  onOpenChat?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export const ChannelsSidebarWrapper: React.FC<ChannelsSidebarWrapperProps> = ({
  currentUser,
  colonies = [],
  isHome,
  activeColony,
  channels,
  activeChannelId,
  setActiveChannelId,
  activeCallChannelId,
  setActiveCallChannelId,
  isFriendsView,
  homeView,
  setHomeView,
  messageRequests,
  unreadCounts,
  unreadNotifCount,
  friends,
  dmChannels,
  allKnownMembers,
  collapsedCategories,
  setCollapsedCategories,
  threadsMap,
  channelThreads,
  activeThread,
  setActiveThread,
  activeCallCounts,
  calendarEvents,
  channelModals,
  setIsColonyEventsModalOpen,
  requireAuth,
  setIsDmSearchOpen,
  setDmSearchQuery,
  setIsCreateGroupDmOpen,
  setIsInviteOpen,
  setColonySettingsSection,
  setIsServerSettingsOpen,
  setNewChannelCategory,
  setNewChannelType,
  setIsCreateChannelOpen,
  setIsCreateHubOpen,
  handleOpenEditChannel,
  setColonies,
  setColonyToEdit,
  setColonyToDelete,
  setColonyToLeave,
  onOpenDeleteColony,
  onLeaveColony,
  setIsCallPiP,
  selectedAntAppId,
  onItemClick,
  onCloseDM,
  onLeaveGroupDM,
  onToggleCollapseSidebar,
  onOpenAddonsSection,
  onOpenChat,
  t,
}) => {
  const { groups: storyGroups } = useStories(Boolean(currentUser));
  const storyRingUserIds = storyGroups
    .filter((group) => group.hasUnseen)
    .map((group) => group.userId);

  return (
    <ChannelsSidebar
      currentUser={currentUser}
      requireAuth={requireAuth}
      isHome={isHome}
      activeColony={activeColony}
      channels={channels}
      storyRingUserIds={storyRingUserIds}
      storyRow={
        currentUser ? (
          <StorySidebarSection
            currentUser={currentUser}
            members={allKnownMembers}
            friends={friends?.allFriends || []}
          />
        ) : null
      }
      onToggleCollapseSidebar={onToggleCollapseSidebar}
      onOpenAddonsSection={onOpenAddonsSection}
      onOpenChat={onOpenChat}
      activeChannelId={activeChannelId}
      setActiveChannelId={setActiveChannelId}
      activeCallChannelId={activeCallChannelId}
      setActiveCallChannelId={setActiveCallChannelId}
      isFriendsView={isFriendsView}
      homeView={homeView}
      setHomeView={setHomeView}
      messageRequestsCount={messageRequests.filter((r) => !r.isSpam).length}
      unreadNotificationsCount={unreadCounts?.['anticeil'] ?? unreadNotifCount}
      unreadCounts={unreadCounts}
      coloniesUnreadCount={(colonies || [])
        .filter((c) => c.id !== 'anticeil')
        .reduce((acc, c) => {
          const val = resolveUnreadCount(unreadCounts, c.id, (c as any).unreadCount) ?? 0;
          const n = typeof val === 'string' ? parseInt(val, 10) || 0 : val;
          return acc + n;
        }, 0)}
      setFriendsTab={friends.setFriendsTab}
      friendRequests={friends.friendRequests}
      dmChannels={dmChannels}
      members={allKnownMembers}
      collapsedCategories={collapsedCategories}
      setCollapsedCategories={setCollapsedCategories}
      threadsMap={threadsMap}
      channelThreads={channelThreads}
      activeThread={activeThread}
      setActiveThread={setActiveThread}
      activeCallCounts={activeCallCounts}
      calendarEvents={calendarEvents}
      onOpenServerEvents={() => setIsColonyEventsModalOpen(true)}
      categories={channelModals.categories}
      onOpenCreateCategory={() => channelModals.setIsCreateCategoryOpen(true)}
      onDeleteCategory={channelModals.handleDeleteCategory}
      onUpdateCategory={channelModals.handleUpdateCategory}
      onMoveChannelCategory={channelModals.handleMoveChannelCategory}
      onItemClick={onItemClick}
      onCloseDM={onCloseDM}
      onLeaveGroupDM={onLeaveGroupDM}
      onOpenCreateGroupDm={() =>
        requireAuth(
          () => setIsCreateGroupDmOpen?.(true),
          t('Buat Group DM'),
          t('Masuk ke Anticeil untuk membuat obrolan grup.'),
        )
      }
      onOpenDmSearch={() =>
        requireAuth(
          () => {
            setIsDmSearchOpen(true);
            setDmSearchQuery('');
          },
          t('Cari Percakapan'),
          t('Masuk ke Anticeil untuk memulai obrolan langsung.'),
        )
      }
      onOpenInvite={() =>
        requireAuth(
          () => setIsInviteOpen(true),
          t('Undang Teman'),
          t('Masuk untuk membagikan tautan undangan colony.'),
        )
      }
      onOpenServerSettings={(section) => {
        requireAuth(() => {
          if (section) setColonySettingsSection(section);
          setIsServerSettingsOpen(true);
        });
      }}
      onOpenCreateChannel={(category, type = 'text', categoryId) => {
        requireAuth(
          () => {
            setNewChannelCategory(category as any);
            setNewChannelType(type);
            channelModals.setTargetCategoryId(categoryId || '');
            setIsCreateChannelOpen(true);
          },
          t('Buat Saluran'),
          t('Masuk ke Anticeil untuk membuat saluran obrolan atau panggilan suara.'),
        );
      }}
      onOpenCreateColony={() =>
        requireAuth(
          () => setIsCreateHubOpen(true),
          t('Buat Colony'),
          t('Masuk ke Anticeil untuk membuat colony komunitas.'),
        )
      }
      onOpenEditChannel={(ch) => handleOpenEditChannel(ch)}
      onUpdateColonyIcon={async (file) => {
        if (!activeColony) return;
        if (file.size > 5 * 1024 * 1024) {
          toast.error(t('Ukuran file maksimal 5 MB.'));
          return;
        }
        const reader = new FileReader();
        reader.onload = async (event) => {
          const res = event.target?.result as string;
          if (res) {
            const updated: Colony = { ...activeColony, iconUrl: res };
            setColonies((prev) => {
              const next = prev.map((h) => (h.id === activeColony.id ? updated : h));
              saveStoredColonies(next);
              return next;
            });
            try {
              await colonyApi.updateColony(activeColony.id, { iconUrl: res });
            } catch {}
            toast.success(t('Foto colony berhasil diperbarui! 🖼️'));
          }
        };
        reader.readAsDataURL(file);
      }}
      onOpenEditColony={() => setColonyToEdit(activeColony)}
      onOpenDeleteColony={onOpenDeleteColony || (() => setColonyToDelete(activeColony))}
      onLeaveColony={onLeaveColony || (() => setColonyToLeave?.(activeColony))}
      setIsCallPiP={setIsCallPiP}
      selectedAntAppId={selectedAntAppId}
      userBottomDock={null}
      t={t}
    />
  );
};
