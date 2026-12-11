import { PhoneOff, ChevronDown, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useTranslation } from '@/core/i18n/index';
import type { StageControlDockProps } from '@/features/voice/presentation/components/stage/stage-control-dock-types';

export type StageControlDockDisconnectProps = Pick<
  StageControlDockProps,
  'stageStatus' | 'userRole' | 'setIsEndStageModalOpen' | 'onDisconnect'
>;

export function StageControlDockDisconnect({
  stageStatus,
  userRole,
  setIsEndStageModalOpen,
  onDisconnect,
}: StageControlDockDisconnectProps) {
  const { t } = useTranslation();

  return (
    <div className="h-11 rounded-xl bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground shadow-md flex items-center overflow-hidden shrink-0 active:scale-95">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => {
              if (stageStatus === 'live' && (userRole === 'moderator' || userRole === 'speaker')) {
                setIsEndStageModalOpen(true);
              } else {
                onDisconnect?.();
              }
            }}
            className="h-11 px-3.5 sm:px-4 flex items-center justify-center transition-colors cursor-pointer"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs font-bold text-destructive">
          {t('Disconnect Quietly')}
        </TooltipContent>
      </Tooltip>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="h-11 px-2.5 hover:bg-scrim/25 flex items-center justify-center transition-colors cursor-pointer border-l border-destructive-foreground/25"
            aria-label={t('Opsi Putus')}
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          side="top"
          sideOffset={12}
          className="w-56 p-1.5 rounded-xl bg-background border border-border shadow-2xl text-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          <DropdownMenuItem
            onClick={() => setIsEndStageModalOpen(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4 text-destructive" />
            <span>{t('End Stage for Everyone')}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
