import { Folder, FolderOpen, MessageSquare, Pin, Search, Trash2, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { cn } from '@/shared/utils/index';
import type { AiSession, AtlasProject } from '@/features/atlas-agent/domain/entities/index';

type Translator = (key: string, params?: Record<string, any>) => string;

export function AtlasSidebarProjectsDialog({
  open,
  onOpenChange,
  pinnedProjectIds,
  maxPinnedProjects,
  searchQuery,
  onSearchChange,
  projects,
  activeProjectId,
  onTogglePinProject,
  onDeleteProject,
  onOpenProject,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pinnedProjectIds: string[];
  maxPinnedProjects: number;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  projects: AtlasProject[];
  activeProjectId: string | null;
  onTogglePinProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onOpenProject: (project: AtlasProject) => void;
  t: Translator;
}) {
  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<FolderOpen className="w-4 h-4 text-primary" />}
      title={t('Semua Proyek')}
      description={t('Pilih proyek atau sematkan hingga 3 proyek untuk tampil di sidebar.')}
      bodyClassName="p-0 space-y-0"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <span className="text-2xs text-muted-foreground">
            {pinnedProjectIds.length}/{maxPinnedProjects} {t('proyek disematkan')}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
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
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('Cari proyek...')}
            className="h-8.5 pl-8 text-xs bg-muted/40 border-sidebar-border"
            autoFocus
          />
        </div>
      </div>

      <div className="max-h-[300px] min-h-[140px] overflow-y-auto custom-scrollbar divide-y divide-border/20 px-2 py-1.5">
        {projects.length === 0 ? (
          <div className="py-10 text-center text-xs text-muted-foreground">
            {t('Tidak ada proyek yang cocok')}
          </div>
        ) : (
          projects.map((proj) => {
            const isActiveProj = proj.id === activeProjectId;
            const isPinnedProj = pinnedProjectIds.includes(proj.id);
            return (
              <div
                key={proj.id}
                onClick={() => onOpenProject(proj)}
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
                      <div className="text-2xs text-muted-foreground truncate">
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
                      onTogglePinProject(proj.id);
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
  );
}

export function AtlasSidebarProjectChatsDialog({
  target,
  onClose,
  sessions,
  sessionProjectMap,
  activeSessionId,
  onSelectSession,
  onAssignSessionProject,
  t,
}: {
  target: AtlasProject | null;
  onClose: () => void;
  sessions: AiSession[];
  sessionProjectMap: Record<string, string>;
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onAssignSessionProject: (sessionId: string, projectId: string | null) => void;
  t: Translator;
}) {
  const projectSessions = target
    ? sessions.filter(
        (s) => (s.projectId || sessionProjectMap[s.id] || null) === target.id,
      )
    : [];

  return (
    <MediumDialog
      open={Boolean(target)}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      icon={<FolderOpen className="w-4 h-4 text-primary" />}
      title={target?.name || t('Proyek')}
      description={
        target?.description ||
        t('Daftar percakapan yang dimasukkan ke dalam proyek ini.')
      }
      bodyClassName="p-0 space-y-0"
      footer={
        <div className="w-full flex items-center justify-end">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            className="h-8 text-xs cursor-pointer"
          >
            {t('Tutup')}
          </Button>
        </div>
      }
    >
      <div className="max-h-[320px] min-h-[160px] overflow-y-auto custom-scrollbar divide-y divide-border/20 px-2 py-2">
        {projectSessions.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-1.5">
            <MessageSquare className="w-6 h-6 text-muted-foreground/50 mx-auto" />
            <p className="text-xs font-medium text-foreground">
              {t('Belum ada percakapan di proyek ini')}
            </p>
            <p className="text-2xs text-muted-foreground max-w-[280px] mx-auto">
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
                  onClose();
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
                    onAssignSessionProject(session.id, null);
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
    </MediumDialog>
  );
}
