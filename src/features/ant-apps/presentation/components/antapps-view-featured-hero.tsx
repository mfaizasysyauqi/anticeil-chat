import { Sparkles } from 'lucide-react';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { useTranslation } from '@/core/i18n/index';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { AntAppCard } from '@/features/ant-apps/presentation/components/antapp-card';

export interface AppsViewFeaturedHeroProps {
  featuredApp: AntAppDefinition;
  heroApps: AntAppDefinition[];
  onOpenApp: (app: AntAppDefinition) => void;
}

const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');
const FALLBACK_HERO_URL = `${APP_BASE_PATH}/shop/banners/originals-hero.jpg`;

export function AntAppsViewFeaturedHero({
  featuredApp,
  heroApps,
  onOpenApp,
}: AppsViewFeaturedHeroProps) {
  const { t } = useTranslation();
  const backgroundUrl = featuredApp.bannerImage || FALLBACK_HERO_URL;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xl">
      <div
        className="absolute inset-0 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: `url('${backgroundUrl}')` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/45 to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 via-40% to-transparent pointer-events-none" />

      <div className="relative z-10 p-5 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-6 sm:pt-10 pb-1">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xss font-bold bg-primary/20 text-primary border border-primary/35 backdrop-blur-xs">
              <Sparkles className="size-3" />
              {t('UNGGULAN ANTICEIL')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight drop-shadow-sm">
              {t('AntApps Pilihan & Game Kolaborasi')}
            </h2>
            <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed drop-shadow-xs">
              {t('Jelajahi asisten AI, otomasi alur kerja, dan game multipemain untuk colony Anda.')}
            </p>
          </div>
        </div>

        {heroApps.length > 0 && (
          <div className={SURFACE_STYLES.CARD_GRID}>
            {heroApps.slice(0, 4).map((app) => (
              <AntAppCard key={app.id} app={app} onOpenDetail={onOpenApp} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
