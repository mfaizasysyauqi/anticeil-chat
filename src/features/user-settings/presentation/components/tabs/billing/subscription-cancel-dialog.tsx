import { AlertTriangle } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { useTranslation } from '@/core/i18n/index';
import type { UserSubscription } from '@/features/billing/data/datasources/subscriptions-api';

interface SubscriptionCancelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sub: UserSubscription | null;
  isCanceling: boolean;
  onConfirm: () => void;
}

export function SubscriptionCancelDialog({
  open,
  onOpenChange,
  sub,
  isCanceling,
  onConfirm,
}: SubscriptionCancelDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" className="space-y-4">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-sm font-bold text-foreground flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-warning-text" />
            <span>{t('Batalkan Langganan?')}</span>
          </DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {sub?.renewsAt
            ? `${t('Langganan Anda tidak akan diperpanjang otomatis. Seluruh fitur')} ${sub.planName} ${t('tetap aktif sampai')} ${new Date(sub.renewsAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}.`
            : t('Langganan Anda akan dibatalkan dan akun akan kembali ke Free Tier.')}
        </p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="text-xs h-8 px-3 rounded-xl cursor-pointer"
          >
            {t('Tetap Berlangganan')}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onConfirm}
            disabled={isCanceling}
            className="bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground text-xs h-8 px-4 rounded-xl cursor-pointer"
          >
            {isCanceling ? t('Membatalkan...') : t('Ya, Batalkan')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
