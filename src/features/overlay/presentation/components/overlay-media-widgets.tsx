import { MonitorUp, Video } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type { LiveCallParticipantInfo, OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayMediaWidgetProps {
  opacity: number;
  position: OverlayWidgetPosition;
  participants: LiveCallParticipantInfo[];
  onReturnToCall?: () => void;
  onCloseOverlay: () => void;
  onPositionCommit: (widgetId: string, pos: OverlayWidgetPosition) => void;
}

export function OverlayVideoWidget({
  opacity,
  position,
  participants,
  onReturnToCall,
  onCloseOverlay,
  onPositionCommit,
}: OverlayMediaWidgetProps) {
  const { t } = useTranslation();

  return (
    <DraggableWidgetCard
      widgetId="video"
      title={t('Video')}
      icon={<Video className="w-3.5 h-3.5 text-accent-cyan-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_SM}
    >
      {participants.length > 0 ? (
        <div className="space-y-2">
          {participants.map((p, idx) => (
            <div
              key={p.userId || p.socketId || idx}
              className="flex items-center justify-between text-xs bg-muted/40 rounded-lg px-2.5 py-1.5"
            >
              <DisplayNameText name={p.userName || t('Peserta')} userId={p.userId} className="truncate font-medium" />
              <span className="text-xss text-accent-cyan-text font-bold">{t('CAM ON')}</span>
            </div>
          ))}
          {onReturnToCall && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                onCloseOverlay();
                onReturnToCall();
              }}
              className="w-full h-7 text-2xs cursor-pointer"
            >
              {t('Buka Panggung Video')}
            </Button>
          )}
        </div>
      ) : (
        <div className="text-xs text-muted-foreground text-center py-2">
          {t('Tidak ada kamera aktif saat ini.')}
        </div>
      )}
    </DraggableWidgetCard>
  );
}

export function OverlayStreamsWidget({
  opacity,
  position,
  participants,
  onReturnToCall,
  onCloseOverlay,
  onPositionCommit,
}: OverlayMediaWidgetProps) {
  const { t } = useTranslation();

  return (
    <DraggableWidgetCard
      widgetId="streams"
      title={t('Streams')}
      icon={<MonitorUp className="w-3.5 h-3.5 text-accent-purple-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_SM}
    >
      {participants.length > 0 ? (
        <div className="space-y-2">
          {participants.map((p, idx) => (
            <div
              key={p.userId || p.socketId || idx}
              className="flex items-center justify-between text-xs bg-muted/40 rounded-lg px-2.5 py-1.5"
            >
              <DisplayNameText name={p.userName || t('Streamer')} userId={p.userId} className="truncate font-medium" />
              <span className="text-xss text-destructive-text font-extrabold uppercase">{t('LIVE')}</span>
            </div>
          ))}
          {onReturnToCall && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                onCloseOverlay();
                onReturnToCall();
              }}
              className="w-full h-7 text-2xs cursor-pointer"
            >
              {t('Tonton Stream')}
            </Button>
          )}
        </div>
      ) : (
        <div className="text-xs text-muted-foreground text-center py-2">
          {t('Tidak ada screen share aktif.')}
        </div>
      )}
    </DraggableWidgetCard>
  );
}
