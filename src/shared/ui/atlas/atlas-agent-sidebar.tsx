import { useState } from 'react';
import { LayoutGrid, PanelLeftClose, Plus, Search, X } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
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
        <div className="relative flex-1 min-w-0 flex items-center">
          <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Cari riwayat perintah...')}
            className="h-7 w-full pl-7 pr-7 text-xs bg-muted/40 border-border hover:bg-muted/60 focus:bg-background transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              title={t('Hapus pencarian')}
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        {onToggleCollapseSidebar && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <TopBarIconButton
                onClick={onToggleCollapseSidebar}
                className="hidden md:flex"
                title={t('Tutup Sidebar (Ctrl+B)')}
              >
                <PanelLeftClose className="size-3.5" />
              </TopBarIconButton>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {t('Tutup Sidebar')} <kbd className="ml-1 text-xss text-muted-foreground font-mono">Ctrl+B</kbd>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 pb-16 custom-scrollbar space-y-2">
        <div className="mb-2 flex items-center gap-1.5">
          <TopBarActionButton
            type="button"
            icon={<Plus className="size-3.5 text-primary shrink-0" />}
            label={t('Obrolan Baru')}
            onClick={handleCreateNewClick}
            className="flex-1 min-w-0 justify-start bg-muted/40"
          />

          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <TopBarIconButton
                aria-label={t('Atlas Add-Ons')}
                onClick={() => {
                  const ev = new CustomEvent('anticeil_open_atlas_addons_dialog', {
                    detail: { section: 'connectors' as AtlasAddonsSection },
                    cancelable: true,
                  });
                  const handled = !window.dispatchEvent(ev);
                  if (!handled) {
                    props.onOpenAddonsModal?.('connectors');
                  }
                }}
              >
                <LayoutGrid className="size-3.5" />
              </TopBarIconButton>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {t('Atlas Add-Ons')}
            </TooltipContent>
          </Tooltip>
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
