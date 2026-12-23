import { Bell } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
} from '@/shared/ui/dropdown-menu';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export interface ChannelNotificationSettings {
  isMuted?: boolean;
  level?: 'default' | 'all' | 'mentions' | 'nothing';
  mutedUntil?: string | null;
}

export interface ChannelNotificationDropdownProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  channelNotification: ChannelNotificationSettings;
  onUpdateNotification: (
    level?: 'default' | 'all' | 'mentions' | 'nothing',
    isMuted?: boolean,
    duration?: string | null,
  ) => void;
}

export interface ChannelNotificationPanelProps {
  channelNotification: ChannelNotificationSettings;
  onUpdateNotification: (
    level?: 'default' | 'all' | 'mentions' | 'nothing',
    isMuted?: boolean,
    duration?: string | null,
  ) => void;
}

const MUTE_DURATIONS: Array<{ label: string; duration: string | null }> = [
  { label: 'Until I turn it back on', duration: null },
  { label: 'For 15 minutes', duration: '15m' },
  { label: 'For 1 Hour', duration: '1h' },
  { label: 'For 3 Hours', duration: '3h' },
  { label: 'For 8 Hours', duration: '8h' },
  { label: 'For 24 Hours', duration: '24h' },
];

const NOTIFICATION_LEVELS: Array<{
  key: 'default' | 'all' | 'mentions' | 'nothing';
  title: string;
  subtitle?: string;
}> = [
  { key: 'default', title: 'Use Category Default', subtitle: 'All Messages' },
  { key: 'all', title: 'All Messages' },
  { key: 'mentions', title: 'Only @mentions' },
  { key: 'nothing', title: 'Nothing' },
];

export function ChannelNotificationDropdown({
  open,
  onOpenChange,
  channelNotification,
  onUpdateNotification,
}: ChannelNotificationDropdownProps) {
  const { t } = useTranslation();

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'size-8 transition-colors cursor-pointer',
            channelNotification.isMuted
              ? 'text-destructive-text hover:text-destructive-text'
              : open
                ? 'text-foreground bg-accent'
                : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
          )}
          title={channelNotification.isMuted ? t('Channel Muted') : t('Notification Settings')}
        >
          <Bell className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="w-[260px] bg-background border border-border text-foreground rounded-2xl p-0 shadow-2xl z-50 overflow-hidden"
      >
        <ChannelNotificationPanel
          channelNotification={channelNotification}
          onUpdateNotification={onUpdateNotification}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ChannelNotificationPanel({
  channelNotification,
  onUpdateNotification,
}: ChannelNotificationPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border/50 bg-muted/30 p-3.5 pr-10">
        <Bell className="size-4 text-muted-foreground" />
        <span className="text-sm font-bold text-foreground">{t('Notifikasi')}</span>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3.5 custom-scrollbar">
        <section className="space-y-2">
          <h4 className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground">
            {channelNotification.isMuted ? t('Saluran Dibisukan') : t('Bisukan Channel')}
          </h4>
          {channelNotification.isMuted ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onUpdateNotification(undefined, false, null)}
              className="text-success-text"
            >
              {t('Bunyikan Saluran (Unmute)')}
            </Button>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {MUTE_DURATIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onUpdateNotification(undefined, true, item.duration)}
                  className="rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent hover:text-accent-foreground cursor-pointer"
                >
                  {t(item.label)}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-1">
          <h4 className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t('Level Notifikasi')}
          </h4>
          {NOTIFICATION_LEVELS.map((opt) => {
            const isSelected = (channelNotification.level || 'default') === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onUpdateNotification(opt.key)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-accent transition-colors text-left cursor-pointer group"
              >
                <div>
                  <span className="text-xs font-bold text-foreground block">{t(opt.title)}</span>
                  {opt.subtitle && (
                    <span className="text-xss text-muted-foreground block">
                      {t(opt.subtitle)}
                    </span>
                  )}
                </div>

                <div
                  className={cn(
                    'size-4 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border group-hover:border-foreground/60',
                  )}
                >
                  {isSelected && <div className="size-1.5 rounded-full bg-primary-foreground" />}
                </div>
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
