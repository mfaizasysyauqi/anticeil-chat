import { useState, useEffect } from 'react';
import {
  Trash2,
  Code2,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Check,
  X,
} from 'lucide-react';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';

export interface AtlasAgentHeaderProps {
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  activeSessionTitle?: string;
  modelName?: string;
  onOpenGroqSettings?: () => void;
  onClearSessionMessages?: () => void;
  onDeleteSession?: () => void;
  onCreateNewSession?: () => void;
  hasMessages?: boolean;
  hasActiveArtifact?: boolean;
  onToggleArtifactPanel?: () => void;
  isPinned?: boolean;
  onTogglePin?: () => void;
  onRename?: (newTitle: string) => void;
}

/**
 * Clean Atlas Agent App Bar Header
 * Minimal, symmetric, and distraction-free with Atlas mascot branding.
 */
export function AtlasAgentHeader({
  onOpenSidebar,
  horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
  activeSessionTitle,
  onClearSessionMessages,
  onDeleteSession,
  hasMessages = false,
  hasActiveArtifact = false,
  onToggleArtifactPanel,
  isPinned = false,
  onTogglePin,
  onRename,
}: AtlasAgentHeaderProps) {
  const { t } = useTranslation();

  const handleDelete = onDeleteSession || onClearSessionMessages;
  const canDelete = Boolean(onDeleteSession || (hasMessages && onClearSessionMessages));
  const displayTitle = activeSessionTitle || t('Percakapan Baru');

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editTitleInput, setEditTitleInput] = useState(activeSessionTitle || '');

  useEffect(() => {
    setEditTitleInput(activeSessionTitle || '');
  }, [activeSessionTitle]);

  const handleSaveTitle = () => {
    if (editTitleInput.trim() && onRename) {
      onRename(editTitleInput.trim());
    }
    setIsEditingTitle(false);
  };

  return (
    <div
      className={cn(
        'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden',
        horizontalPadding
      )}
    >
      {/* Left: Mobile Sidebar Trigger + Conversation Title */}
      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
        <SidebarNavToggle onClick={onOpenSidebar} />

        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          <MessageSquare className="size-4 text-muted-foreground shrink-0" />
          {isEditingTitle ? (
            <div className="flex items-center gap-1.5 min-w-0 max-w-xs sm:max-w-sm flex-1">
              <input
                autoFocus
                type="text"
                value={editTitleInput}
                onChange={(e) => setEditTitleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveTitle();
                  } else if (e.key === 'Escape') {
                    setIsEditingTitle(false);
                    setEditTitleInput(activeSessionTitle || '');
                  }
                }}
                className="h-7 px-2 text-xs bg-muted/80 text-foreground border border-primary/50 rounded-md outline-none w-full"
                placeholder={t('Judul obrolan...')}
              />
              <button
                type="button"
                onClick={handleSaveTitle}
                className="p-1 rounded text-success-text hover:text-success-text hover:bg-success/10 cursor-pointer shrink-0"
                title={t('Simpan')}
              >
                <Check className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsEditingTitle(false);
                  setEditTitleInput(activeSessionTitle || '');
                }}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent/50 cursor-pointer shrink-0"
                title={t('Batal')}
              >
                <X className="size-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
              <span
                className="text-sm font-semibold text-foreground truncate min-w-0 block"
                title={displayTitle}
              >
                {displayTitle}
              </span>
              {isPinned && (
                <Pin className="size-3.5 text-primary shrink-0 rotate-45" />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Toggle Artifact Panel Button */}
        {hasActiveArtifact && onToggleArtifactPanel && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <TopBarActionButton
                icon={<Code2 className="size-3.5" />}
                label={t('Artifact')}
                iconOnlyMobile
                onClick={onToggleArtifactPanel}
                className="text-primary border-primary/30 bg-primary/10 hover:bg-primary/20 hover:text-primary"
                title={t('Tampilkan / Sembunyikan Panel Artifact')}
              />
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Toggle Panel Artifact')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Pin / Unpin Conversation Button */}
        {onTogglePin && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <TopBarIconButton
                active={isPinned}
                onClick={onTogglePin}
                title={isPinned ? t('Lepas Sematan Percakapan') : t('Sematkan Percakapan')}
              >
                {isPinned ? <PinOff className="size-3.5" /> : <Pin className="size-3.5" />}
              </TopBarIconButton>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {isPinned ? t('Lepas Sematan Percakapan') : t('Sematkan Percakapan')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Edit / Rename Conversation Button */}
        {onRename && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <TopBarIconButton
                active={isEditingTitle}
                onClick={() => {
                  setEditTitleInput(activeSessionTitle || '');
                  setIsEditingTitle((prev) => !prev);
                }}
                title={t('Ubah Judul Percakapan')}
              >
                <Pencil className="size-3.5" />
              </TopBarIconButton>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Ubah Judul Percakapan')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Delete / Clear Conversation Button */}
        {canDelete && handleDelete && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <TopBarIconButton
                onClick={handleDelete}
                className="hover:text-destructive-text hover:border-destructive/40"
                title={t('Hapus Percakapan Ini')}
              >
                <Trash2 className="size-3.5" />
              </TopBarIconButton>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Hapus Percakapan')}
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

// Backward compatibility alias
export const AiCommandCenterHeader = AtlasAgentHeader;
export type { AtlasAgentHeaderProps as AiCommandCenterHeaderProps };
