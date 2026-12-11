import { SettingsButton, SettingsCard } from '@/shared/ui/settings-ui';
import { toast } from 'sonner';

interface StickerBoostBannerProps {
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function StickerBoostBanner({
  onNavigateSection,
  t,
}: StickerBoostBannerProps) {
  return (
    <SettingsCard tone="primary" padding="lg" className="relative overflow-hidden">
      <div className="relative z-10 max-w-xl text-center mx-auto space-y-3">
        <h3 className="text-xl font-extrabold tracking-tight text-foreground">
          {t('Get Boosted')}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed max-w-md mx-auto">
          {t(
            'Enjoy more stickers and other perks by boosting your colony to Level 1. Each Level unlocks more sticker slots and new benefits for everyone.',
          )}
        </p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <SettingsButton
            variant="primary"
            size="default"
            onClick={() => onNavigateSection?.('boost')}
            className="px-5"
          >
            {t('Boost Colony')}
          </SettingsButton>
          <SettingsButton
            variant="outline"
            size="default"
            onClick={() =>
              toast.info(t('Colony Boosting membuka slot stiker ekstra.'))
            }
          >
            {t('Learn More')}
          </SettingsButton>
        </div>
      </div>
    </SettingsCard>
  );
}
