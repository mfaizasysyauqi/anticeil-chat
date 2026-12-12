import { Mic, MicOff, Video, VideoOff, ChevronDown } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import type { StageControlDockProps } from '@/features/voice/presentation/components/stage/stage-control-dock-types';

export type StageControlDockAvPillProps = Pick<
  StageControlDockProps,
  'isMuted' | 'isVideoOff' | 'handleToggleMute' | 'handleStageToggleVideo'
>;

export function StageControlDockAvPill({
  isMuted,
  isVideoOff,
  handleToggleMute,
  handleStageToggleVideo,
}: StageControlDockAvPillProps) {
  const { t } = useTranslation();

  return (
    <div className={VOICE_BOTTOM_BAR_STYLES.PILL}>
      {/* Mic Toggle */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleToggleMute}
            className={cn(
              VOICE_BOTTOM_BAR_STYLES.BUTTON_TOGGLE,
              isMuted ? 'text-destructive-text hover:bg-destructive/10' : 'text-foreground hover:bg-muted/60',
            )}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {isMuted ? t('Nyalakan Mikrofon') : t('Bisukan Mikrofon')}
        </TooltipContent>
      </Tooltip>

      {/* Video Toggle */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleStageToggleVideo}
            className={cn(
              VOICE_BOTTOM_BAR_STYLES.BUTTON_TOGGLE,
              isVideoOff ? 'text-destructive-text hover:bg-destructive/10' : 'text-foreground hover:bg-muted/60',
            )}
          >
            {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {!isVideoOff ? t('Matikan Kamera') : t('Nyalakan Kamera')}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
