import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Users,
  Search,
  ExternalLink,
  Menu,
  Sparkles,
  Compass,
  ArrowRight,
  Shield,
  Layers,
  Inbox,
  Check,
  X,
  Loader2,
  Link as LinkIcon,
  Hash,
} from 'lucide-react';
import {
  useRailFolders,
  useRecentItemIds,
  FolderSectionHeader,
  RecentItemsStrip,
} from '@/components/ui/rail-folder-section';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TopBarActionButton, TopBarIconButton } from '@/components/ui/top-bar-action-button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { InboxPopover } from '@/features/inbox';
import {
  CHANNEL_HORIZONTAL_PADDING,
  CHANNEL_VERTICAL_PADDING,
  LAYOUT_PAGE_SPACING,
  TEXT_STYLES,
  BUTTON_STYLES,
  DIALOG_STYLES,
  SURFACE_STYLES,
  PageSectionHeader,
} from '@/lib/layout-constants';
import { cn, formatUsername } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { CommunityAvatar } from '@/chat/chat-avatar';
import type { Colony } from '@/chat/chat-types';
import {
  loadStoredColonyInvitations,
  saveStoredColonyInvitations,
  loadStoredColonies,
  saveStoredColonies,
  type ColonyInvitation,
} from '@/lib/colony';
import { chatApi, colonyApi } from '@/chat/chat-api';
import { extractInviteCode } from '../api/colonies-api';
import { ColonyIcon, ColonyAvatar } from './colony-icon';
import type { RailFolder } from './mini-rail';
import { ColonyCard } from './colony-card';
import { ColoniesExploreTab } from './colonies-explore-tab';
import { ChatListFilterBar, type ChatListFilter } from '@/components/ui/chat-list-filter-bar';
import { CreateChatListDialog } from '@/components/ui/create-chat-list-dialog';
import { useChatPrefs } from '@/features/chat/api/chat-prefs-api';
import { toast } from 'sonner';

export interface ColoniesViewProps {
  colonies?: Colony[];
  servers?: Colony[];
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
  const colonyList = colonies ?? servers ?? [];
  const rawSelectColony = onSelectColony ?? onSelectServer ?? (() => {});
  const handleOpenCreateColony = onOpenCreateColony ?? onOpenCreateServer ?? (() => {});
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'joined' | 'pending' | 'explore'>('joined');
  const [searchQuery, setSearchQuery] = useState('');
  const [colonyInvitations, setColonyInvitations] = useState<ColonyInvitation[]>(() =>
    loadStoredColonyInvitations()
  );

  // Real Public Servers from Backend DB
  const [publicColonies, setPublicColonies] = useState<Colony[]>([]);
  const [isLoadingPublic, setIsLoadingPublic] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [isJoiningByCode, setIsJoiningByCode] = useState(false);

  const recentColonyStorageKey = useMemo(() => {
    const uid =
      currentUser?.id ||
      (typeof window !== 'undefined'
        ? (() => {
            try {
              return (
                JSON.parse(localStorage.getItem('anticeil_current_user') || '{}')?.id ||
                JSON.parse(localStorage.getItem('user') || '{}')?.id ||
                JSON.parse(localStorage.getItem('currentUser') || '{}')?.id
              );
            } catch {
              return null;
            }
          })()
        : null) ||
      'guest';
    return `anticeil_recent_colonies_${uid}`;
  }, [currentUser?.id]);

  const {
    recentIds: recentColonyIds,
    removeRecent: removeRecentColony,
  } = useRecentItemIds(recentColonyStorageKey, 'anticeil_recent_colonies_updated', 10);

  const {
    folders: colonyFolders,
    collapsedSectionIds,
    toggleCollapse: toggleFolderSectionCollapse,
    saveFolderName: handleSaveFolderName,
  } = useRailFolders('anticeil_colony_folders', 'anticeil_colony_folders_changed');

  const fetchColonyInvitations = useCallback(async () => {
    try {
      const live = await colonyApi.getServerInvitations();
      if (Array.isArray(live)) {
        setColonyInvitations(live);
      }
    } catch {
      setColonyInvitations(loadStoredColonyInvitations());
    }
  }, []);

  const handleSelectColony = useCallback(
    (colonyId: string) => {
      // Ensure the selected colony is present in stored colonies so activeColony never falls back to Pesan Langsung
      const stored = loadStoredColonies();
      if (!stored.some((c) => c.id === colonyId)) {
        const match =
          publicColonies.find((c) => c.id === colonyId) ||
          colonyList.find((c) => c.id === colonyId);
        if (match) {
          saveStoredColonies([...stored, { ...match, role: match.role || 'member' }]);
          window.dispatchEvent(new Event('anticeil_colonies_changed'));
        }
      }
      rawSelectColony(colonyId);
    },
    [rawSelectColony, publicColonies, colonyList],
  );

  useEffect(() => {
    fetchColonyInvitations();
    const handleUpdate = () => fetchColonyInvitations();
    window.addEventListener('anticeil_server_invites_changed', handleUpdate);
    return () => window.removeEventListener('anticeil_server_invites_changed', handleUpdate);
  }, [fetchColonyInvitations, currentUser?.id]);

  // Fetch real public hubs from database
  useEffect(() => {
    // Sync latest membersCount and onlineCount from database
    colonyApi.getColonies(currentUser?.id).then((serverColonies) => {
      if (Array.isArray(serverColonies) && serverColonies.length > 0) {
        const stored = loadStoredColonies();
        let changed = false;
        const merged = stored.map((s) => {
          const match = serverColonies.find((c) => c.id === s.id);
          if (match && (s.membersCount !== match.membersCount || s.onlineCount !== match.onlineCount)) {
            changed = true;
            return {
              ...s,
              membersCount: match.membersCount,
              onlineCount: match.onlineCount,
            };
          }
          return s;
        });
        if (changed) {
          saveStoredColonies(merged);
        }
      }
    }).catch(() => {});

    let mounted = true;
    const fetchPublicColonies = async () => {
      if (publicColonies.length === 0) {
        setIsLoadingPublic(true);
      }
      try {
        const all = await colonyApi.getDiscoverColonies();
        if (mounted && Array.isArray(all)) {
          // Strictly enforce only public colonies for discovery
          const available = all.filter(
            (h) =>
              h.id !== 'anticeil' &&
              h.id !== 'direct-messages' &&
              h.isPublic !== false &&
              h.visibility !== 'private'
          );
          setPublicColonies(available);
        }
      } catch (err) {
        console.warn('Failed to load public hubs from API', err);
      } finally {
        if (mounted) setIsLoadingPublic(false);
      }
    };

    fetchPublicColonies();
    const handleColoniesChange = () => fetchPublicColonies();
    window.addEventListener('anticeil_colonies_changed', handleColoniesChange);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_colonies_changed', handleColoniesChange);
    };
  }, [activeTab, currentUser?.id]);

  // Exclude default home if desired or keep all
  const myColonies = colonyList.filter((s) => s.id !== 'anticeil');
  const { prefs, performAction, createList, toggleListItem, deleteList } = useChatPrefs(currentUser?.id);
  const [activeListFilter, setActiveListFilter] = useState<ChatListFilter>('all');
  const [isNewListOpen, setIsNewListOpen] = useState(false);
  const [newListInitialIds, setNewListInitialIds] = useState<string[]>([]);

  const baseFilteredMyColonies = myColonies.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredMyColonies = useMemo(() => {
    if (activeListFilter === 'unread') {
      return baseFilteredMyColonies.filter((c) => prefs.unreadIds.includes(c.id));
    }
    if (activeListFilter === 'favourites') {
      return baseFilteredMyColonies.filter((c) => prefs.favouriteIds.includes(c.id));
    }
    if (activeListFilter === 'archived') {
      return baseFilteredMyColonies.filter((c) => prefs.archivedIds.includes(c.id));
    }
    if (activeListFilter !== 'all') {
      const targetList = prefs.lists.find((l) => l.id === activeListFilter);
      if (targetList) {
        return baseFilteredMyColonies.filter((c) => targetList.itemIds.includes(c.id));
      }
    }
    return baseFilteredMyColonies.filter((c) => !prefs.archivedIds.includes(c.id));
  }, [baseFilteredMyColonies, activeListFilter, prefs]);

  const isColonyUnread = (c: Colony) =>
    prefs.unreadIds.includes(c.id) || Boolean((c as any).unreadCount > 0);

  const colonyCountsByList = useMemo(() => {
    const map: Record<string, number> = {};
    for (const l of prefs.lists) {
      map[l.id] = myColonies.filter(
        (c) => l.itemIds.includes(c.id) && isColonyUnread(c),
      ).length;
    }
    return map;
  }, [prefs.lists, prefs.unreadIds, myColonies]);

  const handleLeaveColony = async (colony: Colony) => {
    try {
      await colonyApi.leaveColony(colony.id);
      toast.success(t('Berhasil keluar dari {{colony}}.', { colony: colony.name }));
    } catch {
      toast.error(t('Gagal keluar dari colony'));
    }
  };

  const filteredPendingInvites = colonyInvitations.filter(
    (inv) =>
      ((inv.colonyName || inv.serverName || "Colony") || inv.serverName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.inviterName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (inv.colonyDescription && inv.colonyDescription.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredExplore = publicColonies.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleJoinPublic = async (community: Colony) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleJoinPublic(community),
        t('Gabung Komunitas'),
        t('Masuk ke Anticeil untuk bergabung dengan colony komunitas ini.'),
      );
      return;
    }
    try {
      const joined = await colonyApi.joinColony(community);
      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: community.name }));
      handleSelectColony(joined.id || community.id);
    } catch {
      toast.error(t('Colony sudah tidak tersedia atau gagal bergabung'));
      setPublicColonies((prev) => prev.filter((c) => c.id !== community.id));
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleJoinByCode(e),
        t('Gabung via Kode'),
        t('Masuk ke Anticeil untuk bergabung dengan colony via kode undangan.'),
      );
      return;
    }
    const code = extractInviteCode(inviteCodeInput) || inviteCodeInput.trim();
    if (!code) return;
    setIsJoiningByCode(true);
    try {
      const joined = await chatApi.joinHub(code);
      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: joined.name }));
      setInviteCodeInput('');
      handleSelectColony(joined.id);
    } catch (err: any) {
      toast.error(err?.message || t('Kode undangan tidak valid atau colony tidak ditemukan'));
    } finally {
      setIsJoiningByCode(false);
    }
  };

  const handleAcceptInvitation = async (invite: ColonyInvitation) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleAcceptInvitation(invite),
        t('Terima Undangan'),
        t('Masuk ke Anticeil untuk menerima undangan colony.'),
      );
      return;
    }
    try {
      const res = await colonyApi.acceptServerInvitation(invite.id);
      const joinedHub: Colony = res?.hub || {
        id: invite.colonyId || invite.serverId || invite.id,
        name: (invite.colonyName || invite.serverName || "Colony"),
        description: invite.colonyDescription,
        initials: (invite.colonyName || invite.serverName || "Colony").slice(0, 2).toUpperCase(),
        iconType: 'initials',
        iconUrl: invite.colonyIconUrl,
        role: 'member',
        membersCount: (invite.membersCount || 1) + 1,
      };

      const updated = colonyInvitations.filter((i) => i.id !== invite.id);
      setColonyInvitations(updated);
      saveStoredColonyInvitations(updated);

      // Persist as joined hub
      const existing = loadStoredColonies();
      if (!existing.some((h) => h.id === joinedHub.id)) {
        saveStoredColonies([...existing, joinedHub]);
      }

      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: joinedHub.name }));
      handleSelectColony(joinedHub.id);
    } catch (e) {
      console.warn('Backend acceptColonyInvitation call:', e);
      toast.error(t('Gagal menerima undangan colony'));
    }
  };

  const handleRejectInvitation = async (invite: ColonyInvitation) => {
    const updated = colonyInvitations.filter((i) => i.id !== invite.id);
    setColonyInvitations(updated);
    saveStoredColonyInvitations(updated);
    try {
      await colonyApi.rejectServerInvitation(invite.id);
      toast.info(
        t('Undangan colony {{name}} telah ditolak.', {
          name: invite.colonyName || invite.serverName || t('Colony'),
        }),
      );
    } catch {
      toast.info(
        t('Undangan colony {{name}} telah dihapus.', {
          name: invite.colonyName || invite.serverName || t('Colony'),
        }),
      );
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 min-w-0 bg-background overflow-hidden select-none">
      {/* ── Top Header Bar: Discord Style (100% Match to Teman & Permintaan Pesan) ── */}
      <div
        className={cn(
          'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background overflow-hidden',
          horizontalPadding
        )}
      >
        <SidebarNavToggle onClick={onOpenSidebar} />

        {/* Tab Filter Pills: Server Saya & Jelajahi */}
        <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none touch-pan-x">
            <button
              onClick={() => setActiveTab('joined')}
              className={cn(
                'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'joined'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Colony Saya')}</span>
              {myColonies.length > 0 && (
                <span className="text-[10px] text-muted-foreground/70">({myColonies.length})</span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('pending')}
              className={cn(
                'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'pending'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Tertunda')}</span>
              {colonyInvitations.length > 0 && (
                <span className="size-4 rounded-full bg-destructive-solid text-destructive-foreground text-[9px] font-bold flex items-center justify-center">
                  {colonyInvitations.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('explore')}
              className={cn(
                'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'explore'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{t('Jelajahi Colony')}</span>
            </button>
          </div>

        {/* Right side: Join Code, Buat Colony, & Search Bar (Far Right) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Popover>
            <PopoverTrigger asChild>
              <TopBarIconButton
                title={t('Gabung via Tautan atau Kode Undangan')}
                aria-label={t('Gabung Kode')}
              >
                <LinkIcon className="w-3.5 h-3.5" />
              </TopBarIconButton>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 p-3 space-y-2.5">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground">
                  {t('Punya Tautan atau Kode Undangan?')}
                </div>
                <p className="text-[11px] text-muted-foreground">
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
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    t('Gabung')
                  )}
                </Button>
              </form>
            </PopoverContent>
          </Popover>

          {/* Primary Theme Action Button: Buat Colony */}
          <TopBarActionButton
            onClick={handleOpenCreateColony}
            icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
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
            onDeleteList={deleteList}
            onOpenNewList={() => {
              setNewListInitialIds([]);
              setIsNewListOpen(true);
            }}
          />
        </div>
      )}

      {/* ── Main Content Area ─────────────────────────────────────── */}
      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {activeTab === 'joined' ? (
          <div className="space-y-6 w-full">
            {!searchQuery.trim() && (
              <RecentItemsStrip
                title={t('Colony yang Dibuka Sebelumnya')}
                description={t('Diurutkan dari yang paling baru dibuka')}
                items={recentColonyIds
                  .map((id) => myColonies.find((c) => c.id === id))
                  .filter((c): c is Colony => Boolean(c))
                  .map((srv) => ({
                    id: srv.id,
                    label: srv.name,
                    tooltip: `${srv.name} • ${srv.membersCount || 1} ${t('anggota')}`,
                    data: srv,
                    renderIcon: () => (
                      <ColonyAvatar hub={srv} size="md" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl" />
                    ),
                  }))}
                onSelect={(srv) => handleSelectColony(srv.id)}
                onRemove={removeRecentColony}
                removeTitle={t('Hapus dari riwayat')}
                variant="squircle"
              />
            )}

            {(() => {
              const isSearching = Boolean(searchQuery.trim());
              const folderSections = !isSearching
                ? colonyFolders
                    .map((folder) => ({
                      folder,
                      colonies: folder.itemIds
                        .map((id) => filteredMyColonies.find((c) => c.id === id))
                        .filter((c): c is Colony => Boolean(c)),
                    }))
                    .filter((sec) => sec.colonies.length > 0)
                : [];
              const folderedIds = new Set(folderSections.flatMap((s) => s.colonies.map((c) => c.id)));
              const unfolderedColonies = filteredMyColonies.filter((c) => !folderedIds.has(c.id));

              if (filteredMyColonies.length === 0) {
                return (
                  <div className="space-y-3 w-full">
                    <PageSectionHeader
                      icon={Users}
                      title={t('Daftar Colony')}
                      count={0}
                    />
                    <EmptyState
                      icon={<Layers className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                      title={t('Belum Bergabung dengan Colony')}
                      description={t(
                        'Anda belum memiliki atau bergabung dengan colony komunitas. Buat colony baru atau jelajahi komunitas publik yang tersedia!'
                      )}
                      action={
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            onClick={handleOpenCreateColony}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-8 text-xs cursor-pointer shadow-2xs"
                          >
                            <Plus className="w-3.5 h-3.5 mr-1" /> {t('Buat Colony')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setActiveTab('explore')}
                            className="h-8 text-xs cursor-pointer"
                          >
                            <Compass className="w-3.5 h-3.5 mr-1" /> {t('Jelajahi Komunitas')}
                          </Button>
                        </div>
                      }
                    />
                  </div>
                );
              }

              return (
                <div className="space-y-6 w-full">
                  {folderSections.map(({ folder, colonies: fColonies }) => {
                    const isCollapsed = Boolean(collapsedSectionIds[folder.id]);
                    return (
                      <div key={folder.id} className="space-y-3 w-full">
                        <FolderSectionHeader
                          folder={folder}
                          count={fColonies.length}
                          isCollapsed={isCollapsed}
                          onToggleCollapse={() => toggleFolderSectionCollapse(folder.id)}
                          onRename={(newName) => handleSaveFolderName(folder.id, newName)}
                          t={t}
                        />
                        {!isCollapsed && (
                          <div className={SURFACE_STYLES.CARD_GRID}>
                            {fColonies.map((srv) => (
                              <ColonyCard
                                key={srv.id}
                                colony={srv}
                                isJoined={true}
                                isPinned={prefs.pinnedColonyIds.includes(srv.id)}
                                prefs={prefs}
                                onOpen={handleSelectColony}
                                onPrefsAction={performAction}
                                onTogglePin={(id) =>
                                  performAction(id, prefs.pinnedColonyIds.includes(id) ? 'unpin_colony' : 'pin_colony')
                                }
                                onToggleListItem={toggleListItem}
                                onOpenNewList={(id) => {
                                  setNewListInitialIds(id ? [id] : []);
                                  setIsNewListOpen(true);
                                }}
                                onLeaveColony={handleLeaveColony}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {unfolderedColonies.length > 0 && (
                    <div className="space-y-3 w-full">
                      <PageSectionHeader
                        icon={Users}
                        title={folderSections.length > 0 ? t('Colony Lainnya') : t('Daftar Colony')}
                        count={unfolderedColonies.length}
                      />
                      <div className={SURFACE_STYLES.CARD_GRID}>
                        {unfolderedColonies.map((srv) => (
                          <ColonyCard
                            key={srv.id}
                            colony={srv}
                            isJoined={true}
                            isPinned={prefs.pinnedColonyIds.includes(srv.id)}
                            prefs={prefs}
                            onOpen={handleSelectColony}
                            onPrefsAction={performAction}
                            onTogglePin={(id) =>
                              performAction(id, prefs.pinnedColonyIds.includes(id) ? 'unpin_colony' : 'pin_colony')
                            }
                            onToggleListItem={toggleListItem}
                            onOpenNewList={(id) => {
                              setNewListInitialIds(id ? [id] : []);
                              setIsNewListOpen(true);
                            }}
                            onLeaveColony={handleLeaveColony}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        ) : activeTab === 'pending' ? (
          /* Pending Server Invitations Tab */
          <div className="space-y-3 w-full">
            <PageSectionHeader
              icon={Inbox}
              title={t('Undangan Colony Tertunda')}
              count={filteredPendingInvites.length}
            />

            {filteredPendingInvites.length === 0 ? (
              <EmptyState
                icon={<Inbox className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                title={t('Tidak Ada Undangan Tertunda')}
                description={t(
                  'Saat seseorang mengajak Anda untuk bergabung ke colony komunitas mereka, undangannya akan muncul di sini.'
                )}
              />
            ) : (
              <div className={SURFACE_STYLES.CARD_GRID}>
                {filteredPendingInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 transition-all flex flex-col justify-between gap-3 shadow-xs group"
                  >
                    <div className="flex items-start gap-3">
                      <div className="size-12 rounded-[14px] bg-sidebar-accent border border-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-base text-foreground group-hover:scale-105 transition-transform">
                        {inv.colonyIconUrl ? (
                          <img src={inv.colonyIconUrl} alt={(inv.colonyName || inv.serverName || t('Colony'))} className="w-full h-full object-cover" />
                        ) : (
                          (inv.colonyName || inv.serverName || t('Colony')).charAt(0).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground truncate">{(inv.colonyName || inv.serverName || t('Colony'))}</h3>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
                            {t('Undangan Masuk')}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed">
                          {inv.colonyDescription || t('Komunitas Anticeil untuk kolaborasi dan obrolan santai.')}
                        </p>
                        <div className="flex items-center gap-1.5 mt-2 text-[11px] text-muted-foreground">
                          {inv.inviterAvatar && (
                            <img src={inv.inviterAvatar} alt={inv.inviterName} className="w-4 h-4 rounded-full object-cover" />
                          )}
                          <span>
                            {t('Diundang oleh')} <strong className="text-foreground">{inv.inviterName}</strong>
                            {(inv.inviterUsername || inv.inviterName || "") ? ` (${formatUsername(inv.inviterUsername || inv.inviterName)})` : ''}
                            {inv.createdAt ? ` • ${inv.createdAt}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/50 flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1.5 font-medium">
                        <Users className="w-3 h-3" />
                        <span>
                          {inv.membersCount
                            ? t('{{count}} Anggota', { count: inv.membersCount.toLocaleString() })
                            : t('Komunitas Aktif')}
                        </span>
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        <Tooltip delayDuration={150}>
                          <TooltipTrigger asChild>
                            <button
                              onClick={() => handleAcceptInvitation(inv)}
                              className="size-9 rounded-full bg-success/10 hover:bg-success-solid text-success-text hover:text-success-foreground flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Check className="w-4 h-4 stroke-[2.5]" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                            {t('Gabung Colony')}
                          </TooltipContent>
                        </Tooltip>

                        <Tooltip delayDuration={150}>
                          <TooltipTrigger asChild>
                            <button
                              onClick={() => handleRejectInvitation(inv)}
                              className="size-9 rounded-full bg-destructive/10 hover:bg-destructive-solid text-destructive-text hover:text-destructive-foreground flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                            {t('Tolak')}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Explore Tab (Full DB Integration - No Dummy Data) */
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


// Backward-compatible alias
export const ServersView = ColoniesView;
export type ServerViewProps = ColoniesViewProps;
