import { Plus, Link as LinkIcon, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { Input } from '@/shared/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { cn } from '@/shared/utils';
import { toast } from 'sonner';
import type { Colony } from '@/core/types';
import { ChatListFilterBar } from '@/shared/ui/chat-list-filter-bar';
import { CreateChatListDialog } from '@/shared/ui/create-chat-list-dialog';
import { ColoniesExploreTab } from '@/shared/ui/colonies/colonies-explore-tab';
import { ColoniesJoinedTab } from '@/shared/ui/colonies/colonies-joined-tab';
import { ColoniesPendingTab } from '@/shared/ui/colonies/colonies-pending-tab';
import { useColoniesView } from '@/shared/hooks/colonies/use-colonies-view';

export interface ColoniesViewProps {
  colonies?: Colony[];
  servers?: Colony[];
  unreadCounts?: Record<string, number | string>;
  onSelectColony?: (colonyId: string) => void;
  onSelectServer?: (serverId: string) => void;
  onOpenCreateColony?: () => void;
  onOpenCreateServer?: () => void;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function ColoniesView({
  colonies,
  servers,
  unreadCounts,
  onSelectColony,
  onSelectServer,
  onOpenCreateColony,
  onOpenCreateServer,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  currentUser,
  requireAuth,
}: ColoniesViewProps) {
  const model = useColoniesView({
    colonies,
    servers,
    onSelectColony,
    onSelectServer,
    onOpenCreateColony,
    onOpenCreateServer,
    currentUser,
    requireAuth,
  });

  const {
    t,
    colonyList,
    handleOpenCreateColony,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    colonyInvitations,
    isLoadingPublic,
    inviteCodeInput,
    setInviteCodeInput,
    isJoiningByCode,
    handleSelectColony,
    myColonies,
    prefs,
    createList,
    activeListFilter,
    setActiveListFilter,
    isNewListOpen,
    setIsNewListOpen,
    newListInitialIds,
    setNewListInitialIds,
    colonyCountsByList,
    filteredExplore,
    handleJoinPublic,
    handleJoinByCode,
  } = model;

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 min-w-0 bg-background overflow-hidden select-none">
      <div
        className={cn(
          'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background overflow-hidden',
          horizontalPadding
        )}
      >
        <SidebarNavToggle onClick={onOpenSidebar} />

        <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none touch-pan-x">
            <button
              onClick={() => setActiveTab('joined')}
              className={cn(
                'px-2.5 py-1 rounded-chip text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'joined'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Colony Saya')}</span>
              {myColonies.length > 0 && (
                <span className="text-xss text-muted-foreground/70">({myColonies.length})</span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('pending')}
              className={cn(
                'px-2.5 py-1 rounded-chip text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'pending'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Tertunda')}</span>
              {colonyInvitations.length > 0 && (
                <span className="size-4 rounded-full bg-destructive-solid text-destructive-foreground text-3xs font-bold flex items-center justify-center">
                  {colonyInvitations.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('explore')}
              className={cn(
                'px-2.5 py-1 rounded-chip text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'explore'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Jelajahi Colony')}</span>
            </button>
          </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Popover>
            <PopoverTrigger asChild>
              <TopBarIconButton
                title={t('Gabung via Tautan atau Kode Undangan')}
                aria-label={t('Gabung Kode')}
              >
                <LinkIcon className="size-3.5" />
              </TopBarIconButton>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-3 space-y-2.5">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground">
                  {t('Punya Tautan atau Kode Undangan?')}
                </div>
                <p className="text-2xs text-muted-foreground">
                  {t('Masukkan kode atau tautan colony untuk langsung bergabung.')}
                </p>
              </div>
              <form onSubmit={handleJoinByCode} className="flex items-center gap-1.5">
                <Input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value)}
                  placeholder="hub_xyz / inv_abc"
                  className="h-8 text-xs bg-muted/40 flex-1 min-w-0"
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={!inviteCodeInput.trim() || isJoiningByCode}
                  className="h-8 px-3 text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {isJoiningByCode ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    t('Gabung')
                  )}
                </Button>
              </form>
            </PopoverContent>
          </Popover>

          <TopBarActionButton
            onClick={handleOpenCreateColony}
            icon={<Plus className="size-3.5 stroke-[2.5]" />}
            label={t('Buat Colony')}
            iconOnlyTablet={true}
            title={t('Buat Colony')}
            aria-label={t('Buat Colony')}
          />

          <ResponsiveSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={
              activeTab === 'joined'
                ? t('Cari colony saya...')
                : activeTab === 'pending'
                ? t('Cari undangan...')
                : t('Cari komunitas...')
            }
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        </div>
      </div>

      {activeTab === 'joined' && currentUser && (
        <div className={horizontalPadding}>
          <ChatListFilterBar
            activeFilter={activeListFilter}
            onSelectFilter={setActiveListFilter}
            unreadCount={myColonies.filter((c) => prefs.unreadIds.includes(c.id)).length}
            favouritesCount={myColonies.filter((c) => prefs.favouriteIds.includes(c.id)).length}
            archivedCount={myColonies.filter((c) => prefs.archivedIds.includes(c.id)).length}
            lists={prefs.lists}
            itemCountsByList={colonyCountsByList}
            onDeleteList={model.deleteList}
            onOpenNewList={() => {
              setNewListInitialIds([]);
              setIsNewListOpen(true);
            }}
          />
        </div>
      )}

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {activeTab === 'joined' ? (
          <ColoniesJoinedTab model={model} unreadCounts={unreadCounts} />
        ) : activeTab === 'pending' ? (
          <ColoniesPendingTab model={model} />
        ) : (
          <ColoniesExploreTab
            filteredExplore={filteredExplore}
            isLoadingPublic={isLoadingPublic}
            handleOpenCreateColony={handleOpenCreateColony}
            handleJoinPublic={handleJoinPublic}
            joinedColonyIds={colonyList.map((c) => c.id)}
            handleSelectColony={handleSelectColony}
            t={t}
          />
        )}
        </div>
      </ScrollArea>

      <CreateChatListDialog
        open={isNewListOpen}
        onOpenChange={setIsNewListOpen}
        items={myColonies.map((c) => ({
          id: c.id,
          name: c.name,
          subtitle: `${c.membersCount || 1} ${t('anggota')}`,
          avatar: c.iconUrl,
          kind: 'colony' as const,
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

export const ServersView = ColoniesView;
export type ServerViewProps = ColoniesViewProps;
