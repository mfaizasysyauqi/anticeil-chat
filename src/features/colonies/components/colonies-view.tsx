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
  Clock,
  Folder,
  ChevronDown,
  ChevronRight,
  Pencil,
} from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { ScrollArea } from '@/components/ui/scroll-area';
import { TopBarActionButton } from '@/components/ui/top-bar-action-button';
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
import { cn } from '@/lib/utils';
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
import { ColonyIcon, ColonyAvatar } from './colony-icon';
import type { RailFolder } from './mini-rail';
import { ColonyCard } from './colony-card';
import { ColoniesExploreTab } from './colonies-explore-tab';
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

  const [recentColonyIds, setRecentColonyIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(recentColonyStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(recentColonyStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setRecentColonyIds(Array.isArray(parsed) ? parsed.slice(0, 10) : []);
    } catch {
      setRecentColonyIds([]);
    }
    const handleUpdated = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setRecentColonyIds(e.detail.slice(0, 10));
      }
    };
    window.addEventListener('anticeil_recent_colonies_updated', handleUpdated);
    return () => window.removeEventListener('anticeil_recent_colonies_updated', handleUpdated);
  }, [recentColonyStorageKey]);

  const [colonyFolders, setColonyFolders] = useState<RailFolder[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem('anticeil_colony_folders');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Record<string, boolean>>({});
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [folderNameDraft, setFolderNameDraft] = useState('');

  const handleSaveFolderName = (folderId: string) => {
    const trimmed = folderNameDraft.trim();
    if (trimmed) {
      const updated = colonyFolders.map((f) =>
        f.id === folderId ? { ...f, name: trimmed } : f,
      );
      setColonyFolders(updated);
      try {
        localStorage.setItem('anticeil_colony_folders', JSON.stringify(updated));
        window.dispatchEvent(new CustomEvent('anticeil_colony_folders_changed', { detail: updated }));
      } catch {}
    }
    setEditingFolderId(null);
  };

  useEffect(() => {
    const handleFoldersChanged = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setColonyFolders(e.detail);
      } else {
        try {
          const raw = localStorage.getItem('anticeil_colony_folders');
          const parsed = raw ? JSON.parse(raw) : [];
          setColonyFolders(Array.isArray(parsed) ? parsed : []);
        } catch {}
      }
    };
    window.addEventListener('anticeil_colony_folders_changed', handleFoldersChanged);
    return () => window.removeEventListener('anticeil_colony_folders_changed', handleFoldersChanged);
  }, []);

  const handleRemoveRecentColony = useCallback(
    (e: React.MouseEvent, colonyId: string) => {
      e.stopPropagation();
      setRecentColonyIds((prev) => {
        const next = prev.filter((id) => id !== colonyId);
        try {
          localStorage.setItem(recentColonyStorageKey, JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [recentColonyStorageKey],
  );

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
  }, [fetchColonyInvitations]);

  // Fetch real public hubs from database
  useEffect(() => {
    // Sync latest membersCount and onlineCount from database
    colonyApi.getColonies().then((serverColonies) => {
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
  }, [activeTab]);

  // Exclude default home if desired or keep all
  const myColonies = colonyList.filter((s) => s.id !== 'anticeil');

  const filteredMyColonies = myColonies.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.description && s.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );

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
    const code = inviteCodeInput.trim();
    if (!code) return;
    setIsJoiningByCode(true);
    try {
      const joined = await chatApi.joinHub(code);
      toast.success(t('Berhasil bergabung dengan {{name}}! 🎉', { name: joined.name }));
      setInviteCodeInput('');
      handleSelectColony(joined.id);
    } catch {
      toast.error(t('Kode undangan tidak valid atau colony tidak ditemukan'));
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

      toast.success(`Berhasil bergabung dengan ${joinedHub.name}! 🎉`);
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
      toast.info(`Undangan colony ${(invite.colonyName || invite.serverName || "Colony")} telah ditolak.`);
    } catch {
      toast.info(`Undangan colony ${(invite.colonyName || invite.serverName || "Colony")} telah dihapus.`);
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
                <span className="size-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {colonyInvitations.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('explore')}
              className={cn(
                'px-2 sm:px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === 'explore'
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
              title={t('Jelajahi Colony')}
              aria-label={t('Jelajahi Colony')}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline">{t('Jelajahi Colony')}</span>
            </button>
          </div>

        {/* Right side: Responsive Search Bar & FAR RIGHT Action Button (+) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ResponsiveSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={
              activeTab === 'joined'
                ? 'Cari colony saya...'
                : activeTab === 'pending'
                ? 'Cari undangan...'
                : 'Cari komunitas...'
            }
            inputWidth="w-36 sm:w-44 md:w-56"
          />

          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 px-2.5 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                title={t('Gabung via Tautan atau Kode Undangan')}
              >
                <LinkIcon className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{t('Gabung Kode')}</span>
              </Button>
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

          {/* Primary Theme Action Button: Buat Colony placed at FAR RIGHT */}
          <TopBarActionButton
            onClick={handleOpenCreateColony}
            icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            label={t('Buat Colony')}
            iconOnlyTablet={true}
            title={t('Buat Colony')}
            aria-label={t('Buat Colony')}
          />
        </div>
      </div>

      {/* ── Main Content Area ─────────────────────────────────────── */}
      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {activeTab === 'joined' ? (
          <div className="space-y-6 w-full">
            {!searchQuery.trim() && (() => {
              const recentColonies = recentColonyIds
                .map((id) => myColonies.find((c) => c.id === id))
                .filter((c): c is Colony => Boolean(c));
              if (recentColonies.length === 0) return null;
              return (
                <div className="space-y-3">
                  <PageSectionHeader
                    icon={Clock}
                    title={t('Colony yang Dibuka Sebelumnya')}
                    count={recentColonies.length}
                    description={t('Diurutkan dari yang paling baru dibuka')}
                  />
                  <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1 touch-pan-x">
                    {recentColonies.map((srv) => (
                      <Tooltip key={srv.id} delayDuration={150}>
                        <TooltipTrigger asChild>
                          <div
                            onClick={() => handleSelectColony(srv.id)}
                            className="group relative flex flex-col items-center cursor-pointer shrink-0"
                          >
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-card border border-border/80 flex items-center justify-center transition-all duration-200 group-hover:scale-105 active:scale-95 group-hover:border-primary/50 group-hover:shadow-lg shadow-xs relative overflow-hidden">
                              <ColonyAvatar hub={srv} size="md" className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl" />
                              <button
                                type="button"
                                onClick={(e) => handleRemoveRecentColony(e, srv.id)}
                                className="group/btn absolute top-1 right-1 size-4.5 rounded-full bg-background/90 hover:bg-red-600 border border-border/80 hover:border-red-600 items-center justify-center opacity-0 group-hover:opacity-100 transition-all z-20 flex shadow-sm cursor-pointer"
                                title={t('Hapus dari riwayat')}
                                aria-label={t('Hapus dari riwayat')}
                              >
                                <X className="w-2.5 h-2.5 stroke-[2.8] text-foreground/80 group-hover/btn:text-white group-hover/btn:stroke-white transition-colors" />
                              </button>
                            </div>
                            <span className="text-[11px] font-semibold text-foreground/90 group-hover:text-primary transition-colors truncate max-w-[70px] sm:max-w-[76px] text-center mt-1.5 drop-shadow-2xs">
                              {srv.name}
                            </span>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="bottom" className="text-xs font-semibold p-2">
                          <p className="font-bold text-foreground">{srv.name}</p>
                          <p className="text-[10px] text-muted-foreground font-normal">
                            {srv.membersCount || 1} {t('anggota')}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    ))}
                  </div>
                </div>
              );
            })()}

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
                      media={
                        <img
                          src="/atlas-colony-empty.png"
                          alt={t('Belum Bergabung dengan Colony')}
                          className="h-36 sm:h-44 md:h-48 w-auto object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)] select-none pointer-events-none mb-1 animate-in fade-in zoom-in-95 duration-300"
                          loading="lazy"
                        />
                      }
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
                        <div className="flex items-center gap-2 group/sec">
                          {editingFolderId === folder.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                handleSaveFolderName(folder.id);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <Folder className="w-4 h-4 text-[#5865F2] fill-[#5865F2]/25 shrink-0" />
                              <Input
                                value={folderNameDraft}
                                onChange={(e) => setFolderNameDraft(e.target.value)}
                                placeholder={t('Nama folder...')}
                                autoFocus
                                className="h-6 w-44 text-xs px-2 py-0.5"
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setEditingFolderId(null);
                                  }
                                }}
                              />
                              <button
                                type="submit"
                                title={t('Simpan')}
                                className="p-1 rounded hover:bg-muted text-primary transition-colors cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingFolderId(null)}
                                title={t('Batal')}
                                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </form>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setCollapsedSectionIds((prev) => ({
                                    ...prev,
                                    [folder.id]: !prev[folder.id],
                                  }))
                                }
                                className="flex items-center gap-2 text-left group cursor-pointer"
                              >
                                <Folder className="w-4 h-4 text-[#5865F2] fill-[#5865F2]/25 shrink-0" />
                                <span className="text-xs font-bold uppercase tracking-wider text-foreground group-hover:text-primary transition-colors">
                                  {folder.name || t('Folder')}
                                </span>
                                <span className="text-[11px] font-semibold text-muted-foreground">
                                  ({fColonies.length})
                                </span>
                                {isCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFolderNameDraft(folder.name || '');
                                  setEditingFolderId(folder.id);
                                }}
                                title={t('Ubah Nama Folder')}
                                aria-label={t('Ubah Nama Folder')}
                                className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground opacity-0 group-hover/sec:opacity-100 transition-opacity cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                        {!isCollapsed && (
                          <div className={SURFACE_STYLES.CARD_GRID}>
                            {fColonies.map((srv) => (
                              <ColonyCard
                                key={srv.id}
                                colony={srv}
                                isJoined={true}
                                onOpen={handleSelectColony}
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
                            onOpen={handleSelectColony}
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
                          <img src={inv.colonyIconUrl} alt={(inv.colonyName || inv.serverName || "Colony")} className="w-full h-full object-cover" />
                        ) : (
                          (inv.colonyName || inv.serverName || "Colony").charAt(0).toUpperCase()
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground truncate">{(inv.colonyName || inv.serverName || "Colony")}</h3>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
                            Undangan Masuk
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed">
                          {inv.colonyDescription || 'Komunitas Anticeil untuk kolaborasi dan obrolan santai.'}
                        </p>
                        <div className="flex items-center gap-1.5 mt-2 text-[11px] text-muted-foreground">
                          {inv.inviterAvatar && (
                            <img src={inv.inviterAvatar} alt={inv.inviterName} className="w-4 h-4 rounded-full object-cover" />
                          )}
                          <span>
                            Diundang oleh <strong className="text-foreground">{inv.inviterName}</strong>
                            {(inv.inviterUsername || inv.inviterName || "") ? ` (@${(inv.inviterUsername || inv.inviterName || "")})` : ''}
                            {inv.createdAt ? ` • ${inv.createdAt}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-border/50 flex items-center justify-between">
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1.5 font-medium">
                        <Users className="w-3 h-3" />
                        <span>{inv.membersCount ? `${inv.membersCount.toLocaleString()} Anggota` : 'Komunitas Aktif'}</span>
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        <Tooltip delayDuration={150}>
                          <TooltipTrigger asChild>
                            <button
                              onClick={() => handleAcceptInvitation(inv)}
                              className="size-9 rounded-full bg-emerald-500/10 hover:bg-emerald-600 text-emerald-500 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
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
                              className="size-9 rounded-full bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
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
    </div>
  );
}


// Backward-compatible alias
export const ServersView = ColoniesView;
export type ServerViewProps = ColoniesViewProps;
