import React from 'react';
import { SlidersHorizontal, RotateCcw, X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { PageSectionHeader } from '@/components/ui/page-section-header';
import { useResponsive } from '@/core/hooks/use-responsive';
import { BUTTON_STYLES, SECTION_HEADER_STYLES, TEXT_STYLES } from '@/lib/design-tokens';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';

export interface AppFilterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  activeFilterCount?: number;
  onReset?: () => void;
  children: React.ReactNode;
  className?: string;
  widthClassName?: string;
  desktopWidthClassName?: string;
}

export function AppFilterDrawer({
  open,
  onOpenChange,
  title,
  activeFilterCount = 0,
  onReset,
  children,
  className,
  widthClassName = 'w-[270px] sm:w-[280px] max-w-[85vw] sm:max-w-[280px]',
  desktopWidthClassName = 'w-[280px]',
}: AppFilterDrawerProps) {
  const { t } = useTranslation();
  const { isDesktop } = useResponsive();

  const resetButton =
    activeFilterCount > 0 && onReset ? (
      <button
        type="button"
        onClick={onReset}
        className="text-[11px] text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer normal-case tracking-normal shrink-0 mr-1"
      >
        <RotateCcw className="w-3 h-3" />
        <span>{t('Reset')}</span>
      </button>
    ) : null;

  if (isDesktop) {
    if (!open) return null;
    return (
      <aside
        className={cn(
          'hidden lg:flex flex-col h-full shrink-0 bg-sidebar border-l border-sidebar-border select-none overflow-hidden',
          desktopWidthClassName,
          className
        )}
      >
        <PageSectionHeader
          icon={SlidersHorizontal}
          title={title}
          count={activeFilterCount > 0 ? activeFilterCount : undefined}
          className={cn(
            'flex-row items-center px-4 shrink-0 bg-sidebar z-10',
            SECTION_HEADER_STYLES.TOP_OFFSET
          )}
        >
          {resetButton}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(BUTTON_STYLES.ICON_SM, 'text-muted-foreground hover:text-foreground')}
            onClick={() => onOpenChange(false)}
            title={t('Tutup')}
          >
            <X className="w-4 h-4" />
          </Button>
        </PageSectionHeader>
        <div className={SECTION_HEADER_STYLES.SIDEBAR_BODY}>
          {children}
        </div>
      </aside>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          'p-4 overflow-y-auto custom-scrollbar bg-card border-border z-[170]',
          widthClassName,
          className
        )}
      >
        <SheetHeader className={cn('p-0 text-left pr-8', SECTION_HEADER_STYLES.CONTAINER)}>
          <SheetTitle className="flex items-center justify-between gap-1.5 w-full">
            <div className="flex items-center gap-1.5 min-w-0">
              <SlidersHorizontal className="w-4 h-4 text-primary shrink-0" />
              <span className={cn(TEXT_STYLES.SECTION_TITLE, 'truncate')}>{title}</span>
              {activeFilterCount > 0 && (
                <span className={TEXT_STYLES.COUNTER_LABEL}>({activeFilterCount})</span>
              )}
            </div>
            {resetButton}
          </SheetTitle>
        </SheetHeader>
        <div className="py-3.5">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
