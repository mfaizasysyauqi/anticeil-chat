import { ChevronRight, Mic } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { NotificationSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface NotificationsSoundsSectionProps {
  soundNewMessage: boolean;
  setSoundNewMessage: (val: boolean) => void;
  soundCurrentChannel: boolean;
  setSoundCurrentChannel: (val: boolean) => void;
  soundIncomingRing: boolean;
  setSoundIncomingRing: (val: boolean) => void;
  disableAllSounds: boolean;
  setDisableAllSounds: (val: boolean) => void;
  updateNotify: (partial: Partial<NotificationSettings>) => void;
  playPreviewSound: (type: string) => void;
  onNavigateSection?: (section: string) => void;
}

export function NotificationsSoundsSection({
  soundNewMessage,
  setSoundNewMessage,
  soundCurrentChannel,
  setSoundCurrentChannel,
  soundIncomingRing,
  setSoundIncomingRing,
  disableAllSounds,
  setDisableAllSounds,
  updateNotify,
  playPreviewSound,
  onNavigateSection,
}: NotificationsSoundsSectionProps) {
  const { t } = useTranslation();
  return (
            <div id="notifications-sounds" className="space-y-4 scroll-mt-4">
              <h2 className="text-xl font-bold text-foreground">
                {t('Sounds')}
              </h2>

              <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-foreground">
                      {t('New Message')}
                    </div>
                    <button
                      type="button"
                      onClick={() => playPreviewSound('message')}
                      className="text-2xs text-primary hover:underline font-semibold cursor-pointer block"
                    >
                      {t('Preview Sound')}
                    </button>
                  </div>
                  <Switch
                    checked={!disableAllSounds && soundNewMessage}
                    disabled={disableAllSounds}
                    onCheckedChange={(checked) => {
                      setSoundNewMessage(checked);
                      updateNotify({ soundNewMessage: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-foreground">
                      {t("New Message in the channel I'm currently reading")}
                    </div>
                    <button
                      type="button"
                      onClick={() => playPreviewSound('message')}
                      className="text-2xs text-primary hover:underline font-semibold cursor-pointer block"
                    >
                      {t('Preview Sound')}
                    </button>
                  </div>
                  <Switch
                    checked={!disableAllSounds && soundCurrentChannel}
                    disabled={disableAllSounds}
                    onCheckedChange={(checked) => {
                      setSoundCurrentChannel(checked);
                      updateNotify({ soundCurrentChannel: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Incoming Ring')}
                    </div>
                    <button
                      type="button"
                      onClick={() => playPreviewSound('ring')}
                      className="text-2xs text-primary hover:underline font-semibold cursor-pointer block"
                    >
                      {t('Preview Sound')}
                    </button>
                  </div>
                  <Switch
                    checked={!disableAllSounds && soundIncomingRing}
                    disabled={disableAllSounds}
                    onCheckedChange={(checked) => {
                      setSoundIncomingRing(checked);
                      updateNotify({ soundIncomingRing: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Disable All Notification Sounds')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Disables all notification sounds, including voice & video sound effects. Your individual sound preferences will be saved and restored if you turn this on.')}
                    </div>
                  </div>
                  <Switch
                    checked={disableAllSounds}
                    onCheckedChange={(checked) => {
                      setDisableAllSounds(checked);
                      updateNotify({ disableAllSounds: checked });
                    }}
                  />
                </div>
              </div>

              {/* Related Settings card */}
              <div className="space-y-2 pt-1">
                <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Related Settings')}
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSection?.('voice')}
                  className="w-full p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card hover:border-primary/40 flex items-center justify-between text-left transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-muted text-foreground group-hover:text-primary transition-colors">
                      <Mic className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground">
                        {t('Voice & Video')}
                      </div>
                      <div className="text-2xs text-muted-foreground">
                        {t("Enable/disable sounds that play when you're in a call, like Mute, Unmute, Deafen, and more.")}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                </button>
              </div>
            </div>
  );
}
