import React, { useState, useEffect } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import {
  userSettingsApi,
  DEFAULT_USER_SETTINGS,
  type OverlaySettings,
} from '../../../api/user-settings-api';
import { OverlayVoiceWidgetSection } from './overlay-voice-widget-section';

export interface GameOverlaySubtabProps {
  currentUser?: any;
  currentUserName?: string;
}

export function GameOverlaySubtab({
  currentUser,
  currentUserName,
}: GameOverlaySubtabProps = {}) {
  const { t } = useTranslation();

  const [overlay, setOverlay] = useState<OverlaySettings>(
    DEFAULT_USER_SETTINGS.overlay,
  );
  const [isEditingOverlayKeybind, setIsEditingOverlayKeybind] = useState(false);
  const [tempOverlayKeybind, setTempOverlayKeybind] = useState(
    DEFAULT_USER_SETTINGS.overlay.overlayLockKeybind,
  );

  useEffect(() => {
    let active = true;
    userSettingsApi.getSettings().then((s) => {
      if (active && s?.overlay) {
        setOverlay(s.overlay);
        setTempOverlayKeybind(s.overlay.overlayLockKeybind);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const updateOverlay = (patch: Partial<OverlaySettings>) => {
    setOverlay((prev) => {
      const next = { ...prev, ...patch };
      userSettingsApi.updateSettings({ overlay: next });
      return next;
    });
  };

  const handleResetOverlayWidgets = () => {
    updateOverlay({
      widgetVoice: true,
      widgetQuickActions: true,
      widgetNotifications: true,
      widgetChat: true,
      widgetActivity: true,
      widgetVideo: true,
      widgetStreams: true,
    });
    toast.success(t('Tata letak widget overlay dikembalikan ke default!'));
  };

  return (
    <div className="space-y-8 divide-y divide-border/50 pb-8">
      {/* SUB-SECTION 1: OVERVIEW */}
      <div id="overlay-overview" className="scroll-mt-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('App Overlay')}
          </h2>
        </div>

        {/* Card 1: Enable Overlay */}
        <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-[#1e1f22] hover:border-border transition-colors">
          <div className="space-y-1 pr-4">
            <div className="text-sm font-semibold text-foreground">
              {t('Enable Overlay')}
            </div>
            <div className="text-xs text-muted-foreground">
              {t(
                'Lighter, faster, and more customizable. Requires Borderless display setting.',
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Switch
              checked={overlay.enableOverlay}
              onCheckedChange={(checked) => {
                updateOverlay({ enableOverlay: checked });
                toast.success(
                  checked ? t('Overlay diaktifkan') : t('Overlay dinonaktifkan'),
                );
              }}
            />
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        {/* Card 2: Enable Legacy Overlay */}
        <div className="flex items-center justify-between p-4 rounded-xl border border-border/80 bg-[#1e1f22] hover:border-border transition-colors">
          <div className="space-y-1 pr-4">
            <div className="text-sm font-semibold text-foreground">
              {t('Enable Legacy Overlay')}
            </div>
            <div className="text-xs text-muted-foreground">
              {t('Legacy Overlay available for all supported games.')}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Switch
              checked={overlay.enableLegacyOverlay}
              onCheckedChange={(checked) => {
                updateOverlay({ enableLegacyOverlay: checked });
                toast.success(
                  checked
                    ? t('Legacy Overlay diaktifkan')
                    : t('Legacy Overlay dinonaktifkan'),
                );
              }}
            />
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        {/* Card 3: Report a Problem */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-4 rounded-xl border border-border/80 bg-[#1e1f22] hover:border-border transition-colors">
          <div className="space-y-1 pr-2 sm:pr-4">
            <div className="text-sm font-semibold text-foreground">
              {t('Report a Problem')}
            </div>
            <div className="text-xs text-muted-foreground">
              {t(
                "If Overlay isn't working as expected, let us know so we can fix it.",
              )}
            </div>
          </div>
          <Button
            size="sm"
            onClick={() =>
              toast.success(
                t(
                  'Terima kasih! Laporan masalah overlay telah dikirim ke tim pengembang.',
                ),
              )
            }
            className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs px-5 h-9 rounded-lg font-semibold shrink-0 cursor-pointer self-start sm:self-auto"
          >
            {t('Report')}
          </Button>
        </div>

        <div className="pt-2 border-t border-border/40 space-y-4">
          {/* Toggle Overlay Lock */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 py-2">
            <div className="text-xs font-semibold text-foreground">
              {t('Toggle Overlay Lock')}
            </div>
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              {isEditingOverlayKeybind ? (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <Input
                    type="text"
                    value={tempOverlayKeybind}
                    onChange={(e) =>
                      setTempOverlayKeybind(e.target.value.toUpperCase())
                    }
                    className="h-8 w-28 sm:w-32 text-xs font-mono bg-muted/40 border-primary text-foreground text-center"
                    autoFocus
                    placeholder="Tekan shortcut..."
                  />
                  <Button
                    size="sm"
                    className="h-8 px-3 text-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                    onClick={() => {
                      if (tempOverlayKeybind.trim()) {
                        updateOverlay({
                          overlayLockKeybind: tempOverlayKeybind.trim(),
                        });
                      }
                      setIsEditingOverlayKeybind(false);
                      toast.success(t('Shortcut lock overlay diperbarui!'));
                    }}
                  >
                    {t('Simpan')}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="px-3 py-1.5 rounded-lg bg-[#2b2d31] border border-border/70 text-xs font-mono font-bold text-foreground tracking-wider">
                    {overlay.overlayLockKeybind}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setTempOverlayKeybind(overlay.overlayLockKeybind);
                      setIsEditingOverlayKeybind(true);
                    }}
                    className="h-8 px-3 text-xs bg-[#2b2d31] hover:bg-[#35373c] text-foreground font-semibold rounded-lg cursor-pointer"
                  >
                    {t('Edit Keybind')}
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Enable overlay clickable regions */}
          <div className="flex items-center justify-between gap-4 py-2">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Enable overlay clickable regions')}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {t(
                  'Allows areas of the overlay (ie notifications) to be clickable while the overlay is locked.',
                )}
              </div>
            </div>
            <Switch
              checked={overlay.enableClickableRegions}
              onCheckedChange={(checked) => {
                updateOverlay({ enableClickableRegions: checked });
                toast.success(
                  checked
                    ? t('Clickable regions overlay aktif')
                    : t('Clickable regions overlay nonaktif'),
                );
              }}
            />
          </div>
        </div>
      </div>

      {/* SUB-SECTION 2: WIDGETS */}
      <div id="overlay-widgets" className="scroll-mt-6 space-y-4 pt-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Widgets')}
          </h2>
          <div className="text-xs text-muted-foreground mt-1">
            {t('Choose what shows up in your overlay.')}
          </div>
        </div>

        {/* 7 Switches */}
        <div className="space-y-4">
          {[
            {
              id: 'voice',
              key: 'widgetVoice' as const,
              label: t('Voice'),
              desc: t("Who's talking in your call"),
            },
            {
              id: 'quick-actions',
              key: 'widgetQuickActions' as const,
              label: t('Quick Actions'),
              desc: t('Mute, deafen and more'),
            },
            {
              id: 'notifications',
              key: 'widgetNotifications' as const,
              label: t('Notifications'),
              desc: t('Messages, calls and invites'),
            },
            {
              id: 'chat',
              key: 'widgetChat' as const,
              label: t('Chat'),
              desc: t('Chat without leaving your game'),
            },
            {
              id: 'activity',
              key: 'widgetActivity' as const,
              label: t('Activity'),
              desc: t('What friends are playing'),
            },
            {
              id: 'video',
              key: 'widgetVideo' as const,
              label: t('Video'),
              desc: t('Cameras in your call'),
            },
            {
              id: 'streams',
              key: 'widgetStreams' as const,
              label: t('Streams'),
              desc: t('Streams in your call'),
            },
          ].map((w, idx) => (
            <div
              key={w.id}
              className={cn(
                'flex items-center justify-between gap-4 py-2',
                idx < 6 && 'border-b border-border/40',
              )}
            >
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-foreground">
                  {w.label}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {w.desc}
                </div>
              </div>
              <Switch
                checked={overlay[w.key]}
                onCheckedChange={(checked) => {
                  updateOverlay({ [w.key]: checked });
                  toast.success(
                    checked
                      ? t(`Widget ${w.label} diaktifkan`)
                      : t(`Widget ${w.label} dinonaktifkan`),
                  );
                }}
              />
            </div>
          ))}
        </div>

        {/* Reset Default Layout Row */}
        <div className="flex items-center justify-between pt-4 border-t border-border/40">
          <span className="text-xs font-semibold text-foreground">
            {t('Reset Default Layout')}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleResetOverlayWidgets}
            className="bg-[#2b2d31] hover:bg-[#35373c] text-foreground text-xs px-5 h-9 rounded-lg font-semibold cursor-pointer"
          >
            {t('Reset')}
          </Button>
        </div>
      </div>

      {/* SUB-SECTION 3: VOICE WIDGET */}
      <OverlayVoiceWidgetSection
        overlayAvatarSize={overlay.overlayAvatarSize}
        setOverlayAvatarSize={(val) => updateOverlay({ overlayAvatarSize: val })}
        overlayDisplayNames={overlay.overlayDisplayNames}
        setOverlayDisplayNames={(val) =>
          updateOverlay({ overlayDisplayNames: val })
        }
        overlayDisplayUsers={overlay.overlayDisplayUsers}
        setOverlayDisplayUsers={(val) =>
          updateOverlay({ overlayDisplayUsers: val })
        }
        isVoiceWidgetPinned={overlay.isVoiceWidgetPinned}
        setIsVoiceWidgetPinned={(val) =>
          updateOverlay({
            isVoiceWidgetPinned:
              typeof val === 'function'
                ? val(overlay.isVoiceWidgetPinned)
                : val,
          })
        }
        t={t}
        currentUser={currentUser}
        currentUserName={currentUserName}
      />

      {/* SUB-SECTION 4: NOTIFICATIONS */}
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
                <div className="text-[11px] text-muted-foreground">
                  {n.desc}
                </div>
              </div>
              <Switch
                checked={overlay[n.key]}
                onCheckedChange={(checked) => {
                  updateOverlay({ [n.key]: checked });
                  toast.success(
                    checked
                      ? t(`Notifikasi overlay ${n.label} diaktifkan`)
                      : t(`Notifikasi overlay ${n.label} dinonaktifkan`),
                  );
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
