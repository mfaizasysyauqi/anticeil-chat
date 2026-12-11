import { SettingsCard, SettingsButton } from '@/shared/ui/settings-ui';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface IntegrationsCreatorCardsProps {
  t: (key: string, params?: Record<string, any>) => string;
  twitchCfg: NonNullable<Colony['integrations']>['twitch'];
  youtubeCfg: NonNullable<Colony['integrations']>['youtube'];
  isTwitchConnected: boolean;
  isYoutubeConnected: boolean;
  onOpenTwitch: () => void;
  onOpenYoutube: () => void;
}

export function IntegrationsCreatorCards({
  t,
  twitchCfg,
  youtubeCfg,
  isTwitchConnected,
  isYoutubeConnected,
  onOpenTwitch,
  onOpenYoutube,
}: IntegrationsCreatorCardsProps) {
  return (
    <>
      <SettingsCard padding="md" className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-9 h-9 rounded-lg border border-brand-twitch/60 bg-transparent flex items-center justify-center text-brand-twitch shrink-0">
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">{t('Twitch')}</h3>
            <p className="text-xs text-muted-foreground">
              {isTwitchConnected
                ? `${t('Terhubung ke {{target}} • {{role}}', {
                    target: twitchCfg?.displayTitle || twitchCfg?.accountName || '',
                    role: twitchCfg?.roleName || t('Sinkronisasi role aktif'),
                  })}${
                    twitchCfg?.syncedEmotesCount
                      ? ` • ${t('{{count}} emote', { count: twitchCfg.syncedEmotesCount })}`
                      : ''
                  }`
                : t('Sync your subscribers to roles and unlock your Twitch emotes')}
            </p>
          </div>
        </div>

        <SettingsButton
          variant={isTwitchConnected ? 'primary' : 'outline'}
          size="default"
          onClick={onOpenTwitch}
          className="shrink-0"
        >
          {isTwitchConnected ? t('Manage Twitch') : t('Connect Twitch')}
        </SettingsButton>
      </SettingsCard>

      <SettingsCard padding="md" className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-9 h-9 rounded-lg border border-destructive/60 bg-transparent flex items-center justify-center text-destructive shrink-0">
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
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
    </>
  );
}
