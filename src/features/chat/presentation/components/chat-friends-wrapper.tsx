import React from 'react';
import { FriendsView } from '@/shared/ui/friends/friends-view';
import { StoryStrip } from '@/features/stories/presentation/components/story-strip';
import { useStories } from '@/features/stories/presentation/hooks/use-stories';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';

export interface FriendsMainPageWrapperProps {
  friends: any;
  currentUser: any;
  members: any[];
  dmChannels?: any[];
  unreadCounts?: Record<string, number | string>;
  onSelectDmChannel?: (channelId: string) => void;
  onOpenCreateGroupDm?: () => void;
  requireAuth: (action: () => void, title?: string, desc?: string) => void;
  handleStartDM: (m: any) => void;
  setIsDmSearchOpen: (open: boolean) => void;
  setDmSearchQuery: (q: string) => void;
  setIsMobileChannelsOpen: (open: boolean) => void;
  setAuthFeatureInfo: (info: { title: string; desc: string }) => void;
  setIsAuthRequiredOpen: (open: boolean) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export const FriendsMainPageWrapper: React.FC<FriendsMainPageWrapperProps> = ({
  friends,
  currentUser,
  members,
  dmChannels,
  unreadCounts,
  onSelectDmChannel,
  onOpenCreateGroupDm,
  requireAuth,
  handleStartDM,
  setIsDmSearchOpen,
  setDmSearchQuery,
  setIsMobileChannelsOpen,
  setAuthFeatureInfo,
  setIsAuthRequiredOpen,
  t,
}) => {
  const { groups: storyGroups } = useStories(Boolean(currentUser));
  const storyRingUserIds = storyGroups
    .filter((group) => group.hasUnseen)
    .map((group) => group.userId);

  return (
    <FriendsView
      {...friends}
      currentUser={currentUser}
      storyRingUserIds={storyRingUserIds}
      requireAuth={requireAuth}
      members={members}
      dmChannels={dmChannels}
      unreadCounts={unreadCounts}
      onSelectDmChannel={onSelectDmChannel}
      onOpenCreateGroupDm={onOpenCreateGroupDm}
      onTabChange={(tab) => {
        if (tab === 'add' && !currentUser) {
          setAuthFeatureInfo({
            title: t('Tambah Teman'),
            desc: t('Masuk ke Anticeil untuk mencari dan menambahkan teman baru.'),
          });
          setIsAuthRequiredOpen(true);
          return;
        }
        friends.onTabChange(tab);
      }}
      onStartDM={handleStartDM}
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
      onOpenSidebar={() => setIsMobileChannelsOpen(true)}
      horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
      storyStrip={
        currentUser ? (
          <StoryStrip
            currentUser={currentUser}
            members={members}
            friends={friends?.allFriends || []}
          />
        ) : null
      }
    />
  );
};
