import { Droplet } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';

export interface ShopItemPricingProps {
  item: ShopItem;
  canUseDew: boolean;
  isPaidDewOnly: boolean;
  itemCostDew: number;
}

export function ShopItemPricing({
  item,
  canUseDew,
  isPaidDewOnly,
  itemCostDew,
}: ShopItemPricingProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/80 flex items-center justify-between gap-3">
      {canUseDew ? (
        <>
          <div>
            <div className="text-xss text-muted-foreground font-semibold uppercase tracking-wider">
              {isPaidDewOnly ? t('Eksklusif Dew Permanen') : t('Harga Eksklusif Toko Dew')}
            </div>
            {isPaidDewOnly && (
              <div className="text-xss text-currency-dew-paid-text font-medium mt-0.5">
                {t('Hanya Top Up / Langganan')}
              </div>
            )}
          </div>
          <div
            className={cn(
              'text-xs sm:text-sm font-bold flex items-center gap-1.5 shrink-0',
              isPaidDewOnly ? 'text-currency-dew-paid-text' : 'text-currency-dew-text',
            )}
          >
            <Droplet className="w-4 h-4 shrink-0" />
            <span>{itemCostDew} {isPaidDewOnly ? t('Dew Permanen') : 'Dew'}</span>
          </div>
        </>
      ) : (
        <>
          <div className="text-xss text-muted-foreground font-semibold uppercase tracking-wider">
            {t('Harga Resmi')}
          </div>
          <div className="text-xs sm:text-sm font-bold text-foreground">
            IDR {(item?.priceIdr ?? 0).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
          </div>
        </>
      )}
    </div>
  );
}
