import { useEffect, useRef } from 'react';
import { MonitorUp, Video } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type {
  LiveCallParticipantInfo,
  OverlayWidgetPosition,
} from '@/features/overlay/presentation/components/overlay-hud-types';
import {
  useCallMediaEntries,
  useCallMediaFrames,
  type CallMediaEntry,
} from '@/shared/hooks/call-media-registry';
import { useLocalRecorder } from '@/features/overlay/presentation/hooks/use-local-recorder';
import { useGameCapture } from '@/features/overlay/presentation/hooks/use-game-capture';
import { useGameRecorder } from '@/features/overlay/presentation/hooks/use-game-recorder';

function MediaPreview({ entry }: { entry: CallMediaEntry }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const element = videoRef.current;
    if (!element) return;
    if (element.srcObject !== entry.stream) {
      element.srcObject = entry.stream;
      element.play().catch(() => {});
    }
  }, [entry.stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      muted
      playsInline
      className="w-full h-24 rounded-lg bg-black object-contain"
    />
  );
}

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
  const cameraEntries = useCallMediaEntries().filter((entry) => entry.kind === 'camera');
  const cameraFrames = useCallMediaFrames().filter((frame) => frame.kind === 'camera');
  const { frame: gameFrame, processName: gameProcessName } = useGameCapture({
    enabled: true,
  });
  const gameRecorder = useGameRecorder(gameProcessName);

  const handleToggleGameRecord = () => {
    if (gameRecorder.isRecording) {
      gameRecorder.stop().catch(() => {});
      return;
    }
    gameRecorder.start().catch(() => {});
  };

  return (
    <DraggableWidgetCard
      widgetId="video"
      title={t('Video')}
      icon={<Video className="size-3.5 text-accent-cyan-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_SM}
    >
      {gameFrame || participants.length > 0 || cameraEntries.length > 0 || cameraFrames.length > 0 ? (
        <div className="space-y-2">
          {gameFrame && (
            <div className="space-y-1">
              <img
                src={`data:image/jpeg;base64,${gameFrame.jpegBase64}`}
                alt={gameFrame.windowTitle}
                className="w-full h-24 rounded-lg bg-black object-contain"
              />
              <div className="text-2xs text-muted-foreground truncate" title={gameFrame.windowTitle}>
                {t('Tangkapan Game')}: {gameFrame.processName}
              </div>
              <Button
                type="button"
                size="sm"
                variant={gameRecorder.isRecording ? 'destructive' : 'secondary'}
                onClick={handleToggleGameRecord}
                className="w-full h-7 text-2xs cursor-pointer"
              >
                {gameRecorder.isRecording ? t('Stop Rekaman') : t('Rekam Game ke Lokal')}
              </Button>
              {gameRecorder.savedPath && (
                <div className="text-2xs text-muted-foreground truncate" title={gameRecorder.savedPath}>
                  {gameRecorder.savedPath}
                </div>
              )}
            </div>
          )}
          {cameraEntries.map((entry) => (
            <div key={entry.id} className="space-y-1">
              <MediaPreview entry={entry} />
              <div className="text-2xs text-muted-foreground truncate">
                {entry.userName || t('Peserta')}
              </div>
            </div>
          ))}
          {cameraFrames.map((frame) => (
            <div key={frame.id} className="space-y-1">
              <img
                src={frame.dataUrl}
                alt={frame.userName || t('Peserta')}
                className="w-full h-24 rounded-lg bg-black object-contain"
              />
              <div className="text-2xs text-muted-foreground truncate">
                {frame.userName || t('Peserta')}
              </div>
            </div>
          ))}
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
  const screenEntries = useCallMediaEntries().filter((entry) => entry.kind === 'screen');
  const screenFrames = useCallMediaFrames().filter((frame) => frame.kind === 'screen');
  const { isRecording, savedPath, start, stop } = useLocalRecorder();
  const recordable =
    screenEntries.find((entry) => entry.isLocal) || screenEntries[0] || null;

  return (
    <DraggableWidgetCard
      widgetId="streams"
      title={t('Streams')}
      icon={<MonitorUp className="size-3.5 text-accent-purple-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_SM}
    >
      {participants.length > 0 || screenEntries.length > 0 || screenFrames.length > 0 ? (
        <div className="space-y-2">
          {screenEntries.map((entry) => (
            <div key={entry.id} className="space-y-1">
              <MediaPreview entry={entry} />
              <div className="text-2xs text-muted-foreground truncate">
                {entry.userName || t('Streamer')}
              </div>
            </div>
          ))}
          {screenFrames.map((frame) => (
            <div key={frame.id} className="space-y-1">
              <img
                src={frame.dataUrl}
                alt={frame.userName || t('Streamer')}
                className="w-full h-24 rounded-lg bg-black object-contain"
              />
              <div className="text-2xs text-muted-foreground truncate">
                {frame.userName || t('Streamer')}
              </div>
            </div>
          ))}
          {participants.map((p, idx) => (
            <div
              key={p.userId || p.socketId || idx}
              className="flex items-center justify-between text-xs bg-muted/40 rounded-lg px-2.5 py-1.5"
            >
              <DisplayNameText name={p.userName || t('Streamer')} userId={p.userId} className="truncate font-medium" />
              <span className="text-xss text-destructive-text font-extrabold label-caps">{t('LIVE')}</span>
            </div>
          ))}
          {recordable && (
            <>
              <Button
                type="button"
                size="sm"
                variant={isRecording ? 'destructive' : 'secondary'}
                onClick={() => (isRecording ? stop() : start(recordable.stream))}
                className="w-full h-7 text-2xs cursor-pointer"
              >
                {isRecording ? t('Stop Rekaman') : t('Rekam Layar ke Lokal')}
              </Button>
              {isRecording && (
                <div className="text-2xs text-destructive-text flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-destructive animate-pulse" />
                  {t('Merekam... potongan tersimpan otomatis ke komputer Anda.')}
                </div>
              )}
              {savedPath && (
                <div className="text-2xs text-muted-foreground truncate" title={savedPath}>
                  {savedPath}
                </div>
              )}
            </>
          )}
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
