import { Lock } from 'lucide-react';
import { SettingsButton, SettingsCard } from '@/shared/ui/settings-ui';

interface StickerBoostTiersProps {
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function StickerBoostTiers({
  onNavigateSection,
  t,
}: StickerBoostTiersProps) {
  return (
    <>
      {/* TIER 1 */}
      <div className="relative space-y-3">
        <div className="absolute -left-6 top-1 size-5 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center text-xss">
          💎
        </div>

        <SettingsCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span className="text-sm font-bold text-foreground">
              {t('Level 1')}
            </span>
            <div className="flex items-center gap-1.5">
              <span>{t('2 Boosts')}</span>
              <Lock className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          <div className="py-4 flex flex-col items-center justify-center text-center space-y-3">
            <div className="text-3xl opacity-40">🏷️</div>
            <div className="text-xs font-semibold text-muted-foreground">
              {t('+10 Sticker Slots')}
            </div>
            <SettingsButton
              variant="primary"
              onClick={() => onNavigateSection?.('boost')}
            >
              {t('Buy Level')}
            </SettingsButton>
          </div>
        </SettingsCard>
      </div>

      {/* TIER 2 */}
      <div className="relative space-y-3">
        <div className="absolute -left-6 top-1 size-5 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center text-xss">
          💎
        </div>

        <SettingsCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span className="text-sm font-bold text-foreground">
              {t('Level 2')}
            </span>
            <div className="flex items-center gap-1.5">
              <span>{t('7 Boosts')}</span>
              <Lock className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          <div className="py-4 flex flex-col items-center justify-center text-center space-y-3">
            <div className="text-3xl opacity-40">🏷️</div>
            <div className="text-xs font-semibold text-muted-foreground">
              {t('+15 Sticker Slots (30 total)')}
            </div>
            <SettingsButton
              variant="primary"
              onClick={() => onNavigateSection?.('boost')}
            >
              {t('Buy Level')}
            </SettingsButton>
          </div>
        </SettingsCard>
      </div>

      {/* TIER 3 */}
      <div className="relative space-y-3">
        <div className="absolute -left-6 top-1 size-5 rounded-full border border-border bg-background text-muted-foreground flex items-center justify-center text-xss">
          💎
        </div>

        <SettingsCard padding="lg" className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
            <span className="text-sm font-bold text-foreground">
              {t('Level 3')}
            </span>
            <div className="flex items-center gap-1.5">
              <span>{t('14 Boosts')}</span>
              <Lock className="w-3.5 h-3.5 text-muted-foreground" />
            </div>
          </div>

          <div className="py-4 flex flex-col items-center justify-center text-center space-y-3">
            <div className="text-3xl opacity-40">🏷️</div>
            <div className="text-xs font-semibold text-muted-foreground">
              {t('+30 Sticker Slots (60 total)')}
            </div>
            <SettingsButton
              variant="primary"
              onClick={() => onNavigateSection?.('boost')}
            >
              {t('Buy Level')}
            </SettingsButton>
          </div>
        </SettingsCard>
      </div>
    </>
  );
}
