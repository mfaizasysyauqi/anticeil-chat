import { useState, useEffect } from 'react';
import {
  MessageSquare,
  Pin,
  Pencil,
  Check,
  X,
  Folder,
  MoreVertical,
  FolderInput,
  Trash2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { AiSession, AtlasProject } from '@/features/atlas-agent/domain/entities/index';

export function SessionItem({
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

export function ProjectItem({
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
