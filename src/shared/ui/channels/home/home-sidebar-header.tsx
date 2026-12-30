import { Search, PanelLeftClose } from 'lucide-react';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';

interface HomeSidebarHeaderProps {
  onOpenDmSearch: () => void;
  onToggleCollapseSidebar?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function HomeSidebarHeader({
  onOpenDmSearch,
  onToggleCollapseSidebar,
  t,
}: HomeSidebarHeaderProps) {
  return (
    <div className="h-12 border-b border-sidebar-border px-2 flex items-center justify-between gap-1.5 font-semibold shadow-2xs shrink-0 bg-sidebar z-10">
      <TopBarActionButton
        type="button"
        onClick={onOpenDmSearch}
        icon={<Search className="size-3.5 shrink-0 text-muted-foreground" />}
        className="flex-1 min-w-0 justify-start bg-muted/40 hover:bg-muted/60 text-muted-foreground hover:text-foreground font-normal px-2.5"
      >
        <span className="truncate">{t('Cari atau mulai percakapan...')}</span>
      </TopBarActionButton>
      {onToggleCollapseSidebar && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <TopBarIconButton
              onClick={onToggleCollapseSidebar}
              className="hidden md:flex"
              title={t('Tutup Sidebar (Ctrl+B)')}
            >
              <PanelLeftClose className="size-3.5" />
            </TopBarIconButton>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-xs">
            {t('Tutup Sidebar')} <kbd className="ml-1 text-xss text-muted-foreground font-mono">Ctrl+B</kbd>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
