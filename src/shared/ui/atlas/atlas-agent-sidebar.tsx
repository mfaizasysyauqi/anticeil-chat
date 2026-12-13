import { useState } from 'react';
import { Sparkles, Plus, Search, X, PanelLeftClose, LayoutGrid, Plug, NotebookPen, Zap } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { useTranslation } from '@/core/i18n/index';
import type { AiSession, AtlasProject } from '@/shared/contracts/atlas-agent/index';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import { useOptionalAtlasAgentContext } from '@/shared/ui/atlas/atlas-agent-context';
import { ProjectItem } from '@/shared/ui/atlas/atlas-agent-sidebar-items';
import {
  AtlasSidebarProjectChatsDialog,
  AtlasSidebarProjectsDialog,
} from '@/shared/ui/atlas/atlas-agent-sidebar-dialogs';
import { MAX_PINNED_PROJECTS } from '@/shared/ui/atlas/atlas-agent-sidebar-constants';
import { useAtlasSidebarProjects } from '@/shared/hooks/atlas/use-atlas-sidebar-projects';
import { useAtlasSidebarSessions } from '@/shared/hooks/atlas/use-atlas-sidebar-sessions';
import { AtlasAgentSidebarSessionSection } from '@/shared/ui/atlas/atlas-agent-sidebar-session-section';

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
  onOpenAddonsModal?: (section: AtlasAddonsSection) => void;
  onOpenChat?: () => void;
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
    const openChat = () => props.onOpenChat?.();
    if (!currentUser && requireAuth) {
      requireAuth(
        () => {
          onCreateNewSession?.();
          openChat();
        },
        t('Obrolan Baru Atlas'),
        t('Masuk ke Anticeil untuk membuat obrolan baru dengan Atlas Agent.'),
      );
      return;
    }
    onCreateNewSession?.();
    openChat();
  };

  const handleSelectSession = (id: string) => {
    onSelectSession(id);
    props.onOpenChat?.();
  };

  const { t } = useTranslation();
  const onToggleCollapseSidebar = props.onToggleCollapseSidebar;

  const [searchQuery, setSearchQuery] = useState('');
  const [projectModalTarget, setProjectModalTarget] = useState<AtlasProject | null>(null);

  const {
    pinnedProjectIds,
    isAllProjectsOpen,
    setIsAllProjectsOpen,
    modalProjectSearch,
    setModalProjectSearch,
    orderedProjects,
    filteredProjects,
    visibleSidebarProjects,
    modalFilteredProjects,
    handleTogglePinProject,
  } = useAtlasSidebarProjects({ projects, searchQuery, t });

  const {
    sessionProjectMap,
    handleAssignSessionProject,
    pinnedSessions,
    regularSessions,
  } = useAtlasSidebarSessions({ sessions, searchQuery, projects, t });

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-sidebar select-none overflow-hidden">
      <div className="h-12 border-b border-sidebar-border px-2 flex items-center justify-between gap-1.5 font-semibold shadow-2xs shrink-0 bg-sidebar z-10">
        <div className="flex-1 min-w-0 h-7 px-2 flex items-center gap-1.5 rounded-chip bg-muted/60 focus-within:bg-muted text-foreground text-2xs transition-colors border border-border">
          <Search className="size-3 shrink-0 opacity-60 text-muted-foreground" />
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
              <X className="size-3" />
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
                className="hidden md:flex size-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0"
                title={t('Tutup Sidebar (Ctrl+B)')}
              >
                <PanelLeftClose className="size-4" />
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
            <div className="size-5 rounded-md bg-primary/20 text-primary flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Plus className="size-3.5 stroke-[2.5]" />
            </div>
            <span className="flex-1 text-left truncate">{t('Obrolan Baru')}</span>
            <Sparkles className="size-3.5 text-primary/70 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                type="button"
                aria-label={t('Atlas Add-Ons')}
                className="size-7 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0"
              >
                <LayoutGrid className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" side="right" sideOffset={8} className="w-60 p-1.5">
              <DropdownMenuLabel className="px-2 py-1 text-2xs font-semibold text-muted-foreground label-caps">
                {t('Atlas Add-Ons')}
              </DropdownMenuLabel>
              <DropdownMenuItem
                onClick={() => props.onOpenAddonsModal?.('connectors')}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                <Plug className="size-4 text-muted-foreground shrink-0" />
                <span>{t('Connect Apps')}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => props.onOpenAddonsModal?.('notetaker')}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                <NotebookPen className="size-4 text-muted-foreground shrink-0" />
                <span>{t('Atlas Notetaker')}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="my-1" />
              <DropdownMenuItem
                onClick={() => props.onOpenAddonsModal?.('ai-credits')}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
              >
                <Zap className="size-4 text-muted-foreground shrink-0" />
                <span>{t('Kredit AI & Saldo Dew')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {visibleSidebarProjects.length > 0 && (
          <div className="mb-2">
            <span className="px-2 text-xss font-bold text-muted-foreground label-caps">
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

        <AtlasAgentSidebarSessionSection
          pinnedSessions={pinnedSessions}
          regularSessions={regularSessions}
          activeSessionId={activeSessionId}
          orderedProjects={orderedProjects}
          sessionProjectMap={sessionProjectMap}
          onSelectSession={handleSelectSession}
          onRenameSession={onRenameSession}
          onDeleteSession={onDeleteSession}
          onTogglePinSession={onTogglePinSession}
          onAssignSessionProject={handleAssignSessionProject}
          onCreateNew={handleCreateNewClick}
          t={t}
        />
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
