import { Switch } from '@/shared/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';
import type { NotificationSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface NotificationsOverviewSectionProps {
  enableDesktopNotifications: boolean;
  setEnableDesktopNotifications: (val: boolean) => void;
  enableTaskbarFlashing: boolean;
  setEnableTaskbarFlashing: (val: boolean) => void;
  notifyStreaming: boolean;
  setNotifyStreaming: (val: boolean) => void;
  notifyAnniversary: boolean;
  setNotifyAnniversary: (val: boolean) => void;
  notifyFriendsOnline: boolean;
  setNotifyFriendsOnline: (val: boolean) => void;
  notifyProfileUpdates: boolean;
  setNotifyProfileUpdates: (val: boolean) => void;
  notifyReactions: 'all' | 'my-messages' | 'never';
  setNotifyReactions: (val: 'all' | 'my-messages' | 'never') => void;
  updateNotify: (partial: Partial<NotificationSettings>) => void;
}

export function NotificationsOverviewSection({
  enableDesktopNotifications,
  setEnableDesktopNotifications,
  enableTaskbarFlashing,
  setEnableTaskbarFlashing,
  notifyStreaming,
  setNotifyStreaming,
  notifyAnniversary,
  setNotifyAnniversary,
  notifyFriendsOnline,
  setNotifyFriendsOnline,
  notifyProfileUpdates,
  setNotifyProfileUpdates,
  notifyReactions,
  setNotifyReactions,
  updateNotify,
}: NotificationsOverviewSectionProps) {
  const { t } = useTranslation();
  return (
            <div id="notifications-overview" className="space-y-4 scroll-mt-4">
              <h2 className="text-xl font-bold text-foreground">
                {t('Overview')}
              </h2>

              <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Enable Desktop Notifications')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t("If you're looking for per-channel or per-colony notifications, right-click the desired colony icon and select Notification Settings.")}
                    </div>
                  </div>
                  <Switch
                    checked={enableDesktopNotifications}
                    onCheckedChange={(checked) => {
                      setEnableDesktopNotifications(checked);
                      updateNotify({ enableDesktopNotifications: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Enable Taskbar Flashing')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Flashes the app in your taskbar when you have new notifications.')}
                    </div>
                  </div>
                  <Switch
                    checked={enableTaskbarFlashing}
                    onCheckedChange={(checked) => {
                      setEnableTaskbarFlashing(checked);
                      updateNotify({ enableTaskbarFlashing: checked });
                    }}
                  />
                </div>
              </div>

              {/* Notify me when... */}
              <div className="space-y-2 pt-2">
                <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Notify me when...')}
                </div>

                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  <div className="p-4 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-foreground">
                      {t('People I know start streaming in small colonies')}
                    </span>
                    <Switch
                      checked={notifyStreaming}
                      onCheckedChange={(checked) => {
                        setNotifyStreaming(checked);
                        updateNotify({ notifyStreaming: checked });
                      }}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-foreground">
                      {t('A friend and I reach a friendship anniversary')}
                    </span>
                    <Switch
                      checked={notifyAnniversary}
                      onCheckedChange={(checked) => {
                        setNotifyAnniversary(checked);
                        updateNotify({ notifyAnniversary: checked });
                      }}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-foreground">
                      {t('Friends come online')}
                    </span>
                    <Switch
                      checked={notifyFriendsOnline}
                      onCheckedChange={(checked) => {
                        setNotifyFriendsOnline(checked);
                        updateNotify({ notifyFriendsOnline: checked });
                      }}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-foreground">
                      {t('Friends update their profile')}
                    </span>
                    <Switch
                      checked={notifyProfileUpdates}
                      onCheckedChange={(checked) => {
                        setNotifyProfileUpdates(checked);
                        updateNotify({ notifyProfileUpdates: checked });
                      }}
                    />
                  </div>

                  <div className="p-4 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-foreground">
                      {t('Someone reacts to my messages')}
                    </span>
                    <div className="w-40 shrink-0">
                      <Select
                        value={notifyReactions}
                        onValueChange={(val: 'all' | 'my-messages' | 'never') => {
                          setNotifyReactions(val);
                          updateNotify({ notifyReactions: val });
                        }}
                      >
                        <SelectTrigger size="sm" className="h-8 text-xs font-semibold">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">
                            <span>{t('All Messages')}</span>
                          </SelectItem>
                          <SelectItem value="my-messages">
                            <span>{t('Only for Messages I Send')}</span>
                          </SelectItem>
                          <SelectItem value="never">
                            <span>{t('Never')}</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
  );
}
