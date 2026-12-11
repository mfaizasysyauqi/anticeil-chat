import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { NotificationSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface NotificationsAdvancedSectionProps {
  mobileTimeout: string;
  setMobileTimeout: (val: string) => void;
  ttsNotifications: 'all-channels' | 'current-channel' | 'never';
  setTtsNotifications: (val: 'all-channels' | 'current-channel' | 'never') => void;
  allowTtsCommand: boolean;
  setAllowTtsCommand: (val: boolean) => void;
  updateNotify: (partial: Partial<NotificationSettings>) => void;
}

export function NotificationsAdvancedSection({
  mobileTimeout,
  setMobileTimeout,
  ttsNotifications,
  setTtsNotifications,
  allowTtsCommand,
  setAllowTtsCommand,
  updateNotify,
}: NotificationsAdvancedSectionProps) {
  const { t } = useTranslation();
  const [showAdvancedNotifications, setShowAdvancedNotifications] = useState(false);
  return (
            <div id="notifications-advanced" className="space-y-4 scroll-mt-4">
              <h2 className="text-xl font-bold text-foreground">
                {t('Advanced')}
              </h2>

              <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
                <button
                  type="button"
                  onClick={() => setShowAdvancedNotifications((prev) => !prev)}
                  className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-muted/30 transition-colors cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Show Advanced Notification Settings')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Mobile notification delay, allow playback and usage of /tts command, and more')}
                    </div>
                  </div>
                  <div className="p-1 rounded-md bg-muted/60 text-muted-foreground">
                    <ChevronDown
                      className={cn(
                        'w-4 h-4 transition-transform duration-200',
                        showAdvancedNotifications && 'rotate-180'
                      )}
                    />
                  </div>
                </button>

                {showAdvancedNotifications && (
                  <div className="border-t border-border/60 divide-y divide-border/60 bg-muted/10">
                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-foreground">
                          {t('Push Notification Inactive Timeout')}
                        </div>
                        <div className="text-2xs text-muted-foreground leading-relaxed">
                          {t('Anticeil delays push notifications to your mobile device when you are active on desktop.')}
                        </div>
                      </div>
                      <div className="w-36 shrink-0">
                        <Select
                          value={mobileTimeout}
                          onValueChange={(val: string) => {
                            setMobileTimeout(val);
                            updateNotify({ mobileTimeout: val });
                          }}
                        >
                          <SelectTrigger size="sm" className="h-8 text-xs font-semibold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1m">{t('1 Minute')}</SelectItem>
                            <SelectItem value="2m">{t('2 Minutes')}</SelectItem>
                            <SelectItem value="5m">{t('5 Minutes')}</SelectItem>
                            <SelectItem value="10m">{t('10 Minutes')}</SelectItem>
                            <SelectItem value="never">{t('Never')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-foreground">
                          {t('Text-to-Speech (TTS) Notifications')}
                        </div>
                        <div className="text-2xs text-muted-foreground leading-relaxed">
                          {t('Choose when Anticeil should read out incoming messages using speech synthesis.')}
                        </div>
                      </div>
                      <div className="w-48 shrink-0">
                        <Select
                          value={ttsNotifications}
                          onValueChange={(val: 'all-channels' | 'current-channel' | 'never') => {
                            setTtsNotifications(val);
                            updateNotify({ ttsNotifications: val });
                          }}
                        >
                          <SelectTrigger size="sm" className="h-8 text-xs font-semibold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="never">{t('Never')}</SelectItem>
                            <SelectItem value="all-channels">{t('For all channels')}</SelectItem>
                            <SelectItem value="current-channel">{t('For current selected channel')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="p-4 flex items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-foreground">
                          {t('Allow playback and usage of /tts command')}
                        </div>
                        <div className="text-2xs text-muted-foreground leading-relaxed">
                          {t('Allows colony members and friends to trigger speech playback using /tts.')}
                        </div>
                      </div>
                      <Switch
                        checked={allowTtsCommand}
                        onCheckedChange={(checked) => {
                          setAllowTtsCommand(checked);
                          updateNotify({ allowTtsCommand: checked });
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
  );
}
