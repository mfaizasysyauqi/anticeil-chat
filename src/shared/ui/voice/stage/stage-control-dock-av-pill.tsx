import { Mic, MicOff, Video, VideoOff, ChevronDown } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { AudioDeviceMenu } from '@/shared/ui/voice/audio-device-menu.tsx';
import type { StageControlDockProps } from '@/shared/ui/voice/stage/stage-control-dock-types.ts';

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
      {/* Mic Toggle + Input Device Menu (matches Voice Channel) */}
      <div className="h-9 flex items-center rounded-lg overflow-hidden">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={handleToggleMute}
              className={cn(
                'h-9 flex items-center px-2.5 sm:px-3 transition-colors cursor-pointer text-sm font-medium',
                isMuted ? 'hover:bg-destructive/10' : 'hover:bg-muted/60',
              )}
            >
              {isMuted ? (
                <MicOff className="size-5 text-destructive" />
              ) : (
                <Mic className="size-5 text-foreground" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-semibold">
            {isMuted ? t('Nyalakan Mikrofon') : t('Bisukan Mikrofon')}
          </TooltipContent>
        </Tooltip>
        <AudioDeviceMenu
          type="input"
          onOpenFullSettings={() => window.dispatchEvent(new CustomEvent('anticeil_open_voice_settings'))}
        >
          <button
            type="button"
            aria-label={t('Pilih Perangkat Input Audio')}
            className="h-9 px-1 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
          >
            <ChevronDown className="size-4" />
          </button>
        </AudioDeviceMenu>
      </div>

      {/* Video Toggle (matches Voice Channel) */}
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleStageToggleVideo}
            className={cn(
              VOICE_BOTTOM_BAR_STYLES.BUTTON_TOGGLE,
              isVideoOff ? 'hover:bg-destructive/10' : 'hover:bg-muted/60',
            )}
          >
            {isVideoOff ? (
              <VideoOff className="size-5 text-destructive" />
            ) : (
              <Video className="size-5 text-foreground" />
            )}
            <ChevronDown className="size-4 text-muted-foreground" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {!isVideoOff ? t('Matikan Kamera') : t('Nyalakan Kamera')}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
