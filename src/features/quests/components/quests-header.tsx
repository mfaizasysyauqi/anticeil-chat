import React from 'react';
import { Plus, Store } from 'lucide-react';
import { DewBalancePopover } from '@/components/ui/dew-balance-popover';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { TopBarTabButton } from '@/components/ui/top-bar-tab-button';
import { TopBarActionButton } from '@/components/ui/top-bar-action-button';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { InboxPopover } from '@/features/inbox';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';

export interface QuestsHeaderProps {
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  activeTab: 'all' | 'accepted' | 'claimed';
  onTabChange: (tab: 'all' | 'accepted' | 'claimed') => void;
  acceptedCount?: number;
  claimedCount?: number;
  dewBalance?: number;
  paidDew?: number;
  seasonalDew?: number;
  seasonLabel?: string;
  seasonEndsAt?: string;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  isAdmin?: boolean;
  onCreateQuest?: () => void;
  onNavigateShop?: () => void;
}

/**
 * Reusable, DRY Quests App Bar Header
 * 100% consistent with FriendsHeader, AppsView, and ShopView.
 */
export function QuestsHeader({
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  activeTab,
  onTabChange,
  acceptedCount = 0,
  claimedCount = 0,
  dewBalance = 0,
  paidDew,
  seasonalDew,
  seasonLabel,
  seasonEndsAt,
  searchQuery,
  onSearchChange,
  isAdmin,
  onCreateQuest,
  onNavigateShop,
}: QuestsHeaderProps) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden',
        horizontalPadding
      )}
    >
      <SidebarNavToggle onClick={onOpenSidebar} />

      {/* Center: Tabs with Reusable TopBarTabButton */}
      <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto scrollbar-none touch-pan-x">
        <TopBarTabButton
          active={activeTab === 'all'}
          onClick={() => onTabChange('all')}
        >
          {t('All Quests')}
        </TopBarTabButton>

        <TopBarTabButton
          active={activeTab === 'accepted'}
          onClick={() => onTabChange('accepted')}
        >
          <span>{t('Quest Diterima')}</span>
          {acceptedCount > 0 && (
            <span className="size-4 rounded-full bg-primary/20 text-primary border border-primary/40 text-[9px] font-black flex items-center justify-center">
              {acceptedCount}
            </span>
          )}
        </TopBarTabButton>

        <TopBarTabButton
          active={activeTab === 'claimed'}
          onClick={() => onTabChange('claimed')}
        >
          <span>{t('Claimed Quests')}</span>
          {claimedCount > 0 && (
            <span className="size-4 rounded-full bg-primary/20 text-primary border border-primary/40 text-[9px] font-black flex items-center justify-center">
              {claimedCount}
            </span>
          )}
        </TopBarTabButton>
      </div>

      {/* Right: F2P Dew Balance Chip, Tambah Misi, & Search Bar (Far Right) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <DewBalancePopover
          dewBalance={dewBalance}
          paidDew={paidDew}
          seasonalDew={seasonalDew}
          seasonLabel={seasonLabel}
          seasonEndsAt={seasonEndsAt}
          actionLabel={t('Gunakan Dew di Toko')}
          actionIcon={<Store className="w-3.5 h-3.5 shrink-0" />}
          onAction={() => {
            if (onNavigateShop) {
              onNavigateShop();
            } else {
              window.location.pathname = '/shop';
            }
          }}
        />

        {isAdmin && onCreateQuest && (
          <TopBarActionButton
            onClick={onCreateQuest}
            icon={<Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            label={t('Tambah Quest')}
            iconOnlyTablet={true}
            title={t('Tambah Quest Baru ke Database')}
            aria-label={t('Tambah Quest')}
          />
        )}

        {onSearchChange !== undefined && (
          <ResponsiveSearchBar
            value={searchQuery || ''}
            onChange={onSearchChange}
            placeholder={t('Cari quest...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        )}
      </div>
    </div>
  );
}
