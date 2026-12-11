import { Sparkles, PanelLeftOpen } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { CountBadge } from '@/shared/ui/badge';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { AnticeilAppIcon } from '@/features/user-settings/utils/app-icon-definitions';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';

export interface MiniRailTopButtonsProps {
  currentAppIcon: string;
  isDirectMessagesActive: boolean;
  mainUnread: string | number | null;
  handleSelect: (serverId: string) => void;
  isAiCurrentlyActive: boolean;
  onSelectAiCenter?: () => void;
  isSidebarCollapsed?: boolean;
  onToggleCollapseSidebar?: () => void;
}

export function MiniRailTopButtons({
  currentAppIcon,
  isDirectMessagesActive,
  mainUnread,
  handleSelect,
  isAiCurrentlyActive,
  onSelectAiCenter,
  isSidebarCollapsed,
  onToggleCollapseSidebar,
}: MiniRailTopButtonsProps) {
  const { t } = useTranslation();
  return (
    <div className="w-full flex flex-col items-center gap-2 pt-2 shrink-0">
      <div className="relative group w-full flex items-center justify-center">
        <span
          className={cn(
            'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
            isDirectMessagesActive
              ? 'h-10'
              : mainUnread
              ? 'h-2 group-hover:h-5'
              : 'h-0 group-hover:h-3.5 opacity-80',
          )}
        />

        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            {(() => {
              const isDefaultIcon = !currentAppIcon || currentAppIcon === 'default';
              return (
                <button
                  onClick={() => handleSelect('anticeil')}
                  className={cn(
                    'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px] group/logo',
                    isDefaultIcon
                      ? isDirectMessagesActive
                        ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                        : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground'
                      : isDirectMessagesActive
                      ? 'ring-2 ring-primary shadow-sm scale-105'
                      : 'hover:scale-105 hover:shadow-xs',
                  )}
                >
                  {isDefaultIcon ? (
                    <AnticeilLogo className="size-6 transition-transform duration-200 group-hover/logo:scale-110" />
                  ) : (
                    <AnticeilAppIcon
                      iconId={currentAppIcon}
                      className="w-full h-full"
                      rounded="rounded-[14px]"
                    />
                  )}

                  <CountBadge count={mainUnread} placement="corner" className="animate-in zoom-in-75" />
                </button>
              );
            })()}
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            <div>{t('Hub Fitur')}</div>
            {mainUnread && (
              <div className="text-xss text-destructive-text">{mainUnread} {t('Belum dibaca')}</div>
            )}
          </TooltipContent>
        </Tooltip>
      </div>

      <div className="relative group w-full flex items-center justify-center">
        <span
          className={cn(
            'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
            isAiCurrentlyActive
              ? 'h-10'
              : 'h-0 group-hover:h-3.5 opacity-80',
          )}
        />

        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              onClick={() => {
                if (onSelectAiCenter) {
                  onSelectAiCenter();
                } else {
                  handleSelect('ai-center');
                }
              }}
              className={cn(
                'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px]',
                isAiCurrentlyActive
                  ? 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                  : 'bg-sidebar-accent text-muted-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
              )}
            >
              <Sparkles className="w-5 h-5 transition-transform duration-200 group-hover:scale-105" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            {t('Atlas Agent')}
          </TooltipContent>
        </Tooltip>
      </div>

      {isSidebarCollapsed && onToggleCollapseSidebar && (
        <div className="relative group w-full flex items-center justify-center animate-in fade-in zoom-in-75 duration-150">
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapseSidebar}
                className="group relative size-10 rounded-[14px] bg-sidebar-accent hover:bg-sidebar-accent/80 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 font-bold text-muted-foreground hover:text-foreground shadow-xs"
                aria-label={t('Buka Sidebar (Ctrl+B)')}
              >
                <PanelLeftOpen className="w-5 h-5 transition-transform duration-200 group-hover:scale-110" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
              {t('Buka Sidebar')} <kbd className="ml-1 text-xss text-muted-foreground font-mono">Ctrl+B</kbd>
            </TooltipContent>
          </Tooltip>
        </div>
      )}
    </div>
  );
}
