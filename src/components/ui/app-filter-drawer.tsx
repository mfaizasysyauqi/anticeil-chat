import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, RotateCcw, X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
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
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : true
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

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
        <div className="h-12 border-b border-sidebar-border px-4 flex items-center justify-between font-semibold text-xs text-muted-foreground uppercase tracking-wider shrink-0 bg-sidebar z-10">
          <div className="flex items-center gap-1.5 min-w-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="truncate text-foreground">{title}</span>
            {activeFilterCount > 0 && (
              <span className="text-[11px] font-semibold text-primary shrink-0">
                ({activeFilterCount})
              </span>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {activeFilterCount > 0 && onReset && (
              <button
                type="button"
                onClick={onReset}
                className="text-[11px] text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer normal-case tracking-normal mr-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('Reset')}</span>
              </button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer"
              onClick={() => onOpenChange(false)}
              title={t('Tutup')}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-4 custom-scrollbar">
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
        <SheetHeader className="p-0 pb-3 border-b border-border/50 text-left pr-8">
          <SheetTitle className="text-sm font-bold flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <SlidersHorizontal className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">{title}</span>
              {activeFilterCount > 0 && (
                <span className="text-[11px] font-semibold text-primary shrink-0">
                  ({activeFilterCount})
                </span>
              )}
            </div>
            {activeFilterCount > 0 && onReset && (
              <button
                type="button"
                onClick={onReset}
                className="text-xs text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer shrink-0 ml-2"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('Reset')}</span>
              </button>
            )}
          </SheetTitle>
        </SheetHeader>
        <div className="py-4">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
