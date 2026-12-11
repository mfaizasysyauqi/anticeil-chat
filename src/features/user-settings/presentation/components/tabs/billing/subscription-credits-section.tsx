import { Gift, Clock } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n/index';
import type { SubscriptionCredit } from '@/features/billing/data/datasources/subscriptions-api';

interface SubscriptionCreditsSectionProps {
  isLoading: boolean;
  credits: SubscriptionCredit[];
  promoCode: string;
  onPromoCodeChange: (value: string) => void;
  isRedeemingCode: boolean;
  onRedeemCreditCode: () => void;
  applyingCreditId: string | null;
  onApplyCredit: (creditId: string) => void;
}

export function SubscriptionCreditsSection({
  isLoading,
  credits,
  promoCode,
  onPromoCodeChange,
  isRedeemingCode,
  onRedeemCreditCode,
  applyingCreditId,
  onApplyCredit,
}: SubscriptionCreditsSectionProps) {
  const { t } = useTranslation();

  const availableCredits = credits.filter((c) => c.status === 'available');
  const usedCredits = credits.filter((c) => c.status !== 'available');

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-foreground">{t('Subscription Credit')}</h3>
          <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
            {t(
              'When you accept a gift while you have a running subscription, redeem a promotion, or accept a gift that differs from your current subscription, it will appear here as credit.',
            )}
          </p>
        </div>
      </div>

      {/* Redeem Gift / Promo into Credit or Subscription */}
      <div className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shadow-xs">
        <Input
          value={promoCode}
          onChange={(e) => onPromoCodeChange(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onRedeemCreditCode();
            }
          }}
          placeholder={t('Masukkan kode hadiah (mis. NECTAR-XXXX-XXXX)...')}
          className="h-9 text-xs font-mono bg-muted/40 rounded-xl flex-1 uppercase"
        />
        <Button
          type="button"
          size="sm"
          onClick={onRedeemCreditCode}
          disabled={isRedeemingCode || !promoCode.trim()}
          className="h-9 px-4 rounded-xl text-xs font-bold cursor-pointer shrink-0"
        >
          {isRedeemingCode ? t('Memverifikasi...') : t('Klaim Kode')}
        </Button>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-border bg-card p-6 animate-pulse">
          <div className="h-10 bg-muted rounded-xl" />
        </div>
      ) : credits.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 flex flex-col items-center justify-center text-center space-y-3 shadow-xs">
          <div className="size-14 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground select-none shadow-2xs">
            <Gift className="w-6 h-6" />
          </div>
          <div className="text-xs font-semibold text-muted-foreground">
            {t('You have no unused credits')}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {availableCredits.map((credit) => (
            <div
              key={credit.id}
              className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0">
                  <Gift className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-foreground">{credit.planName}</span>
                    <Badge variant="outline" className="text-xss px-2 py-0 bg-success/15 text-success-text border-success/30">
                      {credit.remainingDays} {t('Hari Tersedia')}
                    </Badge>
                  </div>
                  <div className="text-2xs text-muted-foreground flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>
                        {new Date(credit.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </span>
                    <span>•</span>
                    <span>
                      {credit.source === 'gift'
                        ? `${t('Hadiah')}${credit.sourceCode ? ` (${credit.sourceCode})` : ''}`
                        : credit.source === 'plan_switch'
                        ? t('Sisa Pengalihan Paket')
                        : t('Promosi')}
                    </span>
                  </div>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                onClick={() => onApplyCredit(credit.id)}
                disabled={applyingCreditId === credit.id}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold h-8 px-4 rounded-xl cursor-pointer shrink-0"
              >
                {applyingCreditId === credit.id ? t('Mengaktifkan...') : t('Aktifkan Kredit')}
              </Button>
            </div>
          ))}

          {usedCredits.length > 0 && (
            <div className="rounded-2xl border border-border/60 bg-card/60 divide-y divide-border/40 overflow-hidden">
              {usedCredits.map((credit) => (
                <div key={credit.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs opacity-75">
                  <div>
                    <div className="font-semibold text-foreground">{credit.planName}</div>
                    <div className="text-2xs text-muted-foreground">
                      {credit.durationDays} {t('Hari')} • {credit.sourceCode || credit.source}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-xss">
                    {credit.status === 'consumed' ? t('Sudah Digunakan') : credit.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
