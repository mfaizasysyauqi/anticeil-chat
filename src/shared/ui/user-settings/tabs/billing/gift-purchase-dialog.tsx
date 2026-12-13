import { Gift } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { useTranslation } from '@/core/i18n/index';
import { ContentIcon } from '@/shared/ui/content-icon';
import {
  formatPlanIdr,
  getPaidPlanById,
  PAID_PLAN_CATALOG,
} from '@/shared/contracts/billing/plan-entitlements';

type GiftOptionId =
  | 'nectar_basic'
  | 'nectar_boost'
  | 'royal_enterprise'
  | 'boost_1m'
  | 'nectar_1y';

const GIFT_OPTIONS = [
  ...PAID_PLAN_CATALOG.map((plan) => ({
    id: plan.id,
    name: plan.giftInventoryName,
    price: formatPlanIdr(plan.monthlyPriceIdr),
    description: plan.summaryDescription,
    icon: plan.giftIcon,
    badge: plan.giftInventoryBadge,
  })),
  {
    id: 'boost_1m',
    name: '2x Colony Boost Pack (1 Bulan)',
    price: formatPlanIdr(65000),
    description: 'Berikan 2 slot Colony Boost instan untuk membuka Boost Level 1 di koloni favorit penerima.',
    icon: 'gem',
    badge: 'Colony Boost',
  },
  {
    id: 'nectar_1y',
    name: 'Nectar VIP Pass (1 Tahun)',
    price: formatPlanIdr(getPaidPlanById('nectar_boost').yearlyPriceIdr),
    description: `12 bulan akses penuh Nectar VIP (hemat 17%) — ${getPaidPlanById('nectar_boost').summaryDescription}`,
    icon: 'rocket',
    badge: 'Hemat 17%',
  },
] as const;

interface GiftPurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchasingType: string | null;
  onBuyGift: (type: GiftOptionId) => void;
}

export function GiftPurchaseDialog({
  open,
  onOpenChange,
  purchasingType,
  onBuyGift,
}: GiftPurchaseDialogProps) {
  const { t } = useTranslation();

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('Beli Hadiah Langganan')}
      description={t('Pilih paket hadiah untuk teman Anda. Kode voucher otomatis dibuat setelah pembayaran.')}
      icon={
        <div className="size-8 rounded-lg bg-sidebar-primary/15 border border-sidebar-primary/30 flex items-center justify-center text-sidebar-primary shrink-0">
          <Gift className="size-4" />
        </div>
      }
      size="md"
      className="sm:max-w-xl z-[80]"
      overlayClassName="z-[80]"
      bodyClassName="space-y-3"
      footer={
        <div className="w-full flex items-center justify-between gap-3 text-2xs text-muted-foreground">
          <span>🔒 {t('Didukung oleh QRIS, E-Wallet & Transfer Bank')}</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 px-3.5 text-xs font-semibold cursor-pointer shrink-0"
          >
            {t('Tutup')}
          </Button>
        </div>
      }
    >
      {GIFT_OPTIONS.map((opt) => (
        <div
          key={opt.id}
          className="p-3.5 sm:p-4 rounded-xl border border-border/80 bg-background hover:border-sidebar-primary/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="size-11 rounded-xl bg-sidebar-primary/15 border border-sidebar-primary/30 flex items-center justify-center text-xl shrink-0">
              <ContentIcon name={opt.icon} className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-foreground">{t(opt.name)}</span>
                <span className="text-xss bg-sidebar-primary/20 text-sidebar-primary font-semibold px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                  {t(opt.badge)}
                </span>
              </div>
              <p className="text-2xs text-muted-foreground mt-1 leading-relaxed">
                {t(opt.description)}
              </p>
              <div className="text-xs font-bold text-sidebar-primary mt-1.5">{opt.price}</div>
            </div>
          </div>

          <Button
            size="sm"
            variant="teal"
            onClick={() => onBuyGift(opt.id)}
            disabled={purchasingType !== null}
            className="h-8 text-xs font-bold px-3.5 shrink-0 cursor-pointer self-end sm:self-center"
          >
            {purchasingType === opt.id ? t('Memproses...') : t('Beli Sekarang')}
          </Button>
        </div>
      ))}
    </MediumDialog>
  );
}
