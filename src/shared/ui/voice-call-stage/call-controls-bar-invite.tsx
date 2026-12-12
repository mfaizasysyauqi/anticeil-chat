import { UserPlus } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { useTranslation } from '@/core/i18n/index';

export interface CallControlsBarInviteProps {
  onOpenInvite: () => void;
}

export function CallControlsBarInvite({ onOpenInvite }: CallControlsBarInviteProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-start">
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onOpenInvite}
              className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
            >
              <UserPlus className="w-5 h-5" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs font-semibold">
            {t('Undang Teman ke Panggilan')}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}
