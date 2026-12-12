import { Maximize } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useTranslation } from '@/core/i18n/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';

export function StageControlDockFullscreen() {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-end gap-1 sm:gap-1.5">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => {});
              } else {
                document.documentElement.requestFullscreen().catch(() => {});
              }
            }}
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
    </div>
  );
}
