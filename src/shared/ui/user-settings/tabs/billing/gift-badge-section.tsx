import { Gift, Check } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

interface GiftBadgeSectionProps {
  giftingCount: number;
  onPurchaseGift: () => void;
}

export function GiftBadgeSection({ giftingCount, onPurchaseGift }: GiftBadgeSectionProps) {
  const { t } = useTranslation();

  const BADGES = [
    { tier: 'Patron', required: 1, icon: '🎁', color: 'from-accent-cyan/20 to-info/20 text-accent-cyan-text border-accent-cyan/30' },
    { tier: 'Champion', required: 2, icon: '💎', color: 'from-success/20 to-accent-teal/20 text-success-text border-success/30' },
    { tier: 'Luminary', required: 3, icon: '🎀', color: 'from-accent-pink/20 to-destructive/20 text-accent-pink-text border-accent-pink/30' },
    { tier: 'Icon', required: 6, icon: '🔮', color: 'from-accent-purple/20 to-accent-indigo/20 text-accent-purple-text border-accent-purple/30' },
    { tier: 'Hero', required: 10, icon: '👑', color: 'from-accent-indigo/20 to-accent-pink/20 text-tier-nectar-text border-accent-pink/30' },
    { tier: 'Legend', required: 20, icon: '🏆', color: 'from-warning/20 to-tier-pollen/20 text-warning-text border-warning/30' },
  ];

  return (
    <div id="gift-gifting-badge" className="space-y-3 scroll-mt-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">{t('The Gifting Badge')}</h3>
        <span className="text-xs font-semibold text-sidebar-primary">
          {giftingCount} {t('Hadiah Terkirim')}
        </span>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-6 shadow-xs">
        {/* 6 Badges Progression */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-center">
          {BADGES.map((badge, idx) => {
            const isUnlocked = giftingCount >= badge.required;
            return (
              <div
                key={idx}
                className={cn(
                  'rounded-2xl border p-3 flex flex-col items-center justify-between gap-2 bg-gradient-to-b shadow-2xs transition-all relative',
                  badge.color,
                  isUnlocked ? 'ring-2 ring-sidebar-primary scale-105' : 'opacity-60 grayscale-[30%]',
                )}
              >
                {isUnlocked && (
                  <span className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-sidebar-primary text-sidebar-primary-foreground flex items-center justify-center text-3xs font-bold">
                    <Check className="size-3" />
                  </span>
                )}
                <span className="text-2xl select-none">{badge.icon}</span>
                <div>
                  <div className="text-xs font-bold text-foreground">{badge.tier}</div>
                  <div className="text-xss text-muted-foreground">
                    {t('{{count}}x Gift', { count: badge.required })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-border/50">
          <p className="text-2xs text-muted-foreground leading-relaxed max-w-md">
            {t('Badge Anda meningkat secara bertahap seiring banyaknya hadiah yang Anda kirimkan ke komunitas.')}
          </p>
          <Button
            size="sm"
            variant="teal"
            onClick={onPurchaseGift}
            className="font-bold text-xs h-9 px-4 rounded-xl flex items-center gap-2 cursor-pointer shadow-xs shrink-0"
          >
            <Gift className="size-4" />
            <span>{t('Send a Gift')}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
