import { useState, useEffect } from 'react';
import {
  Trash2,
  Code2,
  MessageSquare,
  Pencil,
  Pin,
  PinOff,
  Zap,
  Check,
  X,
  Droplet,
  NotebookPen,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { AiCreditsStatus } from '@/shared/api/atlas-agent/ai-credits-service';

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
  creditsStatus?: AiCreditsStatus;
  onOpenCreditsDialog?: () => void;
  onOpenMeetingNotes?: () => void;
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
  creditsStatus,
  onOpenCreditsDialog: _onOpenCreditsDialog,
  onOpenMeetingNotes,
}: AtlasAgentHeaderProps) {
  const { t, locale } = useTranslation();
  const numberLocale = locale === 'id' ? 'id-ID' : 'en-US';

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
        {onOpenMeetingNotes && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onOpenMeetingNotes}
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer rounded-lg"
                title={t('Meeting Notes')}
              >
                <NotebookPen className="size-3.5" />
                <span className="hidden sm:inline">{t('Meeting Notes')}</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Buka library catatan meeting')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Toggle Artifact Panel Button */}
        {hasActiveArtifact && onToggleArtifactPanel && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggleArtifactPanel}
                className="h-8 px-2.5 text-xs text-primary font-semibold hover:bg-primary/10 gap-1.5 cursor-pointer rounded-lg border border-primary/20"
                title={t('Tampilkan / Sembunyikan Panel Artifact')}
              >
                <Code2 className="size-3.5" />
                <span className="hidden sm:inline">{t('Artifact')}</span>
              </Button>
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
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={onTogglePin}
                className={cn(
                  "size-8 transition-colors cursor-pointer",
                  isPinned
                    ? "text-primary hover:text-primary/80 bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
                title={isPinned ? t('Lepas Sematan Percakapan') : t('Sematkan Percakapan')}
              >
                {isPinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
              </Button>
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
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => {
                  setEditTitleInput(activeSessionTitle || '');
                  setIsEditingTitle((prev) => !prev);
                }}
                className={cn(
                  "size-8 text-muted-foreground hover:text-foreground hover:bg-accent/50 cursor-pointer",
                  isEditingTitle && "text-primary bg-primary/10"
                )}
                title={t('Ubah Judul Percakapan')}
              >
                <Pencil className="size-4" />
              </Button>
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
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={handleDelete}
                className="size-8 text-muted-foreground hover:text-destructive-text hover:bg-accent/50 cursor-pointer"
                title={t('Hapus Percakapan Ini')}
              >
                <Trash2 className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Hapus Percakapan')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* Minimal Credit Status Badge - No dialog trigger, just visual indicator */}
        {creditsStatus && (
          <span
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold border transition-all shadow-2xs select-none shrink-0",
              creditsStatus.usingDewFallback
                ? "bg-currency-dew-paid/10 border-currency-dew-paid/40 text-currency-dew-paid-text"
                : creditsStatus.remainingToday === 0 && !creditsStatus.isUnlimited
                ? "bg-destructive/10 border-destructive/30 text-destructive-text animate-pulse"
                : creditsStatus.remainingToday <= 5 && !creditsStatus.isUnlimited
                ? "bg-warning/10 border-warning/30 text-warning-text"
                : "bg-success/10 border-success/30 text-success-text"
            )}
            title={
              creditsStatus.isUnlimited
                ? t('Kredit AI Tanpa Batas (Royal Enterprise)')
                : creditsStatus.usingDewFallback
                ? `${t('Kredit AI harian habis • Memakai saldo Dew (1 Dew/pesan)')} (${Math.floor(creditsStatus.dewBalance)} Dew)`
                : `${t('Sisa Kredit AI Hari Ini')}: ${creditsStatus.remainingToday.toLocaleString(numberLocale)}/${creditsStatus.dailyLimit.toLocaleString(numberLocale)} (${creditsStatus.planName})`
            }
          >
            {creditsStatus.usingDewFallback ? (
              <Droplet className="size-3 shrink-0" />
            ) : (
              <Zap className="size-3 shrink-0" />
            )}
            <span className="font-mono text-xss sm:text-2xs">
              {creditsStatus.isUnlimited
                ? t('Unlimited')
                : creditsStatus.usingDewFallback
                ? `${Math.floor(creditsStatus.dewBalance)} Dew`
                : `${creditsStatus.remainingToday.toLocaleString(numberLocale)}/${creditsStatus.dailyLimit.toLocaleString(numberLocale)}`}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

// Backward compatibility alias
export const AiCommandCenterHeader = AtlasAgentHeader;
export type { AtlasAgentHeaderProps as AiCommandCenterHeaderProps };
