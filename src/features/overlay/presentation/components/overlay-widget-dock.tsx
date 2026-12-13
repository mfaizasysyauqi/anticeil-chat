import {
  Activity,
  Headphones,
  Lock,
  MessageSquare,
  Mic,
  MonitorUp,
  Settings,
  Video,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import type { OverlaySettings } from '@/shared/api/user-settings/user-settings-api';

interface OverlayWidgetDockProps {
  overlay: OverlaySettings;
  openWidgets: Record<string, boolean>;
  onToggleWidget: (id: string) => void;
  opacity: number;
  isDesktop: boolean;
  onUpdateOverlay: (patch: Partial<OverlaySettings>) => void;
  onOpenSettings: () => void;
  onLock: () => void;
}

export function OverlayWidgetDock({
  overlay,
  openWidgets,
  onToggleWidget,
  opacity,
  isDesktop,
  onUpdateOverlay,
  onOpenSettings,
  onLock,
}: OverlayWidgetDockProps) {
  const { t } = useTranslation();

  const widgets = [
    {
      id: 'voice',
      label: t('Voice'),
      icon: Headphones,
      enabled: overlay.widgetVoice,
    },
    {
      id: 'quickActions',
      label: t('Quick Actions'),
      icon: Mic,
      enabled: overlay.widgetQuickActions,
    },
    {
      id: 'chat',
      label: t('Chat'),
      icon: MessageSquare,
      enabled: overlay.widgetChat,
    },
    {
      id: 'activity',
      label: t('Activity'),
      icon: Activity,
      enabled: overlay.widgetActivity,
    },
    {
      id: 'video',
      label: t('Video'),
      icon: Video,
      enabled: overlay.widgetVideo,
    },
    {
      id: 'streams',
      label: t('Streams'),
      icon: MonitorUp,
      enabled: overlay.widgetStreams,
    },
  ].filter((widget) => widget.enabled);

  return (
    <div
      data-overlay-region="true"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[76] flex items-center gap-1.5 rounded-2xl border border-border bg-popover/95 px-2 py-1.5 shadow-2xl backdrop-blur-md"
    >
      <div className="hidden sm:flex items-center gap-1.5 px-1.5">
        <span className="size-2 rounded-full bg-primary" />
        <span className="text-2xs font-bold label-caps text-foreground">
          {overlay.enableLegacyOverlay && !overlay.enableOverlay
            ? t('Legacy Overlay')
            : t('Aplikasi Overlay')}
        </span>
      </div>

      <div className="w-px h-6 bg-border/70 mx-0.5" />

      {widgets.length === 0 ? (
        <span className="px-2 text-2xs text-muted-foreground">
          {t('Aktifkan widget di Pengaturan Overlay')}
        </span>
      ) : (
        widgets.map((widget) => {
          const Icon = widget.icon;
          const isOpen = Boolean(openWidgets[widget.id]);
          return (
            <button
              key={widget.id}
              type="button"
              onClick={() => onToggleWidget(widget.id)}
              title={widget.label}
              aria-pressed={isOpen}
              className={cn(
                'size-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer',
                isOpen
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4" />
            </button>
          );
        })
      )}

      <button
        type="button"
        onClick={onOpenSettings}
        title={t('Buka Pengaturan Overlay')}
        className="size-8 rounded-xl flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
      >
        <Settings className="size-4" />
      </button>

      <div className="w-px h-6 bg-border/70 mx-0.5" />

      <div className="hidden md:flex items-center gap-1.5 px-1">
        <span className="text-2xs text-muted-foreground">{opacity}%</span>
        <input
          type="range"
          min={55}
          max={100}
          value={opacity}
          onChange={(event) => onUpdateOverlay({ overlayOpacity: Number(event.target.value) })}
          className="w-16 accent-primary cursor-pointer"
          aria-label={t('Transparansi Overlay')}
        />
      </div>

      {isDesktop && (
        <button
          type="button"
          onClick={() => onUpdateOverlay({ alwaysOnTopDesktop: !overlay.alwaysOnTopDesktop })}
          title={t('Always on Top')}
          className={cn(
            'hidden sm:flex h-8 px-2 items-center justify-center rounded-xl text-2xs font-semibold transition-colors cursor-pointer',
            overlay.alwaysOnTopDesktop
              ? 'bg-primary/15 text-primary'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          {t('Always on Top')}
        </button>
      )}

      <button
        type="button"
        onClick={onLock}
        title={t('Toggle Overlay Lock')}
        className="h-8 px-2.5 rounded-xl flex items-center gap-1.5 bg-muted text-foreground hover:bg-accent text-2xs font-bold transition-colors cursor-pointer"
      >
        <Lock className="size-3.5" />
        <span className="hidden sm:inline">{overlay.overlayLockKeybind}</span>
      </button>
    </div>
  );
}
