import { Users, Plus } from 'lucide-react';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { TopBarActionButton, TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { FriendsTab } from '@/features/friends/domain/entities/index';

interface FriendsHeaderProps {
  friendsTab: FriendsTab;
  onTabChange: (tab: FriendsTab) => void;
  onlineCount: number;
  allCount: number;
  groupDmCount?: number;
  pendingCount: number;
  blockedCount?: number;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onOpenDmSearch: () => void;
  onOpenCreateGroupDm?: () => void;
  onOpenAddFriendDialog?: () => void;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
}

export function FriendsHeader({
  friendsTab,
  onTabChange,
  onlineCount,
  allCount,
  groupDmCount = 0,
  pendingCount,
  blockedCount: _blockedCount = 0,
  searchQuery = '',
  onSearchChange,
  onOpenDmSearch,
  onOpenCreateGroupDm,
  onOpenAddFriendDialog,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
}: FriendsHeaderProps) {
  const { t } = useTranslation();

  return (
    <div
      className={`sticky top-0 z-20 h-12 border-b border-sidebar-border ${horizontalPadding} flex items-center justify-between shrink-0 bg-background overflow-hidden`}
    >
      <SidebarNavToggle onClick={onOpenSidebar} />

      {/* Tabs: Teman Saya, Online, Tertunda & Action: Tambah Teman Dialog */}
      <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none touch-pan-x">
          <button
            onClick={() => onTabChange('all')}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
              friendsTab === 'all'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Teman Saya')}</span>
            {allCount > 0 && (
              <span className="text-xss text-muted-foreground/70">({allCount})</span>
            )}
          </button>

          <button
            onClick={() => onTabChange('online')}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
              friendsTab === 'online'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Online')}</span>
            {onlineCount > 0 && (
              <span className="text-xss text-muted-foreground/70">({onlineCount})</span>
            )}
          </button>

          <button
            onClick={() => onTabChange('group_dm')}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
              friendsTab === 'group_dm'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Group DM')}</span>
            {groupDmCount > 0 && (
              <span className="text-xss text-muted-foreground/70">({groupDmCount})</span>
            )}
          </button>

          <button
            onClick={() => onTabChange('pending')}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
              friendsTab === 'pending'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Tertunda')}</span>
            {pendingCount > 0 && (
              <span className="size-4 rounded-full bg-destructive-solid text-destructive-foreground text-[9px] font-bold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>
        </div>

      {/* Right Top Header Actions & Search Bar (Far Right) */}
      <div className="flex items-center gap-1.5 shrink-0">
        {/* Create Group DM */}
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <TopBarIconButton
              onClick={onOpenCreateGroupDm ?? onOpenDmSearch}
              aria-label={t('Buat Group DM')}
            >
              <Users className="w-4 h-4" />
            </TopBarIconButton>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
            {t('Buat Group DM')}
          </TooltipContent>
        </Tooltip>

        {/* Primary Theme Action Button: Tambah Teman */}
        <TopBarActionButton
          onClick={onOpenAddFriendDialog}
          icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
          label={t('Tambah Teman')}
          shortLabel={t('Teman')}
          iconOnlyTablet={true}
          title={t('Tambah Teman')}
        />

        {onSearchChange && (
          <ResponsiveSearchBar
            value={searchQuery}
            onChange={onSearchChange}
            placeholder={t('Cari teman...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        )}
      </div>
    </div>
  );
}
