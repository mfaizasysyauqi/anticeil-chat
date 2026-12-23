import React from 'react';
import { HelpCircle, Minus, Square, X, ArrowLeft, ArrowRight, RotateCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { InboxPopover } from '@/shared/ui/inbox/inbox-popover';
import { AppUpdateButton } from '@/shared/ui/app-update-button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { AppTopTitleBarProps } from '@/features/chat/presentation/components/app-top-title-bar-props';
import { useWindowControls } from '@/features/chat/presentation/components/use-window-controls';
import { resolveTopBarTitle } from '@/features/chat/presentation/components/app-top-title-bar-title';

/**
 * Discord-style Top Global Title Bar
 * Sits at the very top of the window across the entire width.
 * Displays:
 *  - Left: Subtle Anticeil branding / draggable region (visible on all screens including mobile)
 *  - Center: Current active context (100% consistent text & icon matching the sidebar)
 *  - Right: Global Inbox Popover and Help / Docs trigger
 */
export function AppTopTitleBar({
  activeColony,
  activeChannel,
  homeView,
  isHome,
  isFriendsView,
  isAiCommandCenterView,
  onOpenDocs,
  onJumpToNotification,
  className,
}: AppTopTitleBarProps) {
  const { t } = useTranslation();
  const { showReactControls, isDesktopTauri, handleWinAction } = useWindowControls();

  const { title, IconNode } = resolveTopBarTitle({
    activeColony,
    activeChannel,
    homeView,
    isHome,
    isFriendsView,
    isAiCommandCenterView,
    t,
  });

  const handleDocsClick = () => {
    if (onOpenDocs) {
      onOpenDocs();
    } else {
      window.open('https://docs.anticeil.com/docs/chat/overview', '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <header
      role="banner"
      aria-label={t('Top Window Bar')}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('button, a, input, select, .no-drag')) return;
        handleWinAction('toggle_maximize');
      }}
      className={cn(
        'h-7 min-h-[28px] max-h-[28px] w-full shrink-0 bg-background border-b border-sidebar-border border-t-0 border-x-0 flex items-center justify-between select-none z-30 transition-colors',
        LAYOUT_PAGE_SPACING.HORIZONTAL,
        className
      )}
    >
      {/* Left: Tauri Desktop Nav Controls (Back/Forward/Reload) + Branding */}
      <div className="flex items-center gap-1.5 w-16 sm:w-48 shrink-0">
        {isDesktopTauri && (
          <div className="flex items-center gap-0.5 mr-1 no-drag">
            <button
              type="button"
              onClick={() => window.history.back()}
              className="size-5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center cursor-pointer"
              title={t('Kembali')}
              aria-label={t('Kembali')}
            >
              <ArrowLeft className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => window.history.forward()}
              className="size-5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center cursor-pointer"
              title={t('Maju')}
              aria-label={t('Maju')}
            >
              <ArrowRight className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="size-5 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center cursor-pointer"
              title={t('Muat Ulang')}
              aria-label={t('Muat Ulang')}
            >
              <RotateCw className="size-3" />
            </button>
          </div>
        )}
 <span className="text-xss font-bold label-caps text-muted-foreground/60 select-none">
          Anticeil
        </span>
      </div>

      {/* Center: Dynamic Active Page / Server Title (Matching Discord & 100% consistent with Sidebar) */}
      <div className="flex-1 flex items-center justify-center min-w-0 px-1 sm:px-2">
        <div className="flex items-center gap-1.5 max-w-full truncate py-0.5 px-1.5 sm:px-2 rounded hover:bg-muted/30 transition-colors">
          {IconNode}
          <span className="text-2xs font-semibold text-foreground/80 hover:text-foreground tracking-tight truncate">
            {title}
          </span>
        </div>
      </div>

      {/* Right: Global Actions (Inbox Popover, Help / Docs, and Desktop Window Controls) */}
      <div className="flex items-center justify-end gap-1 min-w-16 sm:min-w-48 shrink-0">
        {/* Global Inbox Popover */}
        <AppUpdateButton />
        <InboxPopover
          onJumpToNotification={onJumpToNotification}
          triggerClassName="size-6 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded"
        />

        {/* Global Help & Docs Trigger */}
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleDocsClick}
              className="size-6 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded cursor-pointer"
              aria-label={t('Bantuan & Dokumentasi (Docs)')}
            >
              <HelpCircle className="size-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
            {t('Bantuan & Dokumentasi (Docs)')}
          </TooltipContent>
        </Tooltip>

        {/* Desktop Frameless Window Controls (Minimize, Maximize, Close) */}
        {showReactControls && (
          <div
            className="anticeil-desktop-window-controls flex items-center h-full ml-1.5 pl-1.5 border-l border-border/40 shrink-0 no-drag select-none"
            style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
          >
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleWinAction('minimize');
              }}
              onMouseDown={(e) => e.stopPropagation()}
              aria-label={t('Minimize')}
              title={t('Minimize')}
              className="size-7 inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors select-none cursor-pointer"
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            >
              <Minus className="size-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleWinAction('toggle_maximize');
              }}
              onMouseDown={(e) => e.stopPropagation()}
              aria-label={t('Maximize')}
              title={t('Maximize')}
              className="size-7 inline-flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors select-none cursor-pointer"
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            >
              <Square className="size-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleWinAction('close');
              }}
              onMouseDown={(e) => e.stopPropagation()}
              aria-label={t('Close')}
              title={t('Close')}
              className="size-7 inline-flex items-center justify-center text-muted-foreground hover:text-destructive-foreground hover:bg-destructive transition-colors select-none cursor-pointer"
              style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
            >
              <X className="size-3" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

export default AppTopTitleBar;

export type { AppTopTitleBarProps } from '@/features/chat/presentation/components/app-top-title-bar-props';
