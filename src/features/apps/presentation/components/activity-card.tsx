import React from 'react';
import { Gamepad2, Globe, Lock, ExternalLink, Sparkles, Tv } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';

export function resolveValidAppIcon(app: Partial<VoiceAppDefinition>): React.ElementType {
  const icon = app.icon as any;
  if (typeof icon === 'function' || (typeof icon === 'object' && icon !== null && '$$typeof' in icon)) {
    return icon;
  }
  if (app.category === 'game') return Gamepad2;
  if (app.category === 'entertainment') return Tv;
  return Sparkles;
}

export function getAppCategoryLabel(category: string | undefined, t: (key: string, params?: Record<string, any>) => string) {
  if (category === 'productivity') return t('Utilitas & Produktivitas');
  if (category === 'game') return t('Game');
  if (category === 'entertainment') return t('Hiburan');
  return category ? t(category) : t('Utilitas & Produktivitas');
}

export interface ActivityCardProps {
  app: VoiceAppDefinition;
  onOpenDetail: (app: VoiceAppDefinition) => void;
  showStatusBadges?: boolean;
  showLaunchUrl?: boolean;
  footer?: React.ReactNode;
}

export function ActivityCard({
  app,
  onOpenDetail,
  showStatusBadges = false,
  showLaunchUrl = false,
  footer,
}: ActivityCardProps) {
  const { t } = useTranslation();
  const AppIcon = resolveValidAppIcon(app);
  const categoryLabel = getAppCategoryLabel(app.category, t);
  const isPublic = app.visibility === 'public';
  const isVerified = Boolean(app.isVerified);

  return (
    <div
      onClick={() => onOpenDetail(app)}
      className="rounded-2xl border border-border/70 bg-card hover:border-primary/50 hover:shadow-xl transition-all duration-200 flex flex-col overflow-hidden shadow-xs group cursor-pointer"
    >
      {/* Banner / Cover Artwork (Aspect 16:9) */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-surface-elevated shrink-0">
        {app.bannerImage ? (
          <img
            src={app.bannerImage}
            alt={app.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div
            className={cn(
              'w-full h-full flex items-center justify-center bg-gradient-to-br transition-all group-hover:scale-105',
              app.bannerGradient || 'from-scrim/80 to-scrim'
            )}
          >
            <AppIcon className="w-10 h-10 text-scrim-foreground/30" />
          </div>
        )}

        {/* Ambient Gradient Overlay for depth & text readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/60 via-45% to-transparent pointer-events-none z-10" />

        {/* Optional Status Badges (My Apps) */}
        {showStatusBadges && (
          <div className="absolute top-2 right-2 z-20 flex items-center gap-1 pointer-events-none">
            <Badge
              variant="outline"
              className={cn(
                'text-[9px] font-semibold gap-1 backdrop-blur-md',
                isPublic
                  ? 'bg-info/20 text-info-text border-info/30'
                  : 'bg-warning/20 text-warning-text border-warning/30'
              )}
            >
              {isPublic ? <Globe className="w-2.5 h-2.5" /> : <Lock className="w-2.5 h-2.5" />}
              <span>{isPublic ? t('Public') : t('Private')}</span>
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                'text-[9px] backdrop-blur-md',
                isVerified
                  ? 'bg-success/20 text-success-text border-success/30'
                  : 'bg-scrim/80 text-scrim-muted border-scrim-border'
              )}
            >
              {isVerified ? t('Verified') : t('Menunggu Kurasi')}
            </Badge>
          </div>
        )}

        {/* App Title Over Banner (Bottom-Left) */}
        <div className="absolute inset-x-0 bottom-0 z-20 px-2.5 sm:px-4 pb-1 sm:pb-1.5 flex items-end justify-between gap-2 pointer-events-none">
          <div className="min-w-0 flex-1 pr-10 sm:pr-14 drop-shadow-md">
            <h4 className="text-xs sm:text-base font-black text-scrim-foreground group-hover:text-primary transition-colors truncate tracking-tight leading-tight drop-shadow-sm">
              {app.title}
            </h4>
          </div>
        </div>
      </div>

      {/* Overlapping App Icon on the Right */}
      <div className="relative z-20 -mt-5 sm:-mt-7 mr-2.5 sm:mr-4 ml-auto flex items-center justify-end pointer-events-none">
        <div
          className={cn(
            'size-9 sm:size-12 rounded-lg sm:rounded-2xl flex items-center justify-center shadow-xl shrink-0 border-2 sm:border-[3px] border-card group-hover:scale-105 transition-transform overflow-hidden',
            app.logoUrl ? 'bg-card p-0' : 'p-1.5 sm:p-2',
            !app.logoUrl && (app.iconBg || 'bg-primary'),
            !app.logoUrl && (app.iconColor || 'text-primary-foreground')
          )}
        >
          {app.logoUrl ? (
            <img src={app.logoUrl} alt={app.title} className="w-full h-full object-cover" />
          ) : (
            <AppIcon className="w-full h-full object-contain" />
          )}
        </div>
      </div>

      {/* Body Content below banner */}
      <div className="px-2.5 sm:px-4 -mt-4 sm:-mt-5 pt-0 pb-3 sm:pb-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <span className="block pr-11 sm:pr-14 text-xss sm:text-xs leading-tight text-muted-foreground/80 font-medium capitalize truncate">
            {categoryLabel}
          </span>

          <p className="text-xss sm:text-xs text-muted-foreground line-clamp-2 leading-relaxed mt-0.5 sm:mt-1">
            {app.description}
          </p>

          {showLaunchUrl && app.launchUrl && (
            <div className="mt-2 text-xss font-mono text-muted-foreground/80 bg-muted/40 px-2 py-1 rounded truncate flex items-center gap-1.5">
              <ExternalLink className="w-3 h-3 shrink-0 text-primary" />
              <span className="truncate">{app.launchUrl}</span>
            </div>
          )}
        </div>

        {footer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pt-2 border-t border-border/60 flex items-center justify-between gap-1.5"
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
