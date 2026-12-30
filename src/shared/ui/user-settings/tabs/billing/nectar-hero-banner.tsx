import { Zap, Gift, Sparkles, Heart } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { formatPlanIdr, PAID_PLAN_CATALOG } from '@/shared/contracts/billing/plan-entitlements';

interface NectarHeroBannerProps {
  isNectarWishlisted: boolean;
  isTogglingWishlist: boolean;
  subscribing: string | null;
  isCurrentPlan?: boolean;
  onToggleWishlist: () => void;
  onSubscribe: () => void;
  onOpenGift: () => void;
}

export function NectarHeroBanner({
  isNectarWishlisted,
  isTogglingWishlist,
  subscribing,
  isCurrentPlan = false,
  onToggleWishlist,
  onSubscribe,
  onOpenGift,
}: NectarHeroBannerProps) {
  const { t } = useTranslation();
  const baseUrl = import.meta.env.BASE_URL;

  return (
    <div className="rounded-2xl p-5 sm:p-6 bg-linear-to-r from-tier-nectar via-tier-nectar-mid to-tier-nectar-end text-tier-nectar-foreground relative overflow-visible shadow-xl">
      {/* Clipped background accents */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
        <Sparkles className="size-5 text-tier-pollen absolute top-5 left-8 " />
        <Sparkles className="size-4 text-tier-nectar-foreground/70 absolute top-14 left-1/3 opacity-70" />
        <Sparkles className="size-6 text-tier-nectar-foreground/80 absolute bottom-6 right-12 " />
        <div className="absolute -top-16 -right-16 size-48 bg-tier-nectar-foreground/10 rounded-full blur-2xl" />
        <div className="absolute -bottom-16 -left-16 size-48 bg-accent-purple/20 rounded-full blur-2xl" />
      </div>

      {/* Left Mascot colony group */}
      <div className="hidden lg:flex items-end -space-x-6 absolute left-3 bottom-1 h-28 xl:h-32 pointer-events-none drop-shadow-[0_10px_20px_var(--backdrop)] z-20 select-none">
        <img
          src={`${baseUrl}mascots/ant-emerald.png`}
          alt={t('Emerald Ant Mascot')}
          className="h-[88%] w-auto object-contain -rotate-3"
        />
        <img
          src={`${baseUrl}mascots/ant-coral.png`}
          alt={t('Coral Ant Mascot')}
          className="h-full w-auto object-contain relative z-10"
        />
        <img
          src={`${baseUrl}mascots/ant-amber.png`}
          alt={t('Amber Ant Mascot')}
          className="h-[92%] w-auto object-contain rotate-3"
        />
      </div>

      {/* Right Mascot colony group */}
      <div className="hidden lg:flex items-end -space-x-6 absolute right-3 bottom-1 h-28 xl:h-32 pointer-events-none drop-shadow-[0_10px_20px_var(--backdrop)] z-20 select-none">
        <img
          src={`${baseUrl}mascots/ant-pink.png`}
          alt={t('Pink Ant Mascot')}
          className="h-[90%] w-auto object-contain -scale-x-100 -rotate-3"
        />
        <img
          src={`${baseUrl}atlas-nectar.png`}
          alt={t('Atlas Mascot')}
          className="h-full w-auto object-contain relative z-10"
        />
        <img
          src={`${baseUrl}mascots/ant-obsidian.png`}
          alt={t('Obsidian Ant Mascot')}
          className="h-[92%] w-auto object-contain -scale-x-100 rotate-3"
        />
      </div>

      {/* Compact single-mascot fallback on medium screens */}
      <div className="hidden md:block lg:hidden absolute left-6 bottom-1 h-28 w-auto pointer-events-none drop-shadow-[0_10px_20px_var(--backdrop)] z-20 select-none">
        <img
          src={`${baseUrl}mascots/ant-coral.png`}
          alt={t('Coral Ant Mascot')}
          className="h-full w-auto object-contain"
        />
      </div>
      <div className="hidden md:block lg:hidden absolute right-6 bottom-1 h-28 w-auto pointer-events-none drop-shadow-[0_10px_20px_var(--backdrop)] z-20 select-none">
        <img
          src={`${baseUrl}atlas-nectar.png`}
          alt={t('Atlas Mascot')}
          className="h-full w-auto object-contain"
        />
      </div>

      {/* Heart bookmark top-right */}
      <button
        type="button"
        onClick={onToggleWishlist}
        disabled={isTogglingWishlist}
        aria-label={isNectarWishlisted ? t('Hapus dari Wishlist') : t('Simpan ke Wishlist')}
        className={cn(
          'absolute top-4 right-4 p-2 rounded-xl bg-scrim/30 hover:bg-scrim/50 backdrop-blur-md transition-colors cursor-pointer z-30',
          isNectarWishlisted ? 'text-tier-nectar-accent' : 'text-tier-nectar-foreground/90 hover:text-tier-nectar-foreground',
        )}
        title={isNectarWishlisted ? t('Hapus dari Wishlist') : t('Simpan ke Wishlist')}
      >
        <Heart className={cn('size-4', isNectarWishlisted && 'fill-tier-nectar-accent')} />
      </button>

      <div className="relative z-10 max-w-md lg:max-w-lg mx-auto text-center space-y-2">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight label-caps text-tier-nectar-foreground drop-shadow-sm">
          {t('Unlock a World of Perks with Nectar')}
        </h2>
        <p className="text-xs sm:text-sm text-tier-nectar-foreground/90 leading-relaxed font-medium">
          {t('Mulai dari {{price}} / bulan. Batalkan kapan saja.', {
            price: formatPlanIdr(PAID_PLAN_CATALOG[0].monthlyPriceIdr),
          })}
        </p>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          <Button
            size="default"
            onClick={onSubscribe}
            disabled={subscribing !== null || isCurrentPlan}
            className="bg-tier-nectar-foreground enabled:hover:bg-tier-nectar-foreground/90 text-tier-nectar enabled:hover:text-tier-nectar font-black text-xs sm:text-sm h-9 px-5 rounded-xl shadow-lg cursor-pointer flex items-center gap-2"
          >
            <Zap className="size-4 fill-current text-tier-nectar-end" />
            <span>
              {subscribing === 'nectar_boost'
                ? t('Mengaktifkan...')
                : isCurrentPlan
                  ? t('Plan saat ini')
                  : t('Subscribe')}
            </span>
          </Button>

          <Button
            size="default"
            variant="outline"
            onClick={onOpenGift}
            className="bg-tier-nectar-foreground/10 enabled:hover:bg-tier-nectar-foreground/20 text-tier-nectar-foreground enabled:hover:text-tier-nectar-foreground border-tier-nectar-foreground/30 font-bold text-xs sm:text-sm h-9 px-5 rounded-xl backdrop-blur-sm cursor-pointer flex items-center gap-2"
          >
            <Gift className="size-4 text-tier-nectar-foreground" />
            <span>{t('Gift Nectar')}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
