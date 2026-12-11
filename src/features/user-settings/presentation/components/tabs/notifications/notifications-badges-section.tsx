import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { NotificationSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface NotificationsBadgesSectionProps {
  enableUnreadBadges: boolean;
  setEnableUnreadBadges: (val: boolean) => void;
  updateNotify: (partial: Partial<NotificationSettings>) => void;
}

export function NotificationsBadgesSection({
  enableUnreadBadges,
  setEnableUnreadBadges,
  updateNotify,
}: NotificationsBadgesSectionProps) {
  const { t } = useTranslation();
  return (
            <div id="notifications-badges" className="space-y-4 scroll-mt-4">
              <h2 className="text-xl font-bold text-foreground">
                {t('Badges')}
              </h2>

              <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4 shadow-xs">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    {t('Enable Unread Message Badge')}
                  </div>
                  <div className="text-2xs text-muted-foreground leading-relaxed">
                    {t('Shows a red badge on the app icon when you have unread messages.')}
                  </div>
                </div>
                <Switch
                  checked={enableUnreadBadges}
                  onCheckedChange={(checked) => {
                    setEnableUnreadBadges(checked);
                    updateNotify({ enableUnreadBadges: checked });
                  }}
                />
              </div>
            </div>
  );
}
