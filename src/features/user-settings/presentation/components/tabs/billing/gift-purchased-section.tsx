import { Package, Copy, Share2, Check } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { GiftItem } from '@/features/billing/data/datasources/gifts-api';

interface GiftPurchasedSectionProps {
  gifts: GiftItem[];
  copiedCode: string | null;
  onCopyCode: (code: string) => void;
  onCopyLink: (code: string) => void;
  onPurchaseGift: () => void;
}

export function GiftPurchasedSection({
  gifts,
  copiedCode,
  onCopyCode,
  onCopyLink,
  onPurchaseGift,
}: GiftPurchasedSectionProps) {
  const { t, locale } = useTranslation();

  return (
    <div id="gift-purchased" className="space-y-3 scroll-mt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">{t('Gifts I Purchased')}</h3>
        <span className="text-xs text-muted-foreground font-semibold">
          {gifts.length} {t('Voucher')}
        </span>
      </div>

      {gifts.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center space-y-1.5 shadow-xs">
          <div className="text-xs font-bold text-foreground">{t('Belum ada hadiah')}</div>
          <div className="text-2xs text-muted-foreground">
            {t('Ingin berbagi kebahagiaan? Beli hadiah Nectar dan bagikan kodenya ke teman Anda!')}
          </div>
          <Button
            size="sm"
            variant="tealOutline"
            onClick={onPurchaseGift}
            className="mt-3 text-xs"
          >
            + {t('Beli Hadiah Sekarang')}
          </Button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {gifts.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-xl bg-sidebar-primary/15 border border-sidebar-primary/30 flex items-center justify-center text-sidebar-primary shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-foreground flex items-center gap-2 flex-wrap">
                    <span>{g.title}</span>
                    {g.redeemed ? (
                      <span className="text-xss font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border">
                        {t('Telah Diklaim')}
                      </span>
                    ) : (
                      <span className="text-xss font-semibold px-2 py-0.5 rounded-full bg-sidebar-primary/20 text-sidebar-primary border border-sidebar-primary/40">
                        {t('Tersedia / Siap Dibagikan')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono font-bold text-sidebar-primary tracking-wider mt-1 select-all">
                    {g.code}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                {!g.redeemed && (
                  <>
                    <Button
                      size="sm"
                      variant="tealOutline"
                      onClick={() => onCopyCode(g.code)}
                      className="h-8 text-xs font-semibold px-2.5 flex items-center gap-1.5"
                      title={t('Salin Kode Voucher')}
                    >
                      {copiedCode === g.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode === g.code ? t('Tersalin') : t('Salin Kode')}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="tealSecondary"
                      onClick={() => onCopyLink(g.code)}
                      className="h-8 text-xs font-semibold px-2.5 flex items-center gap-1.5"
                      title={t('Salin Tautan Klaim')}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t('Bagikan')}</span>
                    </Button>
                  </>
                )}
                <div className="text-xss text-muted-foreground text-right pl-2 border-l border-border/60">
                  {new Date(g.createdAt).toLocaleDateString(
                    locale === 'en' ? 'en-US' : 'id-ID',
                    {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    },
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
