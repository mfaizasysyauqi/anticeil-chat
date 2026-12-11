import { useState, useEffect, useMemo } from 'react';
import { Sparkles, Plus, Search, X, PanelLeftClose, LayoutGrid } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import type { AiSession, AtlasProject } from '../types';
import { useOptionalAtlasAgentContext } from '../context/atlas-agent-context';
import { ProjectItem, SessionItem } from './atlas-agent-sidebar-items';
import {
  AtlasSidebarProjectChatsDialog,
  AtlasSidebarProjectsDialog,
} from './atlas-agent-sidebar-dialogs';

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
  onOpenAddonsModal?: (section?: 'connectors') => void;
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
  const onRenameProject = props.onRenameProject || contextValue?.handleRenameProject || (() => {});
  const onDeleteProject = props.onDeleteProject || contextValue?.handleDeleteProject || (() => {});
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
      <div className="h-12 border-b border-sidebar-border px-2 flex items-center justify-between gap-1.5 font-semibold shadow-2xs shrink-0 bg-sidebar z-10">
        <div className="flex-1 min-w-0 h-7 px-2 flex items-center gap-1.5 rounded-[4px] bg-muted/60 focus-within:bg-muted text-foreground text-2xs transition-colors border border-border">
          <Search className="w-3 h-3 shrink-0 opacity-60 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari riwayat perintah...')}
            className="w-full bg-transparent border-0 outline-none p-0 text-foreground placeholder:text-muted-foreground text-2xs"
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
              {t('Tutup Sidebar')} <kbd className="ml-1 text-xss text-muted-foreground font-mono">Ctrl+B</kbd>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 pb-16 custom-scrollbar space-y-2">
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
                <LayoutGrid className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {t('Atlas Add-Ons')}
            </TooltipContent>
          </Tooltip>
        </div>

        {visibleSidebarProjects.length > 0 && (
          <div className="mb-2">
            <span className="px-2 text-xss font-bold text-muted-foreground uppercase tracking-wider">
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
                className="mt-1 w-full flex items-center justify-center px-2.5 py-1.5 rounded-md text-2xs font-medium text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors cursor-pointer text-center"
              >
                <span className="truncate">{t('Tampilkan semua proyek')}</span>
              </button>
            )}
          </div>
        )}

        {pinnedSessions.length > 0 && (
          <div className="mb-2">
            <span className="px-2 text-xss font-bold text-muted-foreground uppercase tracking-wider">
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

        <div>
          <span className="px-2 text-xss font-bold text-muted-foreground uppercase tracking-wider">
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
              <p className="text-2xs text-muted-foreground mb-3 max-w-[180px] leading-relaxed">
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

      <AtlasSidebarProjectsDialog
        open={isAllProjectsOpen}
        onOpenChange={setIsAllProjectsOpen}
        pinnedProjectIds={pinnedProjectIds}
        maxPinnedProjects={MAX_PINNED_PROJECTS}
        searchQuery={modalProjectSearch}
        onSearchChange={setModalProjectSearch}
        projects={modalFilteredProjects}
        activeProjectId={activeProjectId}
        onTogglePinProject={handleTogglePinProject}
        onDeleteProject={onDeleteProject}
        onOpenProject={(proj) => {
          setIsAllProjectsOpen(false);
          setProjectModalTarget(proj);
        }}
        t={t}
      />

      <AtlasSidebarProjectChatsDialog
        target={projectModalTarget}
        onClose={() => setProjectModalTarget(null)}
        sessions={sessions}
        sessionProjectMap={sessionProjectMap}
        activeSessionId={activeSessionId}
        onSelectSession={onSelectSession}
        onAssignSessionProject={handleAssignSessionProject}
        t={t}
      />
    </div>
  );
}

export const AiCommandCenterSidebar = AtlasAgentSidebar;
export type { AtlasAgentSidebarProps as AiCommandCenterSidebarProps };
