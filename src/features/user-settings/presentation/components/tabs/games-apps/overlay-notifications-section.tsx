import { cn } from '@/shared/utils/index';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { OverlaySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface OverlayNotificationsSectionProps {
  overlay: OverlaySettings;
  updateOverlay: (patch: Partial<OverlaySettings>) => void;
}

export function OverlayNotificationsSection({
  overlay,
  updateOverlay,
}: OverlayNotificationsSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="overlay-notifications" className="scroll-mt-6 space-y-4 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">
          {t('Notifications')}
        </h2>
        <div className="text-xs text-muted-foreground mt-1">
          {t('Manage how and when overlay notifications show up.')}
        </div>
      </div>

      <div className="space-y-4">
        {[
          {
            id: 'messages',
            key: 'overlayNotifMessages' as const,
            label: t('Messages'),
            desc: t('Show text messages from open channels and DMs.'),
          },
          {
            id: 'welcome',
            key: 'overlayNotifWelcome' as const,
            label: t('Welcome Messages'),
            desc: t('Notifies you when someone joins the colony.'),
          },
          {
            id: 'go-live',
            key: 'overlayNotifGoLive' as const,
            label: t('Go Live'),
            desc: t('Notifies you when a friend starts streaming.'),
          },
          {
            id: 'game-activity',
            key: 'overlayNotifGameActivity' as const,
            label: t('Game Activity'),
            desc: t(
              'Shows friends who are currently playing, or have recently played the game you’re currently playing.',
            ),
          },
          {
            id: 'now-playing',
            key: 'overlayNotifNowPlaying' as const,
            label: t('Now Playing'),
            desc: t(
              'Notifies you when a friend starts playing the game you are currently playing.',
            ),
          },
        ].map((n, idx) => (
          <div
            key={n.id}
            className={cn(
              'flex items-center justify-between gap-4 py-2',
              idx < 4 && 'border-b border-border/40',
            )}
          >
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {n.label}
              </div>
              <div className="text-2xs text-muted-foreground">
                {n.desc}
              </div>
            </div>
            <Switch
              checked={overlay[n.key]}
              onCheckedChange={(checked) => {
                updateOverlay({ [n.key]: checked });
                toast.success(
                  checked
                    ? t('Notifikasi overlay {{label}} diaktifkan', { label: n.label })
                    : t('Notifikasi overlay {{label}} dinonaktifkan', { label: n.label }),
                );
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
