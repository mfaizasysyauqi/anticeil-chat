import { useState } from 'react';
import confetti from 'canvas-confetti';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  subscriptionsApi,
  type UserSubscription,
} from '@/features/billing/data/datasources/subscriptions-api';

interface NectarRewardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentSub: UserSubscription | null;
  onSubscribe: () => void;
  onSubscriptionUpdated: (sub: UserSubscription) => void;
}

export function NectarRewardDialog({
  open,
  onOpenChange,
  currentSub,
  onSubscribe,
  onSubscriptionUpdated,
}: NectarRewardDialogProps) {
  const { t } = useTranslation();
  const [claimingChoiceId, setClaimingChoiceId] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            <span>🔮</span>
            <span>{t('Free Reward Choice (Khusus Nectar & Royal)')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Pilih 1 bonus ekstra gratis yang langsung masuk ke akun Anda pada periode langganan ini.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 pt-1">
          {(currentSub?.rewardChoice?.choices || [
            { id: 'extra_dew_80', title: '+80 Bonus Dew Ekstra', description: 'Tambahan 80 Dew Permanen langsung untuk Toko Dew, Atlas Copilot, atau Atlas Agent.', badge: 'Dew' },
            { id: 'extra_boost_1', title: '+1 Slot Colony Boost Gratis', description: 'Tambahkan 1 slot Boost ekstra untuk meningkatkan level Colony.', badge: 'Boost' },
            { id: 'gold_bee_frame', title: 'Bingkai Profil Botanical Gold', description: 'Buka bingkai profil eksklusif Botanical Filigree permanen di inventaris Anda.', badge: 'Kosmetik' },
          ]).map((choice) => {
            const isClaimed = currentSub?.rewardChoice?.claimedChoiceId === choice.id;
            const alreadyClaimedOther = Boolean(
              currentSub?.rewardChoice?.claimedChoiceId && currentSub.rewardChoice.claimedChoiceId !== choice.id,
            );
            const eligible = Boolean(currentSub?.rewardChoice?.eligible);
            return (
              <div
                key={choice.id}
                className={cn(
                  'rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors',
                  isClaimed ? 'border-success/50 bg-success/10' : 'border-border bg-muted/20',
                )}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground">{t(choice.title)}</span>
                    <span className="text-xss px-1.5 py-0.2 rounded bg-primary/15 text-primary font-semibold">
                      {t(choice.badge)}
                    </span>
                  </div>
                  <p className="text-2xs text-muted-foreground">{t(choice.description)}</p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={claimingChoiceId === choice.id || isClaimed || alreadyClaimedOther}
                  onClick={async () => {
                    if (!eligible) {
                      onOpenChange(false);
                      void onSubscribe();
                      return;
                    }
                    setClaimingChoiceId(choice.id);
                    try {
                      const res = await subscriptionsApi.claimRewardChoice(choice.id);
                      if (res?.subscription) {
                        onSubscriptionUpdated(res.subscription);
                      }
                      if (res?.newBalance) {
                        window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: res.newBalance }));
                      }
                      confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
                      toast.success(t(res?.message || 'Hadiah pilihan berhasil diklaim!'));
                      onOpenChange(false);
                    } catch (err: any) {
                      toast.error(err?.message || t('Gagal mengklaim hadiah pilihan.'));
                    } finally {
                      setClaimingChoiceId(null);
                    }
                  }}
                  className="h-8 text-xs font-bold shrink-0 cursor-pointer"
                >
                  {isClaimed
                    ? t('Diklaim ✓')
                    : claimingChoiceId === choice.id
                      ? t('Memproses...')
                      : !eligible
                        ? t('Upgrade Nectar')
                        : t('Klaim Gratis')}
                </Button>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
