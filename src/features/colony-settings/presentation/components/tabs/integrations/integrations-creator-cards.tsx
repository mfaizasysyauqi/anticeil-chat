import { SettingsCard, SettingsButton } from '@/shared/ui/settings-ui';
import type { Colony } from '@/core/types';

interface IntegrationsCreatorCardsProps {
  t: (key: string, params?: Record<string, any>) => string;
  youtubeCfg: NonNullable<Colony['integrations']>['youtube'];
  isYoutubeConnected: boolean;
  onOpenYoutube: () => void;
}

export function IntegrationsCreatorCards({
  t,
  youtubeCfg,
  isYoutubeConnected,
  onOpenYoutube,
}: IntegrationsCreatorCardsProps) {
  return (
    <SettingsCard padding="md" className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="size-9 rounded-lg border border-destructive/60 bg-transparent flex items-center justify-center text-destructive shrink-0">
          <svg className="size-5 fill-current" viewBox="0 0 24 24">
            <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
          </svg>
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-foreground">{t('YouTube')}</h3>
          <p className="text-xs text-muted-foreground">
            {isYoutubeConnected
              ? t('Terhubung ke {{target}} • {{role}}', {
                  target: youtubeCfg?.displayTitle || youtubeCfg?.channelName || '',
                  role: youtubeCfg?.roleName || t('Sinkronisasi membership aktif'),
                })
              : t('Sync your channel members to roles and create an exclusive experience')}
          </p>
        </div>
      </div>

      <SettingsButton
        variant={isYoutubeConnected ? 'primary' : 'outline'}
        size="default"
        onClick={onOpenYoutube}
        className="shrink-0"
      >
        {isYoutubeConnected ? t('Manage YouTube') : t('Connect YouTube')}
      </SettingsButton>
    </SettingsCard>
  );
}
