import { X } from 'lucide-react';
import { SettingsButton, SettingsCard } from '@/shared/ui/settings-ui';
import { toast } from 'sonner';

interface CommunityOverviewBannerProps {
  onDismiss: () => void;
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CommunityOverviewBanner({
  onDismiss,
  onNavigateSection,
  t,
}: CommunityOverviewBannerProps) {
  return (
    <SettingsCard padding="lg" className="relative space-y-4">
      <button
        type="button"
        onClick={onDismiss}
        className="absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="space-y-1.5 pr-8">
        <h3 className="text-sm font-bold text-foreground">
          {t('Your colony is now a Community Colony!')}
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {t(
            'You now have access to additional tools that can help you moderate, run, and grow your colony. Check out some of them to get started!'
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <SettingsButton
          variant="primary"
          onClick={() => onNavigateSection?.('onboarding')}
        >
          {t('Set up Onboarding')}
        </SettingsButton>
        <SettingsButton
          variant="outline"
          onClick={() => {
            onNavigateSection?.('access');
            toast.info(t('Buka tab Access untuk mengaktifkan status Discoverable.'));
          }}
        >
          {t('Apply for Discovery')}
        </SettingsButton>
        <SettingsButton
          variant="outline"
          onClick={() => onNavigateSection?.('server-insights')}
        >
          {t('Check Colony Insights')}
        </SettingsButton>
      </div>
    </SettingsCard>
  );
}
