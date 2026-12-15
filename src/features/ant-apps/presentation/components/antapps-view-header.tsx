import React from 'react';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { TopBarTabButton } from '@/shared/ui/top-bar-tab-button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { CATEGORY_TABS } from '@/features/ant-apps/presentation/components/antapps-view-data';

export interface AppsViewHeaderProps {
  horizontalPadding: string;
  onOpenSidebar: () => void;
  activeCategory: 'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps';
  setActiveCategory: (category: 'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps') => void;
  isDeveloperMode: boolean;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export function AntAppsViewHeader({
  horizontalPadding,
  onOpenSidebar,
  activeCategory,
  setActiveCategory,
  isDeveloperMode,
  searchQuery,
  setSearchQuery,
}: AppsViewHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className={cn('sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden', horizontalPadding)}>
      <SidebarNavToggle onClick={onOpenSidebar} />

      <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none touch-pan-x">
        {CATEGORY_TABS.filter((tab) => tab.id !== 'my-apps' || isDeveloperMode).map((tab) => (
          <React.Fragment key={tab.id}>
            {tab.id === 'my-apps' && (
              <span className="h-4 w-px bg-border mx-1 shrink-0" aria-hidden="true" />
            )}
            <TopBarTabButton
              active={activeCategory === tab.id}
              onClick={() => setActiveCategory(tab.id)}
            >
              {t(tab.label)}
            </TopBarTabButton>
          </React.Fragment>
        ))}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <ResponsiveSearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={t('Cari Aplikasi...')}
          inputWidth="w-36 sm:w-44 md:w-48"
        />
      </div>
    </div>
  );
}
