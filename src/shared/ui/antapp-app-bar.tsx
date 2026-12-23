import React, { useState } from 'react';
import { YouTubeBadgeIcon } from '@/shared/ui/youtube-badge-icon';
import { Share2, Maximize2, X, Check, Menu, MessageSquare, ExternalLink, Columns2, AppWindow, Minus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { AppLogo } from '@/shared/ui/app-logo';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/shared/ui/tooltip';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import { useTranslation } from '@/core/i18n/index';

export { YouTubeBadgeIcon } from '@/shared/ui/youtube-badge-icon';

export interface AntAppAppBarProps {
  app: {
    id: string;
    title: string;
    icon?: any;
    iconColor?: string;
    logoUrl?: string;
  };
  onClose: () => void;
  onToggleTheaterMode?: () => void;
  onOpenSplit?: () => void;
  onCopyLink?: () => void;
  onPopOut?: () => void;
  onFloat?: () => void;
  onMinimize?: () => void;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
  onOpenMobileChannels?: () => void;
  horizontalPadding?: string;
  className?: string;
}

export function AntAppAppBar({
  app,
  onClose,
  onToggleTheaterMode,
  onOpenSplit,
  onCopyLink,
  onPopOut,
  onFloat,
  onMinimize,
  isChatOpen,
  onToggleChat,
  onOpenMobileChannels,
  horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
  className,
}: AntAppAppBarProps): React.JSX.Element {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    if (onCopyLink) {
      onCopyLink();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      return;
    }
    const url = new URL(window.location.href);
    if (!url.searchParams.get('antapp')) {
      url.searchParams.set('antapp', app.id);
    }
    navigator.clipboard.writeText(url.toString());
    setCopied(true);
    toast.success(t('Tautan aktivitas {{title}} berhasil disalin!', { title: app.title }));
    setTimeout(() => setCopied(false), 2000);
  };

  const AppIcon = resolveValidAppIcon(app);
  const appTitle =
    app.id === 'anticeil-flow' ||
    app.id === 'anticeil-platform' ||
    app.id === 'platform' ||
    app.id === 'flow' ||
    app.title === 'Anticeil Platform'
      ? 'Flow Builder'
      : app.title;

  return (
    <div
      className={cn(
        'h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background/95 backdrop-blur-md z-20 gap-2 select-none',
        horizontalPadding,
        className
      )}
    >
      {/* Left: Mobile Drawer Trigger + App Icon & Title */}
      <div className="flex items-center gap-2 min-w-0">
        {onOpenMobileChannels && (
          <button
            type="button"
            onClick={onOpenMobileChannels}
            className="md:hidden size-8 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mr-0.5 cursor-pointer shrink-0"
            title={t('Buka Menu Sidebar')}
            aria-label={t('Buka Menu Sidebar')}
          >
            <Menu className="size-5 text-foreground" />
          </button>
        )}

        {app.id === 'watch-together' || app.id === 'youtube' ? (
          <YouTubeBadgeIcon className="w-5 h-3.5 shrink-0" />
        ) : (
          <AppLogo
            icon={AppIcon}
            logoUrl={app.logoUrl}
            title={app.title}
            iconColor={app.iconColor}
            className="size-6 rounded-md shadow-xs"
            paddingClassName={app.logoUrl ? 'p-0' : 'p-1'}
          />
        )}
        <span className="text-sm font-bold text-foreground truncate max-w-[180px] sm:max-w-[280px]">
          {appTitle}
        </span>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        <TooltipProvider delayDuration={150}>
          {onToggleChat && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onToggleChat}
                  className={cn(
                    'size-8 p-0 rounded-lg cursor-pointer transition-colors',
                    isChatOpen
                      ? 'bg-primary/15 text-primary hover:bg-primary/25'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                  aria-label={isChatOpen ? t('Sembunyikan Obrolan') : t('Buka Obrolan')}
                >
                  <MessageSquare className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-semibold">
                {isChatOpen ? t('Sembunyikan Obrolan') : t('Buka Obrolan')}
              </TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleCopyLink}
                className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                aria-label={t('Salin Tautan Aktivitas')}
              >
                {copied ? <Check className="size-4 text-success-text" /> : <Share2 className="size-4" />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs font-semibold">
              {t('Salin Tautan Aktivitas')}
            </TooltipContent>
          </Tooltip>

          {onPopOut && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onPopOut}
                  className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                  aria-label={t('Buka di Tab Mandiri')}
                >
                  <ExternalLink className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-semibold">
                {t('Buka di Tab Mandiri')}
              </TooltipContent>
            </Tooltip>
          )}

          {onOpenSplit && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onOpenSplit}
                  className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                  aria-label={t('Buka Layar Terbelah')}
                >
                  <Columns2 className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-semibold">
                {t('Buka Layar Terbelah')}
              </TooltipContent>
            </Tooltip>
          )}

          {onToggleTheaterMode && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onToggleTheaterMode}
                  className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                  aria-label={t('Mode Sinematik (Layar Penuh)')}
                >
                  <Maximize2 className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-semibold">
                {t('Mode Sinematik (Layar Penuh)')}
              </TooltipContent>
            </Tooltip>
          )}

          {onMinimize && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onMinimize}
                  className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                  aria-label={t('Jalankan di Latar Belakang')}
                >
                  <Minus className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-semibold">
                {t('Jalankan di Latar Belakang')}
              </TooltipContent>
            </Tooltip>
          )}

          {onFloat && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onFloat}
                  className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer"
                  aria-label={t('Jendela Mengambang')}
                >
                  <AppWindow className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs font-semibold">
                {t('Jendela Mengambang')}
              </TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="size-8 p-0 text-muted-foreground hover:text-foreground rounded-lg cursor-pointer ml-0.5"
                aria-label={t('Tutup Aktivitas')}
              >
                <X className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs font-semibold">
              {t('Tutup Aktivitas')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}
