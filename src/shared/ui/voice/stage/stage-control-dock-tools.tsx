import { Monitor, MonitorOff, Music, Users, Hand } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { CallRecordButton } from '@/shared/ui/voice/call-record-controls';
import type { StageControlDockProps } from '@/shared/ui/voice/stage/stage-control-dock-types.ts';

export type StageControlDockToolsProps = Pick<
  StageControlDockProps,
  | 'isScreenSharing'
  | 'isMusicPlaying'
  | 'isHandRaised'
  | 'userRole'
  | 'channel'
  | 'currentUser'
  | 'socket'
  | 'setUserRole'
  | 'handleToggleScreenShare'
  | 'toggleMusic'
  | 'handleToggleHandRaise'
  | 'canRecord'
  | 'isRecording'
  | 'recordingSeconds'
  | 'onToggleRecording'
>;

export function StageControlDockTools({
  isScreenSharing,
  isMusicPlaying,
  isHandRaised,
  userRole,
  channel,
  currentUser,
  socket,
  setUserRole,
  handleToggleScreenShare,
  toggleMusic,
  handleToggleHandRaise,
  canRecord = false,
  isRecording = false,
  recordingSeconds = 0,
  onToggleRecording,
}: StageControlDockToolsProps) {
  const { t } = useTranslation();

  return (
    <>
      {/* Share Screen (matches Voice Channel) */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleToggleScreenShare}
            className={cn(
              VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON,
              'hidden md:flex',
              isScreenSharing
                ? 'bg-primary/20 text-primary hover:bg-primary/30'
                : 'text-foreground hover:bg-muted/60',
            )}
          >
            {isScreenSharing ? <MonitorOff className="size-5" /> : <Monitor className="size-5" />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {isScreenSharing ? t('Hentikan Berbagi Layar') : t('Bagikan Layar')}
        </TooltipContent>
      </Tooltip>

      {onToggleRecording && (
        <CallRecordButton
          canRecord={canRecord}
          isRecording={isRecording}
          recordingSeconds={recordingSeconds}
          onClick={onToggleRecording}
        />
      )}

      {/* Ambient Music Button (matches Voice Channel active state) */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={toggleMusic}
            className={cn(
              VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON,
              'hidden md:flex',
              isMusicPlaying
                ? 'bg-primary/20 text-primary hover:bg-primary/30'
                : 'text-foreground hover:bg-muted/60',
            )}
          >
            <Music className="size-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {isMusicPlaying ? t('Mute Music') : t('Unmute Music')}
        </TooltipContent>
      </Tooltip>

      {/* Leave the Stage / Raise Hand */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              if (userRole === 'speaker' || userRole === 'moderator') {
                toast.info(t('Anda turun dari panggung ke audiens'));
                setUserRole('audience');
                socket?.emit('COMMUNITY_STAGE_EVENT', {
                  channelId: channel.id,
                  action: 'STAGE_SPEAKER_DEMOTE',
                  userId: currentUser?.id,
                });
              } else {
                handleToggleHandRaise();
              }
            }}
            className={cn(
              VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON,
              'hidden sm:flex',
              userRole === 'audience' && isHandRaised
                ? 'bg-primary/20 text-primary hover:bg-primary/30'
                : 'text-foreground hover:bg-muted/60',
            )}
          >
            {userRole === 'moderator' || userRole === 'speaker' ? (
              <Users className="size-5" />
            ) : (
              <Hand className="size-5" />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {userRole === 'moderator' || userRole === 'speaker'
            ? t('Leave the Stage')
            : isHandRaised
            ? t('Batal Angkat Tangan')
            : t('Request to Speak')}
        </TooltipContent>
      </Tooltip>
    </>
  );
}
