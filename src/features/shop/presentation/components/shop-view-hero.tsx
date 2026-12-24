import { withAppBase } from '@/shared/utils/app-base';
import { Sparkles, Droplet, Droplets, ArrowRight } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { ShopCollection } from '@/shared/api/shop/shop-api';

export interface ShopCollectionHeroProps {
  heroCollection: ShopCollection | null;
  searchQuery: string;
  activeTab: string;
  itemsLength: number;
  onShowAllCatalog: () => void;
}

export function ShopCollectionHero({
  heroCollection,
  searchQuery,
  activeTab,
  itemsLength,
  onShowAllCatalog,
}: ShopCollectionHeroProps) {
  const { t } = useTranslation();

  if (!(!searchQuery && (activeTab === 'all' || activeTab === 'featured') && heroCollection && itemsLength > 0)) {
    return null;
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary/20 via-card to-background border border-primary/20 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 shadow-xl">
      <div className="space-y-2 max-w-xl z-10">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xss font-bold bg-primary/20 text-primary border border-primary/30">
          <Sparkles className="size-3" /> {heroCollection.tagline || t('KOLEKSI UNGGULAN')}
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
          {heroCollection.name}
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {heroCollection.subtitle}
        </p>
      </div>

      <Button
        size="lg"
        onClick={onShowAllCatalog}
        className="w-full sm:w-auto font-bold h-10 px-6 gap-2 cursor-pointer z-10 shadow-lg shrink-0 justify-center"
      >
        <span>{heroCollection.actionLabel || t('Lihat Koleksi')}</span>
        <ArrowRight className="size-4" />
      </Button>

      <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-primary/10 to-transparent pointer-events-none" />
    </div>
  );
}

export interface ShopDewHeroProps {
  searchQuery: string;
  activeTab: string;
  itemsLength: number;
  onTopup: () => void;
  onNavigateSection?: (section: string) => void;
}

export function ShopDewHero({
  searchQuery,
  activeTab,
  itemsLength,
  onTopup,
  onNavigateSection,
}: ShopDewHeroProps) {
  const { t } = useTranslation();

  if (!(!searchQuery && activeTab === 'dew' && itemsLength > 0)) {
    return null;
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-currency-dew/20 via-card to-background border border-currency-dew/30 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6 shadow-xl">
      <div className="space-y-2 max-w-xl z-10">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xss font-bold bg-currency-dew/20 text-currency-dew-text border border-currency-dew/30">
          <Droplets className="size-3" /> {t('DEW & SALDO POIN')}
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
          {t('Tukarkan Dew dengan Item Eksklusif')}
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {t('Dew didapatkan lewat Top Up langsung, menyelesaikan Misi, atau bonus berlangganan Pollen, Nectar & Royal — item Toko Dew hanya dapat ditukar dengan Dew!')}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 z-10 shrink-0 w-full sm:w-auto">
        <Button
          size="sm"
          onClick={onTopup}
          className="w-full sm:w-auto font-bold h-9 px-4 gap-1.5 cursor-pointer shadow-md bg-currency-dew hover:opacity-90 text-currency-dew-foreground justify-center"
        >
          <Droplet className="size-3.5" />
          <span>{t('Top Up Dew')}</span>
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            if (onNavigateSection) {
              onNavigateSection('quests');
            } else {
              window.location.assign(withAppBase('/quests'));
            }
          }}
          className="w-full sm:w-auto font-semibold h-9 px-4 gap-1.5 cursor-pointer border-border bg-background/70 hover:bg-accent justify-center"
        >
          <Sparkles className="size-3.5" />
          <span>{t('Dapatkan Dew dari Quests')}</span>
        </Button>
      </div>

      <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-currency-dew/10 to-transparent pointer-events-none" />
    </div>
  );
}
