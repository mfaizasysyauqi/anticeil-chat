import { Podcast, Mic, Users, Hand, MessageSquare } from 'lucide-react';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export interface StageTopBarProps {
  stageStatus: 'waiting' | 'live';
  stageTopic: string;
  channelName: string;
  activeSpeakingCount: number;
  audienceCount: number;
  maxStageAudience: number;
  isHandRaised: boolean;
  isChatOpen: boolean;
  onToggleHandRaise: () => void;
  onToggleChat?: () => void;
}

export function StageTopBar({
  stageStatus,
  stageTopic,
  channelName,
  activeSpeakingCount,
  audienceCount,
  maxStageAudience,
  isHandRaised,
  isChatOpen,
  onToggleHandRaise,
  onToggleChat,
}: StageTopBarProps) {
  const { t } = useTranslation();
  return (
    <div className={cn('h-12 border-b border-border flex items-center justify-between shrink-0 bg-background select-none z-10', CHANNEL_HORIZONTAL_PADDING)}>
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-1.5 text-sm font-bold text-foreground truncate">
          <Podcast className="w-4 h-4 text-primary shrink-0" />
          <span className="truncate">{stageStatus === 'live' ? stageTopic : channelName}</span>
        </div>

        <div className="h-4 w-px bg-border hidden sm:block" />

        <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Mic className="w-3.5 h-3.5 text-success-text" />
            <span>
              {activeSpeakingCount > 0
                ? t('{{count}} sedang berbicara', { count: activeSpeakingCount })
                : t('0 sedang berbicara')}
            </span>
          </div>
          <div className="flex items-center gap-1 font-mono">
            <Users className="w-3.5 h-3.5 text-muted-foreground/60" />
            <span>{t('{{count}}/{{max}} pendengar', { count: audienceCount, max: maxStageAudience })}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onToggleHandRaise}
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer',
                isHandRaised
                  ? 'bg-warning/20 text-warning-text'
                  : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <Hand className="w-4 h-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {isHandRaised ? t('Turunkan Tangan') : t('Request to Speak')}
          </TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onToggleChat}
              className={cn(
                'w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer',
                isChatOpen
                  ? 'bg-primary/20 text-primary'
                  : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
              )}
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {t('Buka Chat Saluran')}
          </TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
