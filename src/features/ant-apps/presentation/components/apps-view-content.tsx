import { ScrollArea } from '@/shared/ui/scroll-area';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { cn } from '@/shared/utils/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { RecentAppsStrip } from '@/features/ant-apps/presentation/components/recent-apps-strip';
import { DeveloperAppsSection } from '@/features/ant-apps/presentation/components/developer-apps-section';
import { ExploreAppsSection } from '@/features/ant-apps/presentation/components/explore-apps-section';
import type { useAppsCatalog } from '@/features/ant-apps/presentation/hooks/use-apps-catalog';
import { AppsViewFeaturedHero } from '@/features/ant-apps/presentation/components/apps-view-featured-hero';

export interface AppsViewContentProps {
  catalog: ReturnType<typeof useAppsCatalog>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeCategory: 'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps';
  handleRemoveRecentApp: (e: React.MouseEvent, appId: string) => void;
  openCreateModal: () => void;
  openEditModal: (app: VoiceAppDefinition) => void;
  handleToggleVisibility: (appId: string) => void;
  handleDeleteCustomApp: (appId: string) => void;
  handleLaunchStandalone: (app: VoiceAppDefinition) => void;
  handleOpenSendToChannel: (app: VoiceAppDefinition) => void;
  verticalPadding: string;
}

export function AppsViewContent({
  catalog,
  searchQuery,
  setSearchQuery,
  activeCategory,
  handleRemoveRecentApp,
  openCreateModal,
  openEditModal,
  handleToggleVisibility,
  handleDeleteCustomApp,
  handleLaunchStandalone,
  handleOpenSendToChannel,
  verticalPadding,
}: AppsViewContentProps) {
  return (
    <ScrollArea className="flex-1 min-h-0">
      <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
      {!searchQuery && activeCategory === 'all' && (
        <AppsViewFeaturedHero
          featuredApp={catalog.featuredApp}
          onOpen={() => catalog.handleOpenDetail(catalog.featuredApp)}
        />
      )}

      {!searchQuery && activeCategory === 'all' && catalog.recentApps.length > 0 && (
        <RecentAppsStrip
          recentApps={catalog.recentApps}
          onOpenDetail={catalog.handleOpenDetail}
          onRemove={handleRemoveRecentApp}
        />
      )}

      {activeCategory === 'my-apps' ? (
        <DeveloperAppsSection
          filteredApps={catalog.filteredApps}
          filteredMyWebhooks={catalog.filteredMyWebhooks}
          isLoadingMyWebhooks={catalog.isLoadingMyWebhooks}
          searchQuery={searchQuery}
          openCreateModal={openCreateModal}
          openEditModal={openEditModal}
          handleToggleVisibility={handleToggleVisibility}
          handleDeleteCustomApp={handleDeleteCustomApp}
          handleOpenDetail={catalog.handleOpenDetail}
          handleLaunchStandalone={handleLaunchStandalone}
          handleOpenSendToChannel={handleOpenSendToChannel}
          setMyColonyWebhooks={catalog.setMyColonyWebhooks}
        />
      ) : (
        <ExploreAppsSection
          filteredApps={catalog.filteredApps}
          activeCategory={activeCategory}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          handleOpenDetail={catalog.handleOpenDetail}
        />
      )}
      </div>
    </ScrollArea>
  );
}
