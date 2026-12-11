import type React from 'react';
import { ArrowLeft, Dices, Zap } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { isLightColor } from '@/features/profile/data/display-name-styles';

interface PreviewNectarControlsProps {
  onOpenChange: (open: boolean) => void;
  onRandomizeAll?: () => void;
  currentUserName: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor: string;
  themePrimary: string;
  themeAccent: string;
  inlineStyles: React.CSSProperties;
  onOpenChangeNameStyle: () => void;
  onOpenSelectBanner: () => void;
  onOpenSelectAvatar: () => void;
  onOpenThemeColorPicker: (type: 'primary' | 'accent') => void;
  onOpenUpgradePlan: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function PreviewNectarControls({
  onOpenChange,
  onRandomizeAll,
  currentUserName,
  avatarUrl,
  bannerUrl,
  bannerColor,
  themePrimary,
  themeAccent,
  inlineStyles,
  onOpenChangeNameStyle,
  onOpenSelectBanner,
  onOpenSelectAvatar,
  onOpenThemeColorPicker,
  onOpenUpgradePlan,
  t,
}: PreviewNectarControlsProps) {
  return (
    <div className="md:col-span-4 p-5 bg-muted/30 border-r border-border/70 flex flex-col justify-between overflow-y-auto custom-scrollbar space-y-4">
      <div className="space-y-4">
        {/* Back / Close button */}
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="flex items-center gap-2 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
          <span>{t('Preview Nectar')}</span>
        </button>

        <p className="text-xs text-muted-foreground leading-snug">
          {t("You're previewing what your profile could look like with Nectar")}
        </p>

        {/* Surprise Me Button */}
        <Button
          type="button"
          variant="ghost"
          onClick={onRandomizeAll}
          className="w-full h-8 text-xs font-bold bg-muted/60 hover:bg-muted text-foreground border border-border flex items-center justify-center gap-2 rounded-xl cursor-pointer"
        >
          <Dices className="w-4 h-4 text-warning-text animate-spin-slow" />
          <span>{t('Surprise Me!')}</span>
        </Button>

        {/* 1. Display Name Style Card */}
        <div className="space-y-1">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Display Name Style')}
          </span>
          <button
            type="button"
            onClick={onOpenChangeNameStyle}
            className="w-full h-11 px-3 rounded-xl bg-card border border-border hover:border-primary flex items-center justify-center transition-all cursor-pointer group shadow-xs"
          >
            <span
              className="text-base font-black truncate drop-shadow-sm group-hover:scale-105 transition-transform"
              style={inlineStyles}
            >
              {currentUserName}
            </span>
          </button>
        </div>

        {/* 2. Profile Theme Card (Dual color gradient box) */}
        <div className="space-y-1">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Profile Theme')}
          </span>
          <div
            className="w-full h-16 rounded-xl border border-border p-2 flex flex-col justify-between relative shadow-xs overflow-hidden"
            style={{
              background: `linear-gradient(to bottom, ${themePrimary}, ${themeAccent})`,
            }}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onOpenThemeColorPicker('primary')}
                title={t('Ubah Warna Utama')}
                className={cn(
                  'size-5 rounded-md border-2 shadow-md cursor-pointer hover:scale-110 transition-transform',
                  isLightColor(themePrimary) ? 'border-qr-fg/45' : 'border-qr-bg',
                )}
                style={{ backgroundColor: themePrimary }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onOpenThemeColorPicker('accent')}
                title={t('Ubah Warna Aksen')}
                className={cn(
                  'size-5 rounded-md border-2 shadow-md cursor-pointer hover:scale-110 transition-transform',
                  isLightColor(themeAccent) ? 'border-qr-fg/45' : 'border-qr-bg',
                )}
                style={{ backgroundColor: themeAccent }}
              />
            </div>
          </div>
        </div>

        {/* 3. Profile Banner Card */}
        <div className="space-y-1">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Profile Banner')}
          </span>
          <button
            type="button"
            onClick={onOpenSelectBanner}
            className="w-full h-14 rounded-xl border border-border hover:border-primary bg-cover bg-center overflow-hidden transition-all cursor-pointer shadow-xs relative group flex items-center justify-center"
            style={{
              backgroundColor: bannerColor,
              backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
            }}
          >
            <div className="absolute inset-0 bg-scrim/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="text-2xs font-bold text-scrim-foreground bg-scrim/85 px-2.5 py-1 rounded-full">
                {t('Ubah Banner')}
              </span>
            </div>
          </button>
        </div>

        {/* 4. Animated Avatar Card */}
        <div className="space-y-1">
          <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Animated Avatar')}
          </span>
          <button
            type="button"
            onClick={onOpenSelectAvatar}
            className="w-full h-14 rounded-xl bg-card border border-border hover:border-primary flex items-center justify-center transition-all cursor-pointer group shadow-xs"
          >
            <div className="size-10 rounded-full border-2 border-border overflow-hidden shadow-xs group-hover:scale-105 transition-transform">
              {avatarUrl ? (
                <img src={avatarUrl} alt={t('Avatar')} className="size-full object-cover" />
              ) : (
                <div className="size-full flex items-center justify-center font-bold text-foreground text-xs bg-muted">
                  {currentUserName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
          </button>
        </div>
      </div>

      {/* Unlock Button in Sidebar */}
      <Button
        type="button"
        onClick={onOpenUpgradePlan}
        className="w-full h-9 rounded-xl font-bold text-xs bg-gradient-to-r from-primary via-tier-nectar to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground shadow-md cursor-pointer flex items-center justify-center gap-1.5"
      >
        <Zap className="w-4 h-4 fill-current" />
        <span>{t('Get Nectar')}</span>
      </Button>
    </div>
  );
}
