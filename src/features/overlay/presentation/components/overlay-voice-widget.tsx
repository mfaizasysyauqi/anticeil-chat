import { Headphones, MicOff, Pin, PinOff, Unlock } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { OverlaySettings } from '@/features/user-settings/data/datasources/user-settings-api';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { DraggableWidgetCard } from '@/features/overlay/presentation/components/draggable-widget-card';
import type { LiveCallParticipantInfo, OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface OverlayVoiceWidgetProps {
  overlay: OverlaySettings;
  opacity: number;
  position: OverlayWidgetPosition;
  isUnlocked: boolean;
  clickableLocked: boolean;
  activeCallChannelId: string | null;
  activeCallChannel: ColonyChannel | null;
  participants: LiveCallParticipantInfo[];
  onPositionCommit: (widgetId: string, pos: OverlayWidgetPosition) => void;
  onTogglePin: () => void;
  onUnlock: () => void;
}

export function OverlayVoiceWidget({
  overlay,
  opacity,
  position,
  isUnlocked,
  clickableLocked,
  activeCallChannelId,
  activeCallChannel,
  participants,
  onPositionCommit,
  onTogglePin,
  onUnlock,
}: OverlayVoiceWidgetProps) {
  const { t } = useTranslation();

  return (
    <DraggableWidgetCard
      widgetId="voice"
      title={activeCallChannel?.name || t('Voice Widget')}
      icon={<Headphones className="w-3.5 h-3.5 text-success-text shrink-0" />}
      position={position}
      opacity={opacity}
      lockedMode={!isUnlocked}
      clickableWhenLocked={clickableLocked}
      onPositionCommit={onPositionCommit}
      className={LAYOUT_SIZES.OVERLAY_CARD_SM}
      headerActions={
        (isUnlocked || clickableLocked) && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onTogglePin}
              className={cn(
                'h-5 w-5 rounded flex items-center justify-center transition-colors cursor-pointer',
                overlay.isVoiceWidgetPinned
                  ? 'bg-primary/20 text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              title={overlay.isVoiceWidgetPinned ? t('Pinned') : t('Unpinned')}
            >
              {overlay.isVoiceWidgetPinned ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
            </button>
            {!isUnlocked && (
              <button
                type="button"
                onClick={onUnlock}
                className="h-5 w-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                title={t('Buka Pengaturan Overlay')}
              >
                <Unlock className="w-3 h-3" />
              </button>
            )}
          </div>
        )
      }
    >
      {activeCallChannelId && participants.length > 0 ? (
        <div className="space-y-2">
          {participants.map((p, idx) => {
            const name = p.userName || t('Anggota');
            const showName =
              overlay.overlayDisplayNames === 'Always' ||
              (overlay.overlayDisplayNames === 'Only While Speaking' && Boolean(p.isSpeaking));
            return (
              <div key={p.userId || p.socketId || idx} className="flex items-center gap-2">
                <div
                  className={cn(
                    'rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0 border border-border/70',
                    overlay.overlayAvatarSize === 'Large' ? 'size-8' : 'size-6',
                    p.isSpeaking && 'ring-2 ring-success',
                  )}
                >
                  {p.userAvatar ? (
                    <img src={p.userAvatar} alt={name} className="size-full object-cover" />
                  ) : (
                    <span className="text-2xs font-bold text-foreground">
                      {name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                {showName && (
                  <DisplayNameText
                    name={name}
                    userId={p.userId}
                    className={cn(
                      'text-xs truncate flex-1',
                      p.isSpeaking ? 'font-bold text-success-text' : 'font-medium text-foreground/90',
                    )}
                  />
                )}
                {p.hasAudio === false && (
                  <MicOff className="w-3.5 h-3.5 text-destructive-text shrink-0 ml-auto" />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2 py-1 text-center">
          <div className="text-xs text-muted-foreground">
            {t('Belum terhubung ke panggilan suara aktif.')}
          </div>
        </div>
      )}
    </DraggableWidgetCard>
  );
}
