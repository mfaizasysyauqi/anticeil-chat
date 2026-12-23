import { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { ChevronRight } from 'lucide-react';
import { ChatListFilterBar, type ChatListFilter } from '@/shared/ui/chat-list-filter-bar';
import { CreateChatListDialog } from '@/shared/ui/create-chat-list-dialog';
import { useChatPrefs } from '@/shared/hooks/chat-prefs-api';
import { cn, formatUsername } from '@/shared/utils/index';
import { resolveDmUnreadCount } from '@/shared/utils/rail-utils';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { useTranslation } from '@/core/i18n/index';
import { FriendsHeader } from '@/shared/ui/friends/friends-header.tsx';
import { FriendsList } from '@/shared/ui/friends/friends-list.tsx';
import { AddFriendTab } from '@/shared/ui/friends/add-friend-tab.tsx';
import { AddFriendDialog } from '@/shared/ui/friends/add-friend-dialog';
import { PendingRequestsTab } from '@/shared/ui/friends/pending-requests-tab.tsx';
import { ActiveNowContent, ActiveNowSidebar } from '@/shared/ui/friends/active-now-sidebar.tsx';
import { Sheet, SheetContent } from '@/shared/ui/sheet';
import { useFriendActivities } from '@/shared/hooks/friends/use-friend-activities.ts';
import { FriendsGroupDmSection } from '@/shared/ui/friends/friends-group-dm-section.tsx';
import { FriendsBlockedSection } from '@/shared/ui/friends/friends-blocked-section.tsx';
import { clearFriendChat } from '@/shared/ui/friends/friends-view-utils.ts';
import type { FriendMember } from '@/shared/contracts/friends/index';
import type { FriendsViewProps } from '@/shared/ui/friends/friends-view-types.ts';

export function FriendsView({
  friendsTab,
  onTabChange,
  onlineFriends,
  allFriends,
  filteredFriends,
  blockedUsers = [],
  friendRequests,
  friendsSearchQuery,
  onSearchChange,
  onStartDM,
  onAddFriend,
  isAddingFriend = false,
  currentUser,
  members,
  dmChannels = [],
  unreadCounts,
  onSelectDmChannel,
  onOpenCreateGroupDm,
  onAcceptRequest,
  onRejectRequest,
  onCancelRequest,
  pinnedFriendIds = [],
  onTogglePinFriend,
  onDeleteFriend,
  onBlockUser,
  onUnblockUser,
  onOpenDmSearch,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  storyRingUserIds,
  requireAuth,
}: FriendsViewProps) {
  const { t } = useTranslation();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches,
  );
  const [isActiveNowOpen, setIsActiveNowOpen] = useState(isDesktop);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1280px)');
    const onChange = () => setIsDesktop(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  const { prefs, performAction, createList, toggleListItem, deleteList } = useChatPrefs(currentUser?.id);
  const [activeListFilter, setActiveListFilter] = useState<ChatListFilter>('all');
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListInitialIds, setNewListInitialIds] = useState<string[]>([]);

  const safeOnlineFriends = !currentUser ? [] : onlineFriends;
  const safeAllFriends = !currentUser ? [] : allFriends;
  const baseFilteredFriends = !currentUser ? [] : filteredFriends;
  const safeBlockedUsers = !currentUser ? [] : blockedUsers;
  const safeFriendRequests = !currentUser ? [] : friendRequests;
  const { friendsWithActivity } = useFriendActivities(safeOnlineFriends);
  const showActiveNowSection =
    friendsTab === 'online' || friendsTab === 'all' || friendsTab === 'group_dm';

  const activeTargetList =
    activeListFilter !== 'all' &&
    !['unread', 'favourites', 'archived', 'blocked'].includes(activeListFilter)
      ? prefs.lists.find((list) => list.id === activeListFilter)
      : undefined;

  const isFriendUnread = (f: FriendMember) =>
    prefs.unreadIds.includes(f.id) ||
    Number(
      resolveDmUnreadCount(unreadCounts, [f.id, `dm-${f.id}`], (f as any).unreadCount),
    ) > 0;

  const isGroupDmUnread = (dm: any) =>
    prefs.unreadIds.includes(String(dm?.id)) ||
    Number(resolveDmUnreadCount(unreadCounts, [String(dm?.id)], dm?.unreadCount)) > 0;

  const groupDmChannels = useMemo(() => {
    if (!currentUser) return [];
    const q = friendsSearchQuery.trim().toLowerCase();
    return (dmChannels || []).filter((dm) => {
      const isGroup = Boolean(dm?.isGroupDm || String(dm?.id || '').startsWith('gdm-'));
      if (!isGroup) return false;
      if (activeTargetList && !activeTargetList.itemIds.includes(String(dm?.id))) return false;
      if (activeListFilter === 'unread' && !isGroupDmUnread(dm)) return false;
      if (!q) return true;
      return String(dm?.name || '').toLowerCase().includes(q);
    });
  }, [currentUser, dmChannels, friendsSearchQuery, activeTargetList, activeListFilter, prefs.unreadIds, unreadCounts]);

  const safeFilteredFriends = useMemo(() => {
    if (activeListFilter === 'unread') {
      return baseFilteredFriends.filter(isFriendUnread);
    }
    if (activeListFilter === 'favourites') {
      return baseFilteredFriends.filter((f) => prefs.favouriteIds.includes(f.id));
    }
    if (activeListFilter === 'archived') {
      return baseFilteredFriends.filter((f) => prefs.archivedIds.includes(f.id));
    }
    if (activeListFilter !== 'all') {
      const targetList = prefs.lists.find((l) => l.id === activeListFilter);
      if (targetList) {
        return baseFilteredFriends.filter((f) => targetList.itemIds.includes(f.id));
      }
    }
    return baseFilteredFriends.filter((f) => !prefs.archivedIds.includes(f.id));
  }, [baseFilteredFriends, activeListFilter, prefs, unreadCounts]);

  const friendCountsByList = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of prefs.lists) {
      const friendCount = safeAllFriends.filter(
        (f) => l.itemIds.includes(f.id) && isFriendUnread(f),
      ).length;
      const groupDmCount = groupDmChannels.filter(
        (dm) => l.itemIds.includes(String(dm.id)) && isGroupDmUnread(dm),
      ).length;
      map[l.id] = friendCount + groupDmCount;
    }
    return map;
  }, [prefs.lists, prefs.unreadIds, safeAllFriends, groupDmChannels, unreadCounts]);

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 min-w-0 bg-background overflow-hidden">
      {/* Top Header: Discord Friends Bar */}
      <FriendsHeader
        friendsTab={friendsTab}
        onTabChange={(tab) => {
          if (activeListFilter === 'blocked') {
            setActiveListFilter('all');
          }
          onTabChange(tab);
        }}
        onlineCount={safeOnlineFriends.length}
        allCount={safeAllFriends.length}
        groupDmCount={groupDmChannels.length}
        pendingCount={safeFriendRequests.length}
        blockedCount={safeBlockedUsers.length}
        searchQuery={friendsSearchQuery}
        onSearchChange={onSearchChange}
        onOpenDmSearch={onOpenDmSearch}
        onOpenCreateGroupDm={onOpenCreateGroupDm}
        onOpenAddFriendDialog={() => {
          if (!currentUser && requireAuth) {
            requireAuth(
              () => setIsAddDialogOpen(true),
              'Tambah Teman',
              'Masuk ke Anticeil untuk mencari dan menambahkan teman baru.',
            );
            return;
          }
          setIsAddDialogOpen(true);
        }}
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
      />

      {(friendsTab === 'online' || friendsTab === 'all' || friendsTab === 'group_dm') &&
        currentUser && (
        <div className={horizontalPadding}>
          <ChatListFilterBar
            activeFilter={activeListFilter}
            onSelectFilter={setActiveListFilter}
            unreadCount={
              safeAllFriends.filter(isFriendUnread).length +
              (dmChannels || []).filter(
                (dm) =>
                  (dm?.isGroupDm || String(dm?.id || '').startsWith('gdm-')) &&
                  isGroupDmUnread(dm),
              ).length
            }
            favouritesCount={safeAllFriends.filter((f) => prefs.favouriteIds.includes(f.id)).length}
            archivedCount={safeAllFriends.filter((f) => prefs.archivedIds.includes(f.id)).length}
            showBlockedFilter
            blockedCount={safeBlockedUsers.length}
            lists={prefs.lists}
            itemCountsByList={friendCountsByList}
            onDeleteList={deleteList}
            onOpenNewList={() => {
              setNewListInitialIds([]);
              setIsNewListOpen(true);
            }}
          />
        </div>
      )}

      {/* Body Content */}
      <div className="flex flex-1 min-h-0 overflow-hidden bg-background">
        {/* Main Friends Column */}
        <ScrollArea className="flex-1 min-h-0">
          <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, verticalPadding)}>
            {friendsTab === 'add' ? (
              <AddFriendTab
                onAddFriend={onAddFriend}
                isAddingFriend={isAddingFriend}
                currentUser={currentUser}
                allFriends={safeAllFriends}
                friendRequests={safeFriendRequests}
                members={members}
              />
            ) : friendsTab === 'pending' ? (
              <PendingRequestsTab
                friendRequests={safeFriendRequests}
                onAcceptRequest={onAcceptRequest}
                onRejectRequest={onRejectRequest}
                onCancelRequest={onCancelRequest}
              />
            ) : friendsTab === 'group_dm' ? (
              <FriendsGroupDmSection
                groupDmChannels={groupDmChannels}
                onOpenCreateGroupDm={onOpenCreateGroupDm}
                onSelectDmChannel={onSelectDmChannel}
                t={t}
              />
            ) : activeListFilter === 'blocked' || friendsTab === 'blocked' ? (
              <FriendsBlockedSection
                blockedUsers={safeBlockedUsers}
                onUnblockUser={onUnblockUser}
                t={t}
              />
            ) : (
              <FriendsList
                friendsTab={friendsTab}
                friendsSearchQuery={friendsSearchQuery}
                onSearchChange={onSearchChange}
                filteredFriends={safeFilteredFriends}
                allFriends={safeAllFriends}
                currentUserId={currentUser?.id}
                pinnedFriendIds={pinnedFriendIds}
                prefs={prefs}
                onStartDM={onStartDM}
                onTogglePinFriend={onTogglePinFriend}
                onDeleteFriend={onDeleteFriend}
                onBlockUser={onBlockUser}
                onPrefsAction={performAction}
                onToggleListItem={toggleListItem}
                onOpenNewList={(targetId) => {
                  setNewListInitialIds(targetId ? [targetId] : []);
                  setIsNewListOpen(true);
                }}
                onClearChat={(member) => clearFriendChat({ member, currentUser, t })}
                storyRingUserIds={storyRingUserIds}
                headerAction={
                  showActiveNowSection && !isActiveNowOpen ? (
                    <button
                      type="button"
                      onClick={() => setIsActiveNowOpen(true)}
                      className="flex cursor-pointer items-center gap-1 text-2xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <ChevronRight className="size-3.5" />
                      {t('Sedang Aktif')}
                      <span className="tabular-nums">({friendsWithActivity.length})</span>
                    </button>
                  ) : null
                }
                onSwitchToAddTab={() => {
                  if (!currentUser && requireAuth) {
                    requireAuth(
                      () => setIsAddDialogOpen(true),
                      'Tambah Teman',
                      'Masuk ke Anticeil untuk mencari dan menambahkan teman baru.',
                    );
                    return;
                  }
                  setIsAddDialogOpen(true);
                }}
              />
            )}
          </div>
        </ScrollArea>

        {/* Right Column: Discord Desktop "Sedang Aktif" (Active Now) */}
        {isActiveNowOpen && (
          <ActiveNowSidebar
            onlineFriends={friendsWithActivity}
            onStartDM={onStartDM}
            onCollapse={() => setIsActiveNowOpen(false)}
            horizontalPadding={horizontalPadding}
            verticalPadding={verticalPadding}
          />
        )}
      </div>

      {!isDesktop && (
        <Sheet open={isActiveNowOpen} onOpenChange={setIsActiveNowOpen}>
          <SheetContent side="right" hideCloseButton className="w-80 gap-0 p-3">
            <ActiveNowContent
              onlineFriends={friendsWithActivity}
              onStartDM={onStartDM}
              onCollapse={() => setIsActiveNowOpen(false)}
              collapsePosition="left"
            />
          </SheetContent>
        </Sheet>
      )}

      {/* Add Friend Modal Dialog */}
      <AddFriendDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        onAddFriend={onAddFriend}
        isAddingFriend={isAddingFriend}
        currentUser={currentUser}
        allFriends={allFriends}
        friendRequests={friendRequests}
        members={members}
      />

      {/* Create New List Dialog */}
      <CreateChatListDialog
        open={isNewListOpen}
        onOpenChange={setIsNewListOpen}
        items={safeAllFriends.map((f) => ({
          id: f.id,
          name: f.name,
          subtitle: f.username ? formatUsername(f.username) : t('Teman'),
          avatar: f.avatar || f.imageUrl,
          kind: 'friend' as const,
        }))}
        initialSelectedIds={newListInitialIds}
        onSave={async (name, selectedIds) => {
          const created = await createList(name, selectedIds);
          if (created) {
            setActiveListFilter(created.id);
            toast.success(t('List "{{name}}" berhasil dibuat.', { name: created.name }));
          }
        }}
      />
    </div>
  );
}

export type { FriendsViewProps };
