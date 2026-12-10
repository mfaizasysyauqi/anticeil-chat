import { useState, useMemo } from 'react';
import { ShieldBan, Users, MessageSquare, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ChatListFilterBar, type ChatListFilter } from '@/components/ui/chat-list-filter-bar';
import { CreateChatListDialog } from '@/components/ui/create-chat-list-dialog';
import { useChatPrefs } from '@/features/chat/api/chat-prefs-api';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { cn, formatUsername } from '@/lib/utils';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { PageSectionHeader } from '@/components/ui/page-section-header';
import { useTranslation } from '@/core/i18n';
import { FriendsHeader } from './friends-header';
import { FriendsList } from './friends-list';
import { AddFriendTab } from './add-friend-tab';
import { AddFriendDialog } from './add-friend-dialog';
import { PendingRequestsTab } from './pending-requests-tab';
import { ActiveNowSidebar } from './active-now-sidebar';
import type { FriendMember, FriendRequest, FriendsTab } from '../types';

interface FriendsViewProps {
  friendsTab: FriendsTab;
  onTabChange: (tab: FriendsTab) => void;
  onlineFriends: FriendMember[];
  allFriends: FriendMember[];
  filteredFriends: FriendMember[];
  blockedUsers?: FriendMember[];
  friendRequests: FriendRequest[];
  friendsSearchQuery: string;
  onSearchChange: (query: string) => void;
  onStartDM: (member: FriendMember) => void;
  onAddFriend: (username: string, userId?: string, note?: string) => Promise<void> | void;
  isAddingFriend?: boolean;
  currentUser?: any;
  members?: any[];
  dmChannels?: any[];
  onSelectDmChannel?: (channelId: string) => void;
  onOpenCreateGroupDm?: () => void;
  onAcceptRequest: (req: FriendRequest) => void;
  onRejectRequest: (req: FriendRequest) => void;
  onCancelRequest: (req: FriendRequest) => void;
  pinnedFriendIds?: string[];
  onTogglePinFriend?: (friendId: string) => void;
  onDeleteFriend?: (friendId: string) => void;
  onBlockUser?: (member: FriendMember) => void;
  onUnblockUser?: (userId: string) => void;
  onOpenDmSearch: () => void;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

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
  requireAuth,
}: FriendsViewProps) {
  const { t } = useTranslation();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const { prefs, performAction, createList, toggleListItem, deleteList } = useChatPrefs(currentUser?.id);
  const [activeListFilter, setActiveListFilter] = useState<ChatListFilter>('all');
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListInitialIds, setNewListInitialIds] = useState<string[]>([]);

  const safeOnlineFriends = !currentUser ? [] : onlineFriends;
  const safeAllFriends = !currentUser ? [] : allFriends;
  const baseFilteredFriends = !currentUser ? [] : filteredFriends;
  const safeBlockedUsers = !currentUser ? [] : blockedUsers;
  const safeFriendRequests = !currentUser ? [] : friendRequests;

  const groupDmChannels = useMemo(() => {
    if (!currentUser) return [];
    const q = friendsSearchQuery.trim().toLowerCase();
    return (dmChannels || []).filter((dm) => {
      const isGroup = Boolean(dm?.isGroupDm || String(dm?.id || '').startsWith('gdm-'));
      if (!isGroup) return false;
      if (!q) return true;
      return String(dm?.name || '').toLowerCase().includes(q);
    });
  }, [currentUser, dmChannels, friendsSearchQuery]);

  const safeFilteredFriends = useMemo(() => {
    if (activeListFilter === 'unread') {
      return baseFilteredFriends.filter((f) => prefs.unreadIds.includes(f.id));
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
  }, [baseFilteredFriends, activeListFilter, prefs]);

  const isFriendUnread = (f: FriendMember) =>
    prefs.unreadIds.includes(f.id) || Boolean((f as any).unreadCount > 0);

  const friendCountsByList = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of prefs.lists) {
      map[l.id] = safeAllFriends.filter(
        (f) => l.itemIds.includes(f.id) && isFriendUnread(f),
      ).length;
    }
    return map;
  }, [prefs.lists, prefs.unreadIds, safeAllFriends]);

  const handleClearFriendChat = async (member: FriendMember) => {
    const uid = currentUser?.id;
    const dmId = uid ? `dm-${[String(uid), String(member.id)].sort().join('-')}` : `dm-${member.id}`;
    try {
      const { api } = await import('@/lib/api');
      await api.delete(`/v1/colony/channels/${encodeURIComponent(dmId)}/history?peerId=${encodeURIComponent(member.id)}`);
    } catch {}
    try {
      const raw = localStorage.getItem('anticeil_colony_messages_v3');
      if (raw) {
        const map = JSON.parse(raw);
        delete map[`dm-${member.id}`];
        delete map[dmId];
        localStorage.setItem('anticeil_colony_messages_v3', JSON.stringify(map));
      }
      window.dispatchEvent(new CustomEvent('anticeil_messages_cleared', { detail: { channelIds: [`dm-${member.id}`, dmId] } }));
    } catch {}
    toast.success(t('Riwayat chat dengan {{name}} dibersihkan.', { name: member.name }));
  };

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

      {(friendsTab === 'online' || friendsTab === 'all') && currentUser && (
        <div className={horizontalPadding}>
          <ChatListFilterBar
            activeFilter={activeListFilter}
            onSelectFilter={setActiveListFilter}
            unreadCount={safeAllFriends.filter((f) => prefs.unreadIds.includes(f.id)).length}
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
              <div className="w-full space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <PageSectionHeader
                    icon={Users}
                    title={t('Group DM')}
                    count={groupDmChannels.length}
                  />
                  {onOpenCreateGroupDm && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={onOpenCreateGroupDm}
                      className="h-7 px-2.5 text-xs gap-1 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t('Buat Group DM')}</span>
                    </Button>
                  )}
                </div>
                {groupDmChannels.length === 0 ? (
                  <EmptyState
                    icon={<Users className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                    title={t('Belum Ada Group DM')}
                    description={t('Buat Group DM untuk mengobrol bersama hingga 9 teman dalam satu ruang obrolan.')}
                    action={
                      onOpenCreateGroupDm ? (
                        <Button
                          size="sm"
                          onClick={onOpenCreateGroupDm}
                          className="h-8 px-4 text-xs font-semibold gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t('Buat Group DM')}</span>
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="space-y-1">
                    {groupDmChannels.map((dm) => {
                      const memberCount = Array.isArray(dm.dmUserIds) ? dm.dmUserIds.length : 0;
                      return (
                        <div
                          key={dm.id}
                          onClick={() => onSelectDmChannel?.(dm.id)}
                          className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/60 border-t border-border/40 transition-colors group cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <CommunityAvatar
                              name={dm.name || 'Group DM'}
                              imageUrl={dm.iconUrl || dm.avatar}
                              size={40}
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                                {dm.name || t('Group DM')}
                              </span>
                              <span className="text-xs text-muted-foreground truncate">
                                {memberCount > 0
                                  ? `${memberCount} ${t('anggota')}`
                                  : t('Obrolan Grup')}
                              </span>
                            </div>
                          </div>
                          <span className="size-9 rounded-full bg-muted group-hover:bg-card text-muted-foreground group-hover:text-foreground flex items-center justify-center transition-colors shrink-0">
                            <MessageSquare className="w-4 h-4" />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeListFilter === 'blocked' || friendsTab === 'blocked' ? (
              <div className="w-full">
                <PageSectionHeader
                  icon={ShieldBan}
                  title={t('Diblokir')}
                  count={safeBlockedUsers.length}
                  className="mb-3"
                />
                {safeBlockedUsers.length === 0 ? (
                  <EmptyState
                    icon={<ShieldBan className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                    title={t('Belum Ada Pengguna Diblokir')}
                    description={t('Pengguna yang Anda blokir akan muncul di sini dan tidak dapat mengirim pesan atau permintaan pertemanan.')}
                  />
                ) : (
                  <div className="divide-y divide-border/40 border border-border/50 rounded-xl bg-card/40 overflow-hidden">
                    {safeBlockedUsers.map((u) => (
                      <div key={u.id} className="flex items-center justify-between px-4 py-3 hover:bg-accent/30 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="w-9 h-9 shrink-0 border border-border/50">
                            {u.avatar ? <AvatarImage src={u.avatar} alt={u.name} /> : null}
                            <AvatarFallback className="text-xs font-bold bg-destructive/10 text-destructive">
                              {u.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <DisplayNameText
                              as="p"
                              name={u.name}
                              userId={u.id}
                              className="text-sm font-semibold text-foreground truncate"
                            />
                            {u.username && (
                              <p className="text-xs text-muted-foreground truncate">{formatUsername(u.username)}</p>
                            )}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onUnblockUser?.(u.id)}
                          className="h-8 px-3 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          {t('Unblock')}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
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
                onClearChat={handleClearFriendChat}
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
        {safeOnlineFriends.length > 0 && (
          <ActiveNowSidebar
            onlineFriends={safeOnlineFriends}
            onStartDM={onStartDM}
            horizontalPadding={horizontalPadding}
            verticalPadding={verticalPadding}
          />
        )}
      </div>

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
