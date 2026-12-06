import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Plus,
  MessageSquare,
  Search,
  Trash2,
  Pin,
  Bot,
  Pencil,
  Check,
  X,
  PanelLeftClose,
  Folder,
  FolderOpen,
  MoreVertical,
  FolderInput,
  Grid2x2Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MediumDialog } from '@/components/ui/medium-dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu';
import { EmptyIconBadge } from '@/components/ui/empty';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import type { AiSession, AtlasProject } from '../types';
import { useOptionalAtlasAgentContext } from '../context/atlas-agent-context';

const PINNED_PROJECTS_STORAGE_KEY = 'anticeil_atlas_pinned_projects';
const SESSION_PROJECTS_STORAGE_KEY = 'anticeil_atlas_session_projects';
const MAX_PINNED_PROJECTS = 3;
const MAX_SIDEBAR_PROJECTS = 5;

function getProjectTimestamp(project: AtlasProject, fallbackIndex: number): number {
  const anyProj = project as any;
  if (anyProj.updatedAt) {
    const t = new Date(anyProj.updatedAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  if (anyProj.createdAt) {
    const t = new Date(anyProj.createdAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  const match = /^proj_(\d+)/.exec(project.id);
  if (match) {
    const parsed = Number(match[1]);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return -fallbackIndex;
}

export interface AtlasAgentSidebarProps {
  sessions?: AiSession[];
  activeSessionId?: string | null;
  onSelectSession?: (id: string) => void;
  onCreateNewSession?: () => void;
  onRenameSession?: (id: string, newTitle: string) => void;
  onDeleteSession?: (id: string) => void;
  onTogglePinSession?: (id: string) => void;
  onSelectPromptPreset?: (prompt: string) => void;
  onOpenGroqSettings?: () => void;
  onOpenAddonsModal?: (section?: 'connectors' | 'skills') => void;
  onToggleCollapseSidebar?: () => void;
  projects?: AtlasProject[];
  activeProjectId?: string | null;
  onSelectProject?: (id: string | null) => void;
  onRenameProject?: (id: string, newName: string) => void;
  onDeleteProject?: (id: string) => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function AtlasAgentSidebar(props: AtlasAgentSidebarProps) {
  const contextValue = useOptionalAtlasAgentContext();

  const sessions = props.sessions || contextValue?.sessions || [];
  const activeSessionId = props.activeSessionId ?? contextValue?.activeSessionId ?? null;
  const onSelectSession = props.onSelectSession || contextValue?.setActiveSessionId || (() => {});
  const onCreateNewSession = props.onCreateNewSession || contextValue?.handleCreateNewSession || (() => {});
  const onRenameSession = props.onRenameSession || contextValue?.handleRenameSession || (() => {});
  const onDeleteSession = props.onDeleteSession || contextValue?.handleDeleteSession || (() => {});
  const onTogglePinSession = props.onTogglePinSession || contextValue?.handleTogglePinSession || (() => {});
  const projects = props.projects || contextValue?.projects || [];
  const activeProjectId = props.activeProjectId ?? contextValue?.activeProjectId ?? null;
  const onSelectProject = props.onSelectProject || contextValue?.setActiveProjectId || (() => {});
  const onRenameProject = props.onRenameProject || contextValue?.handleRenameProject || (() => {});
  const onDeleteProject = props.onDeleteProject || contextValue?.handleDeleteProject || (() => {});
  const onOpenGroqSettings = props.onOpenGroqSettings || (() => contextValue?.setIsGroqSettingsOpen(true));
  const onSelectPromptPreset = props.onSelectPromptPreset;
  const currentUser = props.currentUser;
  const requireAuth = props.requireAuth;

  const handleCreateNewClick = () => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => onCreateNewSession?.(),
        t('Obrolan Baru Atlas'),
        t('Masuk ke Anticeil untuk membuat obrolan baru dengan Atlas Agent.'),
      );
      return;
    }
    onCreateNewSession?.();
  };

  const { t } = useTranslation();
  const onToggleCollapseSidebar = props.onToggleCollapseSidebar;

  const [searchQuery, setSearchQuery] = useState('');
  const [isAllProjectsOpen, setIsAllProjectsOpen] = useState(false);
  const [modalProjectSearch, setModalProjectSearch] = useState('');
  const [projectModalTarget, setProjectModalTarget] = useState<AtlasProject | null>(null);
  const [pinnedProjectIds, setPinnedProjectIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PINNED_PROJECTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_PINNED_PROJECTS) : [];
    } catch {
      return [];
    }
  });
  const [sessionProjectMap, setSessionProjectMap] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(SESSION_PROJECTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  });

  const handleAssignSessionProject = (sessionId: string, projectId: string | null) => {
    setSessionProjectMap((prev) => {
      const next = { ...prev };
      if (projectId) {
        next[sessionId] = projectId;
      } else {
        delete next[sessionId];
      }
      try {
        localStorage.setItem(SESSION_PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    if (projectId) {
      const proj = projects.find((p) => p.id === projectId);
      toast.success(t('Percakapan dimasukkan ke proyek "{{name}}"', { name: proj?.name || 'Proyek' }));
    } else {
      toast.info(t('Percakapan dikeluarkan dari proyek'));
    }
  };

  useEffect(() => {
    const validIds = new Set(projects.map((p) => p.id));
    setPinnedProjectIds((prev) => {
      const filtered = prev.filter((id) => validIds.has(id)).slice(0, MAX_PINNED_PROJECTS);
      if (filtered.length !== prev.length) {
        try {
          localStorage.setItem(PINNED_PROJECTS_STORAGE_KEY, JSON.stringify(filtered));
        } catch {}
        return filtered;
      }
      return prev;
    });
  }, [projects]);

  const handleTogglePinProject = (projectId: string) => {
    setPinnedProjectIds((prev) => {
      const isAlreadyPinned = prev.includes(projectId);
      if (!isAlreadyPinned && prev.length >= MAX_PINNED_PROJECTS) {
        toast.error(t('Maksimal 3 proyek yang dapat disematkan'));
        return prev;
      }
      const next = isAlreadyPinned
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId];
      try {
        localStorage.setItem(PINNED_PROJECTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const filteredSessions = sessions.filter((s) => {
    const title = typeof s?.title === 'string' ? s.title : '';
    const query = searchQuery.toLowerCase();
    return (
      title.toLowerCase().includes(query) ||
      (Array.isArray(s?.messages) &&
        s.messages.some((m) => typeof m?.content === 'string' && m.content.toLowerCase().includes(query)))
    );
  });

  const pinnedSessions = filteredSessions.filter((s) => s.isPinned);
  const regularSessions = filteredSessions.filter((s) => !s.isPinned);

  const orderedProjects = useMemo(() => {
    const withTs = projects.map((proj, idx) => ({
      proj,
      ts: getProjectTimestamp(proj, idx),
    }));
    const pinnedSet = new Set(pinnedProjectIds);
    const pinned = pinnedProjectIds
      .map((id) => projects.find((p) => p.id === id))
      .filter((p): p is AtlasProject => Boolean(p));
    const unpinned = withTs
      .filter(({ proj }) => !pinnedSet.has(proj.id))
      .sort((a, b) => b.ts - a.ts)
      .map(({ proj }) => proj);
    return [...pinned, ...unpinned];
  }, [projects, pinnedProjectIds]);

  const filteredProjects = useMemo(() => {
    const query = searchQuery.toLowerCase();
    if (!query) return orderedProjects;
    return orderedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        (p.description && p.description.toLowerCase().includes(query)),
    );
  }, [orderedProjects, searchQuery]);

  const visibleSidebarProjects = useMemo(
    () => filteredProjects.slice(0, MAX_SIDEBAR_PROJECTS),
    [filteredProjects],
  );

  const modalFilteredProjects = useMemo(() => {
    const q = modalProjectSearch.trim().toLowerCase();
    if (!q) return orderedProjects;
    return orderedProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)),
    );
  }, [orderedProjects, modalProjectSearch]);

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-sidebar select-none overflow-hidden">
      {/* Header: Search form and Collapse button (Matches Hub Fitur exactly) */}
      <div className="h-12 border-b border-sidebar-border px-2 flex items-center justify-between gap-1.5 font-semibold shadow-2xs shrink-0 bg-sidebar z-10">
        <div className="flex-1 min-w-0 h-7 px-2 flex items-center gap-1.5 rounded-[4px] bg-muted/60 focus-within:bg-muted text-foreground text-[11px] transition-colors border border-border">
          <Search className="w-3 h-3 shrink-0 opacity-60 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari riwayat perintah...')}
            className="w-full bg-transparent border-0 outline-none p-0 text-foreground placeholder:text-muted-foreground text-[11px]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              title={t('Hapus pencarian')}
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {onToggleCollapseSidebar && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onToggleCollapseSidebar}
                className="hidden md:flex h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0"
                title={t('Tutup Sidebar (Ctrl+B)')}
              >
                <PanelLeftClose className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {t('Tutup Sidebar')} <kbd className="ml-1 text-[10px] text-muted-foreground font-mono">Ctrl+B</kbd>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Sessions Scrollable List */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 pb-16 custom-scrollbar space-y-2">
        {/* Tombol Buat Percakapan Baru + Atlas Add-Ons di Body */}
        <div className="mb-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCreateNewClick}
            className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-md bg-accent text-accent-foreground hover:bg-accent/80 text-xs font-semibold transition-all cursor-pointer group shadow-2xs"
          >
            <div className="w-5 h-5 rounded-md bg-primary/20 text-primary flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <span className="flex-1 text-left truncate">{t('Obrolan Baru')}</span>
            <Sparkles className="w-3.5 h-3.5 text-primary/70 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                type="button"
                aria-label={t('Atlas Add-Ons')}
                onClick={() =>
                  props.onOpenAddonsModal
                    ? props.onOpenAddonsModal('connectors')
                    : contextValue?.setManageModalSection('connectors')
                }
                className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0"
              >
                <Grid2x2Plus className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {t('Atlas Add-Ons')}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Proyek Section (Max 5: up to 3 pinned + newest remaining) */}
        {visibleSidebarProjects.length > 0 && (
          <div className="mb-2">
            <span className="px-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {t('Proyek')} ({filteredProjects.length})
            </span>
            <div className="space-y-0.5 mt-1">
              {visibleSidebarProjects.map((proj) => (
                <ProjectItem
                  key={proj.id}
                  project={proj}
                  isPinned={pinnedProjectIds.includes(proj.id)}
                  onOpen={() => setProjectModalTarget(proj)}
                  onTogglePin={() => handleTogglePinProject(proj.id)}
                  onRename={(newName) => onRenameProject(proj.id, newName)}
                  onDelete={() => onDeleteProject(proj.id)}
                />
              ))}
            </div>
            {projects.length > 5 && (
              <button
                type="button"
                onClick={() => {
                  setModalProjectSearch('');
                  setIsAllProjectsOpen(true);
                }}
                className="mt-1 w-full flex items-center justify-center px-2.5 py-1.5 rounded-md text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors cursor-pointer text-center"
              >
                <span className="truncate">{t('Tampilkan semua proyek')}</span>
              </button>
            )}
          </div>
        )}

        {/* Pinned Section */}
        {pinnedSessions.length > 0 && (
          <div className="mb-2">
            <span className="px-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
              {t('Disematkan')}
            </span>
            <div className="space-y-0.5 mt-1">
              {pinnedSessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  isActive={session.id === activeSessionId}
                  projects={orderedProjects}
                  assignedProjectId={session.projectId || sessionProjectMap[session.id] || null}
                  onSelect={() => onSelectSession(session.id)}
                  onRename={(newTitle) => onRenameSession(session.id, newTitle)}
                  onDelete={() => onDeleteSession(session.id)}
                  onTogglePin={() => onTogglePinSession(session.id)}
                  onAssignProject={(projId) => handleAssignSessionProject(session.id, projId)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Regular Sessions Section */}
        <div>
          <span className="px-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
            {t('Riwayat Percakapan ({{count}})', { count: regularSessions.length })}
          </span>

          {regularSessions.length === 0 && pinnedSessions.length === 0 ? (
            <div className="py-6 px-3 flex flex-col items-center text-center animate-in fade-in duration-200">
              <div className="relative w-28 h-36 flex items-center justify-center mb-2 group">
                <img
                  src="/atlas-standing.png"
                  alt={t('Atlas Mascot')}
                  className="size-full object-contain filter drop-shadow-[0_8px_16px_rgba(37,99,235,0.25)] transition-transform duration-300 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/atlas-mascot.png';
                  }}
                />
              </div>
              <p className="text-xs font-semibold text-foreground mb-1">
                {t('Belum Ada Riwayat')}
              </p>
              <p className="text-[11px] text-muted-foreground mb-3 max-w-[180px] leading-relaxed">
                {t('Belum ada riwayat perintah AI.')}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCreateNewClick}
                className="text-xs h-7 gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> {t('Buat Obrolan')}
              </Button>
            </div>
          ) : (
            <div className="space-y-0.5 mt-1">
              {regularSessions.map((session) => (
                <SessionItem
                  key={session.id}
                  session={session}
                  isActive={session.id === activeSessionId}
                  projects={orderedProjects}
                  assignedProjectId={session.projectId || sessionProjectMap[session.id] || null}
                  onSelect={() => onSelectSession(session.id)}
                  onRename={(newTitle) => onRenameSession(session.id, newTitle)}
                  onDelete={() => onDeleteSession(session.id)}
                  onTogglePin={() => onTogglePinSession(session.id)}
                  onAssignProject={(projId) => handleAssignSessionProject(session.id, projId)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* All Projects Dialog (MediumDialog template) */}
      <MediumDialog
        open={isAllProjectsOpen}
        onOpenChange={setIsAllProjectsOpen}
        icon={<FolderOpen className="w-4 h-4 text-primary" />}
        title={t('Semua Proyek')}
        description={t('Pilih proyek atau sematkan hingga 3 proyek untuk tampil di sidebar.')}
        bodyClassName="p-0 space-y-0"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {pinnedProjectIds.length}/{MAX_PINNED_PROJECTS} {t('proyek disematkan')}
            </span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsAllProjectsOpen(false)}
              className="h-8 text-xs cursor-pointer"
            >
              {t('Tutup')}
            </Button>
          </div>
        }
      >
        <div className="px-4 py-2.5 border-b border-border/50 bg-background">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={modalProjectSearch}
              onChange={(e) => setModalProjectSearch(e.target.value)}
              placeholder={t('Cari proyek...')}
              className="h-8.5 pl-8 text-xs bg-muted/40 border-sidebar-border"
              autoFocus
            />
          </div>
        </div>

        <div className="max-h-[300px] min-h-[140px] overflow-y-auto custom-scrollbar divide-y divide-border/20 px-2 py-1.5">
          {modalFilteredProjects.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              {t('Tidak ada proyek yang cocok')}
            </div>
          ) : (
            modalFilteredProjects.map((proj) => {
              const isActiveProj = proj.id === activeProjectId;
              const isPinnedProj = pinnedProjectIds.includes(proj.id);
              return (
                <div
                  key={proj.id}
                  onClick={() => {
                    setIsAllProjectsOpen(false);
                    setProjectModalTarget(proj);
                  }}
                  className={cn(
                    'flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs transition-colors cursor-pointer group',
                    isActiveProj
                      ? 'bg-primary/15 text-foreground font-semibold'
                      : 'hover:bg-muted/60 text-foreground/90',
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Folder
                      className={cn(
                        'w-4 h-4 shrink-0',
                        isActiveProj ? 'text-primary' : 'text-muted-foreground',
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{proj.name}</div>
                      {proj.description && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          {proj.description}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePinProject(proj.id);
                      }}
                      className={cn(
                        'p-1.5 rounded-md hover:bg-background/80 transition-colors cursor-pointer',
                        isPinnedProj
                          ? 'text-primary bg-primary/10'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                      title={
                        isPinnedProj
                          ? t('Lepas sematan proyek')
                          : t('Sematkan proyek (maks. 3)')
                      }
                    >
                      <Pin className={cn('w-3.5 h-3.5', isPinnedProj && 'rotate-45')} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProject(proj.id);
                      }}
                      className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                      title={t('Hapus proyek')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </MediumDialog>

      {/* Project Chats Dialog (MediumDialog template) */}
      <MediumDialog
        open={Boolean(projectModalTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setProjectModalTarget(null);
        }}
        icon={<FolderOpen className="w-4 h-4 text-primary" />}
        title={projectModalTarget?.name || t('Proyek')}
        description={
          projectModalTarget?.description ||
          t('Daftar percakapan yang dimasukkan ke dalam proyek ini.')
        }
        bodyClassName="p-0 space-y-0"
        footer={
          <div className="w-full flex items-center justify-end">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setProjectModalTarget(null)}
              className="h-8 text-xs cursor-pointer"
            >
              {t('Tutup')}
            </Button>
          </div>
        }
      >
        {(() => {
          const projectSessions = projectModalTarget
            ? sessions.filter(
                (s) => (s.projectId || sessionProjectMap[s.id] || null) === projectModalTarget.id,
              )
            : [];
          return (
            <div className="max-h-[320px] min-h-[160px] overflow-y-auto custom-scrollbar divide-y divide-border/20 px-2 py-2">
              {projectSessions.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-1.5">
                  <MessageSquare className="w-6 h-6 text-muted-foreground/50 mx-auto" />
                  <p className="text-xs font-medium text-foreground">
                    {t('Belum ada percakapan di proyek ini')}
                  </p>
                  <p className="text-[11px] text-muted-foreground max-w-[280px] mx-auto">
                    {t('Klik titik tiga pada Riwayat Percakapan lalu pilih "Masukan ke dalam proyek".')}
                  </p>
                </div>
              ) : (
                projectSessions.map((session) => {
                  const isCurrent = session.id === activeSessionId;
                  return (
                    <div
                      key={session.id}
                      onClick={() => {
                        onSelectSession(session.id);
                        setProjectModalTarget(null);
                      }}
                      className={cn(
                        'flex items-center justify-between gap-2 px-3 py-2 rounded-md text-xs transition-colors cursor-pointer group',
                        isCurrent
                          ? 'bg-primary/15 text-foreground font-semibold'
                          : 'hover:bg-muted/60 text-foreground/90',
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <MessageSquare
                          className={cn(
                            'w-3.5 h-3.5 shrink-0',
                            isCurrent ? 'text-primary' : 'text-muted-foreground',
                          )}
                        />
                        <span className="truncate">{session.title || t('Percakapan Baru')}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAssignSessionProject(session.id, null);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-opacity cursor-pointer shrink-0"
                        title={t('Keluarkan dari proyek')}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          );
        })()}
      </MediumDialog>
    </div>
  );
}

function SessionItem({
  session,
  isActive,
  projects,
  assignedProjectId,
  onSelect,
  onRename,
  onDelete,
  onTogglePin,
  onAssignProject,
}: {
  session: AiSession;
  isActive: boolean;
  projects: AtlasProject[];
  assignedProjectId?: string | null;
  onSelect: () => void;
  onRename: (newTitle: string) => void;
  onDelete: () => void;
  onTogglePin: () => void;
  onAssignProject: (projectId: string | null) => void;
}) {
  const { t } = useTranslation();
  const displayTitle = typeof session?.title === 'string' && session.title.trim() ? session.title.trim() : t('Percakapan Baru');
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(displayTitle);

  useEffect(() => {
    setEditTitle(displayTitle);
  }, [displayTitle]);

  const handleSave = () => {
    if (editTitle.trim()) {
      onRename(editTitle.trim());
    }
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-sidebar-accent">
        <input
          autoFocus
          value={editTitle}
          onChange={(e) => setEditTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            } else if (e.key === 'Escape') {
              setIsEditing(false);
              setEditTitle(displayTitle);
            }
          }}
          className="flex-1 bg-transparent text-xs text-foreground outline-hidden border-b border-primary"
        />
        <button
          type="button"
          onClick={handleSave}
          className="p-1 text-success-text hover:text-success-text cursor-pointer"
          title={t('Simpan')}
        >
          <Check className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => {
            setIsEditing(false);
            setEditTitle(displayTitle);
          }}
          className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          title={t('Batal')}
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div
      onClick={onSelect}
      className={cn(
        'group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition-all',
        isActive
          ? 'bg-sidebar-accent text-foreground font-semibold shadow-xs'
          : 'text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50',
      )}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
        <span className="truncate leading-tight">{displayTitle}</span>
      </div>

      <div
        className="flex items-center shrink-0 ml-1"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
              title={t('Opsi percakapan')}
              aria-label={t('Opsi percakapan')}
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52 z-[200]">
            <DropdownMenuItem
              onClick={() => onTogglePin()}
              className="text-xs gap-2 cursor-pointer"
            >
              <Pin className={cn('w-3.5 h-3.5', session.isPinned && 'text-primary rotate-45')} />
              <span>{session.isPinned ? t('Lepas Sematan') : t('Pin')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setEditTitle(displayTitle);
                setIsEditing(true);
              }}
              className="text-xs gap-2 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t('Edit')}</span>
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className="text-xs gap-2 cursor-pointer">
                <FolderInput className="w-3.5 h-3.5" />
                <span>{t('Masukan ke dalam proyek')}</span>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-48 z-[210]">
                {projects.length === 0 ? (
                  <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                    {t('Belum ada proyek')}
                  </DropdownMenuItem>
                ) : (
                  projects.map((proj) => {
                    const isAssigned = assignedProjectId === proj.id;
                    return (
                      <DropdownMenuItem
                        key={proj.id}
                        onClick={() => onAssignProject(isAssigned ? null : proj.id)}
                        className="text-xs gap-2 cursor-pointer"
                      >
                        <Folder className={cn('w-3.5 h-3.5 shrink-0', isAssigned && 'text-primary')} />
                        <span className="truncate flex-1">{proj.name}</span>
                        {isAssigned && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                      </DropdownMenuItem>
                    );
                  })
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete()}
              className="text-xs gap-2 text-destructive focus:text-destructive cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Delete')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

// Backward compatibility alias
export const AiCommandCenterSidebar = AtlasAgentSidebar;
export type { AtlasAgentSidebarProps as AiCommandCenterSidebarProps };

function ProjectItem({
  project,
  isPinned,
  onOpen,
  onTogglePin,
  onRename,
  onDelete,
}: {
  project: AtlasProject;
  isPinned: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onRename: (newName: string) => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(project.name);

  useEffect(() => {
    setEditName(project.name);
  }, [project.name]);

  const handleSave = () => {
    if (editName.trim()) {
      onRename(editName.trim());
    }
    setIsEditing(false);
  };

  if (isEditing) {
    return (
      <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-sidebar-accent">
        <input
          autoFocus
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            } else if (e.key === 'Escape') {
              setIsEditing(false);
              setEditName(project.name);
            }
          }}
          className="flex-1 bg-transparent text-xs text-foreground outline-hidden border-b border-primary"
        />
        <button
          type="button"
          onClick={handleSave}
          className="p-1 text-success-text hover:text-success-text cursor-pointer"
          title={t('Simpan')}
        >
          <Check className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={() => {
            setIsEditing(false);
            setEditName(project.name);
          }}
          className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
          title={t('Batal')}
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    );
  }

  return (
    <div
      onClick={onOpen}
      title={project.description || project.name}
      className="group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-all cursor-pointer"
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Folder className="w-3.5 h-3.5 shrink-0 text-muted-foreground/70" />
        <span className="truncate text-left">{project.name}</span>
        {isPinned && (
          <Pin className="w-3 h-3 text-primary shrink-0 rotate-45" />
        )}
      </div>
      <div
        className="flex items-center shrink-0 ml-1"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground opacity-70 group-hover:opacity-100 transition-opacity cursor-pointer"
              title={t('Opsi proyek')}
              aria-label={t('Opsi proyek')}
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 z-[200]">
            <DropdownMenuItem
              onClick={() => onTogglePin()}
              className="text-xs gap-2 cursor-pointer"
            >
              <Pin className={cn('w-3.5 h-3.5', isPinned && 'text-primary rotate-45')} />
              <span>{isPinned ? t('Lepas Sematan') : t('Pin')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setEditName(project.name);
                setIsEditing(true);
              }}
              className="text-xs gap-2 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t('Edit')}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onDelete()}
              className="text-xs gap-2 text-destructive focus:text-destructive cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Delete')}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

