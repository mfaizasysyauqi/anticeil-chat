import { Flame } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { resolveValidAppIcon } from '@/features/ant-apps/presentation/components/activity-card';

export interface AppsViewFeaturedHeroProps {
  featuredApp: VoiceAppDefinition;
  onOpen: () => void;
}

export function AppsViewFeaturedHero({ featuredApp, onOpen }: AppsViewFeaturedHeroProps) {
  const { t } = useTranslation();

  return (
    <div
      onClick={onOpen}
      className="relative overflow-hidden rounded-2xl border border-border/80 shadow-2xl cursor-pointer group bg-scrim min-h-[180px] sm:min-h-[220px] flex flex-col justify-end p-5 sm:p-7 transition-all hover:border-primary/50"
    >
      {featuredApp.bannerImage && (
        <img
          src={featuredApp.bannerImage}
          alt={featuredApp.title}
          className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/65 to-scrim/30" />

      <div className="relative z-10 flex items-center justify-between gap-4 w-full">
        <div className="space-y-2 max-w-2xl min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xss font-bold bg-primary text-primary-foreground shadow-sm">
            <Flame className="size-3 fill-current" /> {t('UNGGULAN')}
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-scrim-foreground tracking-tight drop-shadow-md group-hover:text-primary transition-colors">
            {featuredApp.title}
          </h2>
          <p className="text-xs sm:text-sm text-scrim-muted leading-relaxed font-medium line-clamp-2 drop-shadow-xs max-w-xl">
            {featuredApp.description}
          </p>
        </div>

        <div className="shrink-0 flex items-center justify-center pl-2">
          {featuredApp.id === 'watch-together' || featuredApp.id === 'youtube' ? (
            <div className="size-14 sm:size-18 md:size-20 rounded-2xl sm:rounded-3xl bg-qr-bg flex items-center justify-center shadow-2xl shadow-scrim group-hover:scale-105 group-hover:rotate-2 transition-all duration-300 border border-scrim-border">
              <svg
                className="w-8 h-6 sm:w-11 sm:h-8 md:w-12 md:h-9 text-brand-youtube fill-current drop-shadow-xs"
                viewBox="0 0 24 24"
              >
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </div>
          ) : (
            <div
              className={cn(
                'size-14 sm:size-18 md:size-20 rounded-2xl sm:rounded-3xl flex items-center justify-center shadow-2xl shadow-scrim group-hover:scale-105 group-hover:rotate-2 transition-all duration-300 border border-scrim-border overflow-hidden',
                featuredApp.logoUrl ? 'bg-card' : featuredApp.iconBg || 'bg-primary',
                !featuredApp.logoUrl && (featuredApp.iconColor || 'text-primary-foreground')
              )}
            >
              {featuredApp.logoUrl ? (
                <img src={featuredApp.logoUrl} alt={featuredApp.title} className="w-full h-full object-cover" />
              ) : (
                (() => {
                  const FeaturedIcon = resolveValidAppIcon(featuredApp);
                  return <FeaturedIcon className="size-7 sm:w-9 sm:h-9 md:w-10 md:h-10" />;
                })()
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
