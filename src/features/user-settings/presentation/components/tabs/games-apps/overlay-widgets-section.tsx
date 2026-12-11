import { cn } from '@/shared/utils/index';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { OverlaySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface OverlayWidgetsSectionProps {
  overlay: OverlaySettings;
  updateOverlay: (patch: Partial<OverlaySettings>) => void;
  onReset: () => void;
}

export function OverlayWidgetsSection({
  overlay,
  updateOverlay,
  onReset,
}: OverlayWidgetsSectionProps) {
  const { t } = useTranslation();

  return (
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
              <div className="text-2xs text-muted-foreground">
                {w.desc}
              </div>
            </div>
            <Switch
              checked={overlay[w.key]}
              onCheckedChange={(checked) => {
                updateOverlay({ [w.key]: checked });
                toast.success(
                  checked
                    ? t('Widget {{label}} diaktifkan', { label: w.label })
                    : t('Widget {{label}} dinonaktifkan', { label: w.label }),
                );
              }}
            />
          </div>
        ))}
      </div>

      {/* Reset Default Layout Row */}
      <div className="flex items-center justify-between pt-4 border-t border-border/40">
        <div className="space-y-0.5">
          <span className="text-xs font-semibold text-foreground">
            {t('Reset Default Layout')}
          </span>
          <p className="text-2xs text-muted-foreground">
            {t('Kembalikan posisi widget yang digeser, transparansi, dan visibilitas ke bawaan.')}
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={onReset}
          className="bg-muted hover:bg-accent text-foreground text-xs px-5 h-9 rounded-lg font-semibold cursor-pointer shrink-0"
        >
          {t('Reset')}
        </Button>
      </div>
    </div>
  );
}
