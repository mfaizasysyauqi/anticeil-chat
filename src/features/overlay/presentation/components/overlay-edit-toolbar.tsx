import { Lock, Sparkles, X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { OverlaySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface OverlayEditToolbarProps {
  overlay: OverlaySettings;
  opacity: number;
  isDesktop: boolean;
  onUpdateOverlay: (patch: Partial<OverlaySettings>) => void;
  onLock: () => void;
}

export function OverlayEditToolbar({
  overlay,
  opacity,
  isDesktop,
  onUpdateOverlay,
  onLock,
}: OverlayEditToolbarProps) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-[74] bg-backdrop backdrop-blur-[2px]">
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[76] w-[min(96vw,740px)] rounded-2xl border border-border bg-popover/95 px-3.5 py-2 shadow-2xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 text-xss font-bold uppercase tracking-wider">
            <Sparkles className="w-3 h-3" />
            <span>{overlay.enableLegacyOverlay && !overlay.enableOverlay ? t('Legacy Overlay') : t('App Overlay')}</span>
          </span>
          <span className="text-2xs text-muted-foreground hidden sm:inline">
            {t('Seret widget untuk mengatur posisi')}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 text-2xs text-muted-foreground">
            <span>{opacity}%</span>
            <input
              type="range"
              min={55}
              max={100}
              value={opacity}
              onChange={(e) => onUpdateOverlay({ overlayOpacity: Number(e.target.value) })}
              className="w-16 accent-primary cursor-pointer"
              aria-label={t('Transparansi Overlay')}
            />
          </div>

          {isDesktop && (
            <Button
              type="button"
              size="sm"
              variant={overlay.alwaysOnTopDesktop ? 'default' : 'outline'}
              onClick={() => onUpdateOverlay({ alwaysOnTopDesktop: !overlay.alwaysOnTopDesktop })}
              className="h-7 px-2.5 text-2xs cursor-pointer"
            >
              {t('Always on Top')}
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onLock}
            className="h-7 px-2.5 text-2xs font-semibold gap-1.5 cursor-pointer"
          >
            <Lock className="w-3 h-3" />
            <span>{overlay.overlayLockKeybind}</span>
          </Button>

          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={onLock}
            className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer"
            title={t('Tutup')}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
