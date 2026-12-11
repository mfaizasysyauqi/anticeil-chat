import { Mic, MicOff, Monitor } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { CallParticipant } from '@/features/voice/domain/entities/index';
import { RemoteVideoView } from '@/features/voice/presentation/components/video-views';

export interface PiPParticipantsListProps {
  participants: CallParticipant[];
}

export function PiPParticipantsList({ participants }: PiPParticipantsListProps) {
  const { t } = useTranslation();

  return (
    <>
      {participants.map((peer) => (
        <div
          key={peer.socketId}
          className="relative aspect-video w-full rounded-xl bg-card border border-border overflow-hidden flex items-center justify-center shadow-lg group"
        >
          {peer.stream && peer.hasVideo && peer.stream.getVideoTracks().some((t) => t.readyState === 'live') ? (
            <RemoteVideoView stream={peer.stream} isMuted={false} />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1.5">
              <div className="relative">
                <div
                  className={cn(
                    'w-12 h-12 rounded-full flex items-center justify-center transition-all',
                    peer.isSpeaking
                      ? 'ring-2 ring-success ring-offset-2 ring-offset-background'
                      : 'ring-1 ring-border',
                  )}
                >
                  <CommunityAvatar
                    name={peer.userName}
                    imageUrl={peer.userAvatar}
                    size={48}
                    showStatus={false}
                    className="w-full h-full rounded-full"
                  />
                </div>
                {peer.isSpeaking && (
                  <div className="absolute inset-0 rounded-full bg-success/25 blur-lg animate-pulse -z-0" />
                )}
              </div>
            </div>
          )}
          {/* Status Pill Bottom-Left */}
          <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-card/85 backdrop-blur-xs flex items-center gap-1.5 text-xss font-semibold text-foreground border border-border z-10">
            <DisplayNameText name={peer.userName} userId={peer.userId} className="truncate max-w-[120px]" />
            {!peer.hasAudio ? (
              <MicOff className="w-2.5 h-2.5 text-destructive-text" />
            ) : (
              <Mic className="w-2.5 h-2.5 text-success-text" />
            )}
          </div>
          {peer.isScreenSharing && (
            <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-primary text-[9px] font-bold text-primary-foreground flex items-center gap-1 z-10 shadow-xs">
              <Monitor className="w-2.5 h-2.5" /> {t('Share')}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
