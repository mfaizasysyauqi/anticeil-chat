import { useMemo } from 'react';
import { Users, UserPlus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { useTranslation } from '@/core/i18n/index';
import { cn, formatUsername } from '@/shared/utils/index';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { StoryRingWrap } from '@/shared/ui/story-ring-wrap';
import {
  useRailFolders,
  useRecentItemIds,
  FolderSectionHeader,
  RecentItemsStrip,
} from '@/shared/ui/rail-folder-section';
import { FriendItem } from '@/shared/ui/friends/friend-item.tsx';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import type { ChatPrefs, ChatPrefsAction, MuteDuration } from '@/shared/hooks/chat-prefs-api';
import type { FriendMember, FriendsTab } from '@/shared/contracts/friends/index';

interface FriendsListProps {
  friendsTab: FriendsTab;
  friendsSearchQuery: string;
  onSearchChange: (query: string) => void;
  filteredFriends: FriendMember[];
  allFriends?: FriendMember[];
  currentUserId?: string;
  pinnedFriendIds?: string[];
  prefs?: ChatPrefs;
  headerAction?: React.ReactNode;
  onStartDM: (member: FriendMember) => void;
  onSwitchToAddTab: () => void;
  onTogglePinFriend?: (friendId: string) => void;
  onDeleteFriend?: (friendId: string) => void;
  onBlockUser?: (member: FriendMember) => void;
  onPrefsAction?: (targetId: string, action: ChatPrefsAction, duration?: MuteDuration) => void;
  onToggleListItem?: (listId: string, targetId: string) => void;
  onOpenNewList?: (targetId: string) => void;
  onClearChat?: (member: FriendMember) => void;
  storyRingUserIds?: string[];
}

export function FriendsList({
  friendsTab,
  friendsSearchQuery,
  filteredFriends,
  allFriends = [],
  currentUserId,
  pinnedFriendIds = [],
  prefs,
  onStartDM,
  onSwitchToAddTab,
  onTogglePinFriend,
  onDeleteFriend,
  onBlockUser,
  onPrefsAction,
  onToggleListItem,
  onOpenNewList,
  onClearChat,
  storyRingUserIds = [],
  headerAction,
}: FriendsListProps) {
  const { t } = useTranslation();
  const uid = currentUserId || 'guest';

  const {
    folders: friendFolders,
    collapsedSectionIds,
    toggleCollapse,
    saveFolderName,
  } = useRailFolders(currentUserId);

  const { recentIds, recordRecent, removeRecent } = useRecentItemIds(
    `anticeil_recent_friends_${uid}`,
    'anticeil_recent_friends_updated',
    10,
  );

  const handleOpenDm = (member: FriendMember) => {
    recordRecent(member.id);
    onStartDM(member);
  };

  const recentStripItems = useMemo(() => {
    const source = allFriends.length > 0 ? allFriends : filteredFriends;
    return recentIds
      .map((id) => source.find((f) => f.id === id))
      .filter((f): f is FriendMember => Boolean(f))
      .map((f) => ({
        id: f.id,
        label: <DisplayNameText name={f.name} userId={f.id} displayNameStyle={f.displayNameStyle} />,
        tooltip: f.username ? `${f.name} (${formatUsername(f.username)})` : f.name,
        data: f,
        renderIcon: () => (
          <StoryRingWrap active={storyRingUserIds.includes(f.id)}>
            <CommunityAvatar
              name={f.name}
              imageUrl={f.avatar}
              size={44}
              status={f.status as 'online' | 'idle' | 'dnd' | 'offline' | undefined}
              showStatus={true}
            />
          </StoryRingWrap>
        ),
      }));
  }, [recentIds, allFriends, filteredFriends, storyRingUserIds]);

  const isSearching = Boolean(friendsSearchQuery.trim());
  const folderSections = !isSearching
    ? friendFolders
        .map((folder) => ({
          folder,
          friends: folder.itemIds
            .map((id) => filteredFriends.find((f) => f.id === id))
            .filter((f): f is FriendMember => Boolean(f)),
        }))
        .filter((sec) => sec.friends.length > 0)
    : [];
  const folderedIds = new Set(folderSections.flatMap((s) => s.friends.map((f) => f.id)));
  const unfolderedFriends = filteredFriends.filter((f) => !folderedIds.has(f.id));

  const renderFriendItems = (items: FriendMember[]) => (
    <div className="space-y-0.5">
      {items.map((member) => (
        <FriendItem
          key={member.id}
          member={member}
          isPinned={pinnedFriendIds.includes(member.id)}
          prefs={prefs}
          onStartDM={handleOpenDm}
          onTogglePinFriend={onTogglePinFriend}
          onDeleteFriend={onDeleteFriend}
          onBlockUser={onBlockUser}
          onPrefsAction={onPrefsAction}
          onToggleListItem={onToggleListItem}
          onOpenNewList={onOpenNewList}
          onClearChat={onClearChat}
          hasStory={storyRingUserIds.includes(member.id)}
        />
      ))}
    </div>
  );

  return (
    <div className="w-full space-y-6">
      {!isSearching && (
        <RecentItemsStrip
          title={t('Teman yang Dibuka Sebelumnya')}
          description={t('Diurutkan dari yang paling baru dibuka')}
          items={recentStripItems}
          onSelect={handleOpenDm}
          onRemove={removeRecent}
          removeTitle={t('Hapus dari riwayat')}
        />
      )}

      {filteredFriends.length === 0 ? (
        <div>
          <PageSectionHeader
            icon={Users}
            title={friendsTab === 'online' ? t('Online') : t('Semua Teman')}
            count={0}
            className={cn('mb-3', headerAction && 'flex-row items-center')}
          >
            {headerAction}
          </PageSectionHeader>
          <EmptyState
            icon={<Users className="size-8 stroke-[1.8] text-primary/80" />}
            title={
              friendsTab === 'online'
                ? t('Tidak ada teman online')
                : t('Belum ada teman')
            }
            description={
              friendsTab === 'online'
                ? t('Saat teman Anda online, mereka akan muncul di sini.')
                : t('Tambahkan teman untuk mulai mengobrol dan berkolaborasi!')
            }
            action={
              friendsTab !== 'online' ? (
                <Button
                  size="sm"
                  onClick={onSwitchToAddTab}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-8 text-xs cursor-pointer shadow-2xs"
                >
                  <UserPlus className="size-3.5 mr-1.5" /> {t('Tambah Teman')}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <div className="space-y-6">
          {folderSections.map(({ folder, friends: fMembers }) => {
            const isCollapsed = Boolean(collapsedSectionIds[folder.id]);
            return (
              <div key={folder.id} className="space-y-2.5">
                <FolderSectionHeader
                  folder={folder}
                  count={fMembers.length}
                  isCollapsed={isCollapsed}
                  onToggleCollapse={() => toggleCollapse(folder.id)}
                  onRename={(newName) => saveFolderName(folder.id, newName)}
                  t={t}
                />
                {!isCollapsed && renderFriendItems(fMembers)}
              </div>
            );
          })}

          {(unfolderedFriends.length > 0 || folderSections.length === 0) && (
            <div>
              <PageSectionHeader
                icon={Users}
                title={
                  folderSections.length > 0
                    ? t('Teman Lainnya')
                    : friendsTab === 'online'
                    ? t('Online')
                    : t('Semua Teman')
                }
                count={unfolderedFriends.length}
                className={cn('mb-3', headerAction && 'flex-row items-center')}
              >
                {headerAction}
              </PageSectionHeader>
              {renderFriendItems(unfolderedFriends)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
