import { ExternalLink, Gamepad2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { LiveActivityPresence, RegisteredGame } from '@/features/user-settings/data/datasources/games-apps-api';
import type { VoiceAppDefinition } from '@/features/voice/data/voice-activities';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type { OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayActivityWidgetProps {
  opacity: number;
  position: OverlayWidgetPosition;
  runningAppMeta: VoiceAppDefinition | null;
  liveActivity: LiveActivityPresence | null;
  activeColony?: Colony | null;
  registeredGames: RegisteredGame[];
  onReturnToCall?: () => void;
  onOpenRegisteredGames?: () => void;
  onCloseOverlay: () => void;
  onPositionCommit: (widgetId: string, pos: OverlayWidgetPosition) => void;
}

export function OverlayActivityWidget({
  opacity,
  position,
  runningAppMeta,
  liveActivity,
  activeColony,
  registeredGames,
  onReturnToCall,
  onOpenRegisteredGames,
  onCloseOverlay,
  onPositionCommit,
}: OverlayActivityWidgetProps) {
  const { t } = useTranslation();

  return (
    <DraggableWidgetCard
      widgetId="activity"
      title={t('Activity')}
      icon={<Gamepad2 className="w-3.5 h-3.5 text-warning-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={false}
      clickableWhenLocked
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_MD}
    >
      <div className="space-y-2.5">
        {runningAppMeta || liveActivity ? (
          <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-foreground truncate">
                {runningAppMeta?.title || liveActivity?.title}
              </div>
              <div className="text-2xs text-muted-foreground truncate">
                {runningAppMeta?.tagline || liveActivity?.subtitle || activeColony?.name || t('Sedang berjalan')}
              </div>
            </div>
            {onReturnToCall && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  onCloseOverlay();
                  onReturnToCall();
                }}
                className="h-7 px-2.5 text-2xs shrink-0 cursor-pointer"
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                {t('Buka')}
              </Button>
            )}
          </div>
        ) : registeredGames.length > 0 ? (
          <div className="space-y-1.5">
            {registeredGames.slice(0, 3).map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-muted/40"
              >
                <span className="truncate font-medium">
                  {g.icon || '🎮'} {g.name}
                </span>
                <span className="text-xss text-muted-foreground shrink-0">{g.lastPlayed}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground text-center py-2">
            {t('Belum ada game/aktivitas terdaftar.')}
          </div>
        )}

        {onOpenRegisteredGames && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              onCloseOverlay();
              onOpenRegisteredGames();
            }}
            className="w-full h-7 text-2xs cursor-pointer"
          >
            {t('Kelola Game Terdaftar')}
          </Button>
        )}
      </div>
    </DraggableWidgetCard>
  );
}
