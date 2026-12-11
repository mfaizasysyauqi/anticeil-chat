import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';

export interface ShopItemDewNoticeProps {
  isPaidDewOnly: boolean;
  blockedBySeasonalOnly: boolean;
  availableDewForItem: number;
  itemCostDew: number;
  onOpenDewTopup?: () => void;
  onNavigateSection?: (section: string) => void;
  onClose: () => void;
}

export function ShopItemDewNotice({
  isPaidDewOnly,
  blockedBySeasonalOnly,
  availableDewForItem,
  itemCostDew,
  onOpenDewTopup,
  onNavigateSection,
  onClose,
}: ShopItemDewNoticeProps) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2 text-2xs text-muted-foreground p-2 sm:p-2.5 rounded-xl border',
        isPaidDewOnly
          ? 'bg-currency-dew-paid/10 border-currency-dew-paid/30'
          : 'bg-currency-dew/10 border-currency-dew/30',
      )}
    >
      <span className="leading-snug">
        {isPaidDewOnly
          ? blockedBySeasonalOnly
            ? t('Item Kolektor hanya menerima Dew Permanen ({{paid}} / {{cost}}). Dew Musiman dari Misi Anda hanya berlaku untuk item reguler.', {
                paid: availableDewForItem,
                cost: itemCostDew,
              })
            : t('Saldo Dew Permanen belum cukup ({{paid}} / {{cost}}). Isi via Top Up Dew atau langganan Pollen/Nectar/Royal.', {
                paid: availableDewForItem,
                cost: itemCostDew,
              })
          : `${t('Saldo Dew belum cukup')} (${availableDewForItem} / ${itemCostDew}). ${t('Kumpulkan lewat Misi atau langganan Pollen/Nectar/Royal.')}`}
      </span>
      {isPaidDewOnly ? (
        onOpenDewTopup && (
          <button
            type="button"
            onClick={onOpenDewTopup}
            className="text-currency-dew-paid-text hover:underline font-bold cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {t('Top Up Dew')}
          </button>
        )
      ) : (
        onNavigateSection && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigateSection('quests');
            }}
            className="text-currency-dew-text hover:underline font-bold cursor-pointer shrink-0 self-start sm:self-auto"
          >
            {t('Buka Misi')}
          </button>
        )
      )}
    </div>
  );
}
