import { ExternalLink, Maximize } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { useTranslation } from '@/core/i18n/index';

export interface CallControlsBarSideButtonsProps {
  onTogglePiP: () => void;
  onToggleFullscreen: () => void;
}

export function CallControlsBarSideButtons({
  onTogglePiP,
  onToggleFullscreen,
}: CallControlsBarSideButtonsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-end gap-1 sm:gap-1.5">
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onTogglePiP}
              className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
              title={t('Popout (Picture-in-Picture)')}
            >
              <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-semibold">
            {t('Popout (Picture-in-Picture)')}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
              title={t('Layar Penuh')}
            >
              <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-semibold">
            {t('Layar Penuh')}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
