import { UserPlus } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';

export function StageControlDockInviteButton() {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-start">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              if (navigator.clipboard) {
                navigator.clipboard.writeText(window.location.href);
              }
              toast.success(t('Link panggung disalin ke clipboard!'));
            }}
            className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
            title={t('Undang Teman ke Stage')}
          >
            <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-semibold">
          {t('Undang Teman ke Stage')}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
