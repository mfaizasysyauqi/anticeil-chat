import { Filter, Check } from 'lucide-react';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { AssignmentTab } from '@/features/assignments/domain/entities/assignment';

export interface AssignmentsToolbarProps {
  activeTab: AssignmentTab;
  onTabChange: (tab: AssignmentTab) => void;
  totalActive: number;
  totalDone: number;
  totalOverdue: number;
  colonies: Colony[];
  selectedColonyFilter: string;
  onColonyFilterChange: (colonyId: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenSidebar: () => void;
  horizontalPadding: string;
}

export function AssignmentsToolbar({
  activeTab,
  onTabChange,
  totalActive,
  totalDone,
  totalOverdue,
  colonies,
  selectedColonyFilter,
  onColonyFilterChange,
  searchQuery,
  onSearchChange,
  onOpenSidebar,
  horizontalPadding,
}: AssignmentsToolbarProps) {
  const { t } = useTranslation();

  return (
    <div className={cn('sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden', horizontalPadding)}>
      <SidebarNavToggle onClick={onOpenSidebar} />

      <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none">
        {[
          { id: 'assigned_to_me', label: 'Perlu Dikerjakan', count: totalActive },
          { id: 'upcoming', label: 'Mendatang' },
          { id: 'overdue', label: 'Terlewat', count: totalOverdue, isDanger: totalOverdue > 0 },
          { id: 'completed', label: 'Selesai', count: totalDone },
        ].map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id as AssignmentTab)}
              className={cn(
                'px-2.5 py-1 rounded-[4px] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0',
                active
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span
                  className={cn(
                    'text-xss font-mono font-bold px-1.5 py-0.2 rounded-full',
                    tab.isDanger
                      ? 'bg-destructive-solid text-destructive-foreground'
                      : active
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted-foreground/20 text-muted-foreground'
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <TopBarIconButton
              active={selectedColonyFilter !== 'all'}
              title={
                selectedColonyFilter === 'all'
                  ? `${t('Filter Colony')}: ${t('Semua Colony')}`
                  : `${t('Filter Colony')}: ${colonies.find((c) => c.id === selectedColonyFilter)?.name || ''}`
              }
              aria-label={t('Filter Colony')}
            >
              <Filter className="w-3.5 h-3.5" />
              {selectedColonyFilter !== 'all' && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
              )}
            </TopBarIconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onClick={() => onColonyFilterChange('all')}
              className={cn(
                'flex items-center justify-between text-xs',
                selectedColonyFilter === 'all' && 'font-bold text-primary bg-primary/10'
              )}
            >
              <span>{t('Semua Colony')}</span>
              {selectedColonyFilter === 'all' && <Check className="w-3.5 h-3.5 text-primary stroke-[2.5]" />}
            </DropdownMenuItem>
            {colonies.map((h) => (
              <DropdownMenuItem
                key={h.id}
                onClick={() => onColonyFilterChange(h.id)}
                className={cn(
                  'flex items-center justify-between gap-2 text-xs',
                  selectedColonyFilter === h.id && 'font-bold text-primary bg-primary/10'
                )}
              >
                <span className="truncate">{h.name}</span>
                {selectedColonyFilter === h.id && <Check className="w-3.5 h-3.5 text-primary stroke-[2.5] shrink-0" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <ResponsiveSearchBar
          value={searchQuery}
          onChange={onSearchChange}
          placeholder={t('Cari tugas...')}
          inputWidth="w-36 sm:w-44 md:w-48"
        />
      </div>
    </div>
  );
}
