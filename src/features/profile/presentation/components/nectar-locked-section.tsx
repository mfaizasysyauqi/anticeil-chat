import { Eye, Lock } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import {
  parseDisplayNameStyle,
  getDisplayNameInlineStyles,
  isLightColor,
} from '@/features/profile/data/display-name-styles';

export interface NectarLockedSectionProps {
  currentUserName: string;
  displayNameStyle: Parameters<typeof parseDisplayNameStyle>[0];
  appTheme: string;
  themePrimary: string | null;
  themeAccent: string | null;
  profileBannerColor: string;
  profileBannerUrl: string | null;
  profileAvatarUrl: string | null;
  onNectarCta: () => void;
  onPreviewNectar: () => void;
  onOpenNameStyle: () => void;
  onOpenThemeColor: (target: 'primary' | 'accent') => void;
  onSelectImage: (mode: 'avatar' | 'banner') => void;
}

export function NectarLockedSection({
  currentUserName,
  displayNameStyle,
  appTheme,
  themePrimary,
  themeAccent,
  profileBannerColor,
  profileBannerUrl,
  profileAvatarUrl,
  onNectarCta,
  onPreviewNectar,
  onOpenNameStyle,
  onOpenThemeColor,
  onSelectImage,
}: NectarLockedSectionProps) {
  const { t } = useTranslation();
  const primaryColor = themePrimary || '#6366f1';
  const accentColor = themeAccent || '#a855f7';
  return (
    <div className="relative mt-4 pt-5 p-3.5 rounded-2xl bg-gradient-to-b from-primary/20 via-tier-nectar/15 to-card border border-primary/35 space-y-4 shadow-sm">
      <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 size-7 rounded-full bg-card border border-primary/40 shadow-md flex items-center justify-center">
        <Lock className="w-3.5 h-3.5 text-muted-foreground" />
      </div>

      <div className="space-y-2.5">
        <div className="text-xs font-medium text-foreground leading-snug">
          {t('Level up your look, only with')}{' '}
          <button
            type="button"
            onClick={onNectarCta}
            className="text-primary hover:underline font-bold cursor-pointer"
          >
            Nectar
          </button>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={onPreviewNectar}
          className="w-full text-xs h-8 font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-sm rounded-lg flex items-center justify-center gap-1.5 transition-all"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{t('Preview Nectar')}</span>
        </Button>
      </div>

      <div className="space-y-1.5">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Display Name Style')}
        </span>
        <button
          type="button"
          onClick={onOpenNameStyle}
          className="w-full h-12 px-3 rounded-xl bg-background/80 border border-border/80 hover:border-primary flex items-center justify-center transition-all cursor-pointer group shadow-xs"
        >
          <span
            className="text-base font-black truncate group-hover:scale-105 transition-transform"
            style={getDisplayNameInlineStyles(parseDisplayNameStyle(displayNameStyle), {
              isLightBackground: appTheme === 'light',
            })}
          >
            {currentUserName}
          </span>
        </button>
      </div>

      <div className="space-y-1.5 relative">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Profile Theme')}
        </span>
        <div
          className="w-full h-24 rounded-xl border border-border/80 p-2.5 flex flex-col justify-between relative shadow-xs overflow-hidden"
          style={{
            background: `linear-gradient(to bottom, ${primaryColor}, ${accentColor})`,
          }}
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onOpenThemeColor('primary')}
              title={t('Pilih Warna Utama')}
              className={cn(
                'size-6 rounded-lg border-2 shadow-md cursor-pointer hover:scale-110 transition-transform',
                isLightColor(primaryColor) ? 'border-qr-fg/45' : 'border-qr-bg',
              )}
              style={{ backgroundColor: primaryColor }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onOpenThemeColor('accent')}
              title={t('Pilih Warna Aksen')}
              className={cn(
                'size-6 rounded-lg border-2 shadow-md cursor-pointer hover:scale-110 transition-transform',
                isLightColor(accentColor) ? 'border-qr-fg/45' : 'border-qr-bg',
              )}
              style={{ backgroundColor: accentColor }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Profile Banner')}
        </span>
        <button
          type="button"
          onClick={() => onSelectImage('banner')}
          className="w-full h-16 rounded-xl border border-border/80 hover:border-primary bg-cover bg-center overflow-hidden transition-all cursor-pointer shadow-xs relative group flex items-center justify-center bg-background/80"
          style={{
            backgroundColor: profileBannerColor,
            backgroundImage: profileBannerUrl ? `url(${profileBannerUrl})` : undefined,
          }}
        >
          <div className="absolute inset-0 bg-scrim/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="text-2xs font-bold text-scrim-foreground bg-scrim/85 px-3 py-1 rounded-full">
              {t('Ubah Banner')}
            </span>
          </div>
        </button>
      </div>

      <div className="space-y-1.5">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Animated Avatar')}
        </span>
        <button
          type="button"
          onClick={() => onSelectImage('avatar')}
          className="w-full h-16 rounded-xl bg-background/80 border border-border/80 hover:border-primary flex items-center justify-center transition-all cursor-pointer group shadow-xs"
        >
          <div className="size-11 rounded-full border-2 border-border overflow-hidden shadow-sm group-hover:scale-105 transition-transform">
            {profileAvatarUrl ? (
              <img
                src={profileAvatarUrl}
                alt="Avatar"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-foreground text-xs bg-muted">
                {currentUserName.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}
