import { Headphones, Mic, MicOff, PhoneOff } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type { OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayQuickActionsWidgetProps {
  opacity: number;
  position: OverlayWidgetPosition;
  isMuted: boolean;
  isDeafened: boolean;
  activeCallChannelId: string | null;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onEndCall?: () => void;
  onPositionCommit: (widgetId: string, pos: OverlayWidgetPosition) => void;
}

export function OverlayQuickActionsWidget({
  opacity,
  position,
  isMuted,
  isDeafened,
  activeCallChannelId,
  onToggleMute,
  onToggleDeafen,
  onEndCall,
  onPositionCommit,
}: OverlayQuickActionsWidgetProps) {
  const { t } = useTranslation();

  return (
    <DraggableWidgetCard
      widgetId="quickActions"
      title={t('Quick Actions')}
      icon={<Mic className="w-3.5 h-3.5 text-primary shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_SM}
    >
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          size="sm"
          variant={isMuted ? 'destructive' : 'secondary'}
          onClick={onToggleMute}
          className="flex-1 h-8 text-xs gap-1.5 cursor-pointer"
        >
          {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          <span>{isMuted ? t('Unmute') : t('Mute')}</span>
        </Button>

        <Button
          type="button"
          size="sm"
          variant={isDeafened ? 'destructive' : 'secondary'}
          onClick={onToggleDeafen}
          className="flex-1 h-8 text-xs gap-1.5 cursor-pointer"
        >
          <Headphones className="w-3.5 h-3.5" />
          <span>{isDeafened ? t('Undeaf') : t('Deaf')}</span>
        </Button>

        {activeCallChannelId && onEndCall && (
          <Button
            type="button"
            size="icon"
            variant="destructive"
            onClick={onEndCall}
            className="h-8 w-8 shrink-0 cursor-pointer"
            title={t('Putus Panggilan')}
          >
            <PhoneOff className="w-3.5 h-3.5" />
          </Button>
        )}
      </div>
    </DraggableWidgetCard>
  );
}
