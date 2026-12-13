import { Bell, X } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import type { OverlayNotificationItem } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayNotificationStackProps {
  notifications: OverlayNotificationItem[];
  clickableLocked: boolean;
  isUnlocked: boolean;
  onSelectChannel?: (channelId: string) => void;
  onDismiss: (id: string) => void;
}

export function OverlayNotificationStack({
  notifications,
  clickableLocked,
  isUnlocked,
  onSelectChannel,
  onDismiss,
}: OverlayNotificationStackProps) {
  return (
    <div
      className={cn(
        'fixed top-16 right-4 z-[77] w-72 space-y-2',
        clickableLocked || isUnlocked ? 'pointer-events-auto' : 'pointer-events-none',
      )}
    >
      {notifications.map((n) => (
        <div
          key={n.id}
          data-overlay-region="true"
          onClick={() => {
            if (n.channelId && (clickableLocked || isUnlocked)) {
              onSelectChannel?.(n.channelId);
              onDismiss(n.id);
            }
          }}
          className={cn(
            'rounded-xl border border-border/80 bg-popover/95 backdrop-blur-md p-3 shadow-xl flex items-start gap-2.5 animate-in slide-in-from-right-4',
            (clickableLocked || isUnlocked) && 'cursor-pointer hover:border-primary/60',
          )}
        >
          <Bell className="size-4 text-primary shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-foreground truncate">{n.title}</div>
            <div className="text-2xs text-muted-foreground line-clamp-2">{n.body}</div>
          </div>
          {(clickableLocked || isUnlocked) && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss(n.id);
              }}
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
