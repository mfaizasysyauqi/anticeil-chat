import { Gem, Check, CreditCard } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { BoostPack } from '@/features/user-settings/presentation/components/tabs/billing/colony-boost-packs';

interface ColonyBoostDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetColonyForBoost: Colony | null;
  packs: readonly BoostPack[];
  selectedBoostPack: BoostPack;
  onSelectBoostPack: (pack: BoostPack) => void;
  isPurchasingBoost: boolean;
  onCheckout: () => void;
}

export function ColonyBoostDialog({
  open,
  onOpenChange,
  targetColonyForBoost,
  packs,
  selectedBoostPack,
  onSelectBoostPack,
  isPurchasingBoost,
  onCheckout,
}: ColonyBoostDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="space-y-4">
        <DialogHeader className="space-y-1 text-left">
          <div className="flex items-center gap-2 text-info-text">
            <Gem className="w-5 h-5 fill-current" />
            <DialogTitle className="text-base font-bold text-foreground">
              {targetColonyForBoost
                ? t('Beli Boost untuk "{{name}}"', { name: targetColonyForBoost.name })
                : t('Beli Slot Colony Boost')}
            </DialogTitle>
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              'Pembayaran instan dan aman via QRIS, GoPay, ShopeePay, Virtual Account, & Kartu Kredit.',
            )}
          </p>
        </DialogHeader>

        {/* Pack Selection */}
        <div className="space-y-2.5 pt-1">
          {packs.map((pack) => {
            const isSelected = selectedBoostPack.count === pack.count;
            return (
              <div
                key={pack.count}
                onClick={() => onSelectBoostPack(pack)}
                className={cn(
                  'p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 select-none',
                  isSelected
                    ? 'border-info bg-info/10 ring-1 ring-info/40 text-foreground'
                    : 'border-border/60 bg-muted/20 hover:bg-muted/40 text-muted-foreground',
                )}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">{t(pack.name)}</span>
                    <span className="text-xss font-black px-1.5 py-0.2 rounded-full bg-info/20 text-info-text">
                      {t(pack.badge)}
                    </span>
                  </div>
                  <div className="text-2xs text-muted-foreground">{t(pack.desc)}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-black text-foreground font-mono">
                    {pack.priceFormatted}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 text-info-text ml-auto mt-1" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Target Colony summary if selected */}
        {targetColonyForBoost && (
          <div className="p-3 rounded-xl bg-muted/40 border border-border/50 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{t('Diterapkan otomatis ke:')}</span>
            <span className="font-bold text-foreground">{targetColonyForBoost.name}</span>
          </div>
        )}

        {/* Action buttons */}
        <div className="pt-2 flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isPurchasingBoost}
            onClick={() => onOpenChange(false)}
            className="text-xs font-medium cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isPurchasingBoost}
            onClick={onCheckout}
            className="bg-info-solid hover:bg-info-solid/90 text-info-foreground font-bold text-xs h-9 px-4 rounded-xl flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <CreditCard className="w-4 h-4" />
            <span>
              {isPurchasingBoost ? t('Memproses...') : t('Bayar {{price}}', { price: selectedBoostPack.priceFormatted.split(' /')[0] })}
            </span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
