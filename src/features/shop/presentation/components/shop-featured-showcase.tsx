import { useMemo, useState } from 'react';
import { ArrowRight, Shuffle, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { FilterToggleButton } from '@/shared/ui/filter-toggle-button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import type { ShopViewState } from '@/features/shop/presentation/hooks/use-shop-view';
import { ShopItemCard } from '@/features/shop/presentation/components/shop-item-card';

export interface ShopFeaturedShowcaseProps {
  shop: ShopViewState;
  currentUser?: any;
}

const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');
const HERO_BANNER_URL = `${APP_BASE_PATH}/shop/banners/originals-hero.jpg`;
const PROMO_BANNERS = [
  {
    id: 'obsidian_frames',
    title: 'Bingkai & Obsidian',
    subtitle: 'Bingkai profil 3D bertepi tajam dan ornamen cyber neon.',
    imageUrl: `${APP_BASE_PATH}/shop/banners/promo-obsidian-frames.jpg`,
    category: 'profile_frame',
  },
  {
    id: 'crimson_lanterns',
    title: 'Lentera & Efek Senja',
    subtitle: 'Efek profil animasi dan dekorasi bernuansa hangat senja.',
    imageUrl: `${APP_BASE_PATH}/shop/banners/promo-crimson-lanterns.jpg`,
    category: 'profile_effect',
  },
] as const;

function shuffleWithSeed(items: ShopItem[], seed: number): ShopItem[] {
  if (seed === 0) return items;
  const copy = [...items];
  let s = seed;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = Math.floor((s / 4294967296) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function ShopFeaturedShowcase({ shop, currentUser }: ShopFeaturedShowcaseProps) {
  const { t } = useTranslation();
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const {
    heroCollection,
    filteredItems,
    sortBy,
    setSortBy,
    ownedItemIds,
    wishlistedItemIds,
    isAdmin,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    activeFilterCount,
    setActiveTab,
    setBrowseCategory,
    setSelectedApp,
    setSearchQuery,
    handleShowAllCatalog,
    handleOpenCreateProduct: _handleOpenCreateProduct,
    handleOpenEditProduct,
    handleToggleWishlist,
    handleDeleteProduct,
    handleOpenItemDetail,
  } = shop;

  const heroItems = useMemo(() => filteredItems.slice(0, 4), [filteredItems]);
  const trendingItems = useMemo(
    () => (filteredItems.length > 4 ? filteredItems.slice(4, 8) : filteredItems.slice(0, 4)),
    [filteredItems],
  );
  const styleItems = useMemo(
    () => shuffleWithSeed(filteredItems, shuffleSeed),
    [filteredItems, shuffleSeed],
  );

  const handleOpenCategory = (category: string) => {
    setActiveTab('browse');
    setBrowseCategory(category);
    setSelectedApp(null);
    setSearchQuery('');
  };

  const renderCard = (item: ShopItem) => (
    <ShopItemCard
      key={item.id}
      item={item}
      currentUser={currentUser}
      isOwned={ownedItemIds.has(item.id)}
      isWishlisted={wishlistedItemIds.has(item.id)}
      isAdmin={isAdmin}
      onToggleWishlist={handleToggleWishlist}
      onOpenItemDetail={handleOpenItemDetail}
      onOpenEditProduct={handleOpenEditProduct}
      onDeleteProduct={handleDeleteProduct}
    />
  );

  return (
    <div className="space-y-8 pb-6">
      {/* 1. Discord-Style Hero Banner with Illustrated Background & Overlapping Cards */}
      <section className="relative overflow-hidden rounded-2xl border border-border/60 bg-card shadow-xl">
        {/* Background artwork */}
        <div
          className="absolute inset-0 bg-cover bg-center pointer-events-none"
          style={{ backgroundImage: `url('${HERO_BANNER_URL}')` }}
        />
        {/* Smooth readability overlays (bottom & left) */}
        <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/45 to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 via-40% to-transparent pointer-events-none" />

        <div className="relative z-10 p-5 sm:p-7 space-y-6">
          {/* Top header row */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-6 sm:pt-10 pb-1">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xss font-bold bg-primary/20 text-primary border border-primary/35 backdrop-blur-xs">
                <Sparkles className="size-3" />
                {heroCollection?.tagline || t('KOLEKSI EKSKLUSIF ANTICEIL')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight drop-shadow-sm">
                {heroCollection?.name || t('Anticeil Originals Collection')}
              </h2>
              <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed drop-shadow-xs">
                {heroCollection?.subtitle ||
                  t('Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.')}
              </p>
            </div>
          </div>

          {/* Row of 4 featured items overlapping lower half of hero */}
          {heroItems.length > 0 && (
            <div className={SURFACE_STYLES.CARD_GRID}>{heroItems.map(renderCard)}</div>
          )}
        </div>
      </section>

      {/* 2. Two-Column Promo Collection Banners */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PROMO_BANNERS.map((banner) => (
          <div
            key={banner.id}
            className="relative overflow-hidden rounded-2xl border border-border/70 bg-card min-h-[168px] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-md group hover:border-primary/50 transition-colors"
          >
            <div
              className="absolute inset-0 bg-cover bg-center pointer-events-none transition-transform duration-500 group-hover:scale-105"
              style={{ backgroundImage: `url('${banner.imageUrl}')` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-background/92 via-background/65 to-background/15 pointer-events-none" />
            <div className="relative z-10 space-y-1 max-w-[75%]">
              <h3 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
                {t(banner.title)}
              </h3>
              <p className="text-xs text-foreground/75 line-clamp-2">{t(banner.subtitle)}</p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => handleOpenCategory(banner.category)}
              className="relative z-10 w-fit h-8 px-4 rounded-lg bg-background/95 hover:bg-background text-foreground border border-border/80 font-bold text-xs shadow-sm cursor-pointer"
            >
              <span>{t('Lihat Koleksi')}</span>
              <ArrowRight className="size-3.5 ml-1" />
            </Button>
          </div>
        ))}
      </section>

      {/* 3. Trending Row */}
      {trendingItems.length > 0 && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              {t('Tren Sekarang')}
            </h3>
          </div>
          <div className={SURFACE_STYLES.CARD_GRID}>{trendingItems.map(renderCard)}</div>
        </section>
      )}

      {/* 4. Find Your Style Grid (with Sort + Shuffle + Filter controls) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
            {t('Temukan Gayamu')}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground hidden sm:inline">
              {t('Urutkan')}
            </span>
            <Select value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
              <SelectTrigger
                size="xs"
                className="w-auto min-w-[8.5rem] px-3 h-8 rounded-lg text-xs bg-muted/40 border-border gap-1.5 whitespace-nowrap shrink-0"
              >
                <SelectValue placeholder={t('Recently Added')} />
              </SelectTrigger>
              <SelectContent
                align="end"
                className="w-auto min-w-[var(--radix-select-trigger-width)] bg-card border-border z-[160]"
              >
                <SelectItem value="recent">{t('Recently Added')}</SelectItem>
                <SelectItem value="price_asc">{t('Price: Low to High')}</SelectItem>
                <SelectItem value="price_desc">{t('Price: High to Low')}</SelectItem>
                <SelectItem value="name_asc">{t('Name (A-Z)')}</SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShuffleSeed((prev) => prev + 1)}
              className="h-8 px-3 rounded-lg text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <Shuffle className="size-3.5" />
              <span>{t('Acak!')}</span>
            </Button>

            <FilterToggleButton
              isOpen={isFilterDrawerOpen}
              label={t('Filter')}
              activeCount={activeFilterCount}
              onClick={() => setIsFilterDrawerOpen((prev) => !prev)}
            />
          </div>
        </div>

        <div className={SURFACE_STYLES.CARD_GRID}>{styleItems.map(renderCard)}</div>
      </section>

      {/* 5. Bottom CTA: "Shop All" placed at the very bottom (like Discord Shop) */}
      <section className="pt-8 pb-6 flex flex-col items-center justify-center text-center gap-3">
        <p className="text-sm font-medium text-muted-foreground">
          {t('Masih banyak koleksi lainnya')}
        </p>
        <Button
          type="button"
          size="lg"
          onClick={handleShowAllCatalog}
          className="h-10 min-w-[220px] px-8 rounded-lg font-bold text-sm shadow-md cursor-pointer"
        >
          <span>{t('Lihat Semua Produk')}</span>
          <ArrowRight className="size-4 ml-1.5" />
        </Button>
      </section>
    </div>
  );
}
