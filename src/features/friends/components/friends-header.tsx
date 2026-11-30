import React from 'react';
import { Users, MessageSquare, Menu, Plus } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { TopBarActionButton } from '@/components/ui/top-bar-action-button';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import { InboxPopover } from '@/features/inbox';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { useTranslation } from '@/core/i18n';
import type { FriendsTab } from '../types';

interface FriendsHeaderProps {
  friendsTab: FriendsTab;
  onTabChange: (tab: FriendsTab) => void;
  onlineCount: number;
  allCount: number;
  pendingCount: number;
  blockedCount?: number;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  onOpenDmSearch: () => void;
  onOpenAddFriendDialog?: () => void;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
}

export function FriendsHeader({
  friendsTab,
  onTabChange,
  onlineCount,
  allCount,
  pendingCount,
  blockedCount = 0,
  searchQuery = '',
  onSearchChange,
  onOpenDmSearch,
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

      {/* Tabs: Online, Semua, Tertunda & Action: Tambah Teman Dialog */}
      <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none touch-pan-x">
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
              <span className="text-[10px] text-muted-foreground/70">({onlineCount})</span>
            )}
          </button>

          <button
            onClick={() => onTabChange('all')}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
              friendsTab === 'all'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Semua')}</span>
            {allCount > 0 && (
              <span className="text-[10px] text-muted-foreground/70">({allCount})</span>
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
              <span className="size-4 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => onTabChange('blocked')}
            className={cn(
              'px-2.5 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
              friendsTab === 'blocked'
                ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <span>{t('Diblokir')}</span>
            {blockedCount > 0 && (
              <span className="text-[10px] text-muted-foreground/70">({blockedCount})</span>
            )}
          </button>
        </div>

      {/* Right Top Header Actions & FAR RIGHT Action Button (+) */}
      <div className="flex items-center gap-1.5 shrink-0">
        {onSearchChange && (
          <ResponsiveSearchBar
            value={searchQuery}
            onChange={onSearchChange}
            placeholder={t('Cari teman...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        )}

        {/* Start new DM */}
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={onOpenDmSearch}
              className="h-7 w-7 rounded-md border border-sidebar-border bg-muted/40 hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
            {t('Mulai DM Baru')}
          </TooltipContent>
        </Tooltip>

        {/* Primary Theme Action Button: Tambah Teman placed at FAR RIGHT */}
        <TopBarActionButton
          onClick={onOpenAddFriendDialog}
          icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
          label={t('Tambah Teman')}
          shortLabel={t('Teman')}
          iconOnlyTablet={true}
          title={t('Tambah Teman')}
        />
      </div>
    </div>
  );
}
