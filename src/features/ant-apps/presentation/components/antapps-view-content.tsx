import { ScrollArea } from '@/shared/ui/scroll-area';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { cn } from '@/shared/utils/index';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { RecentAntAppsStrip } from '@/features/ant-apps/presentation/components/recent-antapps-strip';
import { DeveloperAntAppsSection } from '@/features/ant-apps/presentation/components/developer-antapps-section';
import { ExploreAntAppsSection } from '@/features/ant-apps/presentation/components/explore-antapps-section';
import type { useAntAppsCatalog } from '@/features/ant-apps/presentation/hooks/use-antapps-catalog';
import { AntAppsViewFeaturedHero } from '@/features/ant-apps/presentation/components/antapps-view-featured-hero';

export interface AppsViewContentProps {
  catalog: ReturnType<typeof useAntAppsCatalog>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeCategory: 'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps';
  handleRemoveRecentApp: (e: React.MouseEvent, appId: string) => void;
  openCreateModal: () => void;
  openEditModal: (app: AntAppDefinition) => void;
  handleToggleVisibility: (appId: string) => void;
  handleDeleteCustomApp: (appId: string) => void;
  handleLaunchStandalone: (app: AntAppDefinition) => void;
  handleOpenSendToChannel: (app: AntAppDefinition) => void;
  verticalPadding: string;
}

const HERO_FEATURED_APP_IDS = [
  'watch-together',
  'color-cards',
  'orb-feast',
  'anticeil-studio',
  'interview-copilot',
  'anticeil-flow',
  'whiteboard',
  'gilded-chess',
] as const;

export function AntAppsViewContent({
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
  const heroApps = HERO_FEATURED_APP_IDS
    .map((id) => catalog.allCombinedApps.find((app) => app.id === id))
    .filter((app): app is AntAppDefinition => Boolean(app));

  return (
    <ScrollArea className="flex-1 min-h-0">
      <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
      {!searchQuery && activeCategory === 'all' && (
        <AntAppsViewFeaturedHero
          featuredApp={catalog.featuredApp}
          heroApps={heroApps.length > 0 ? heroApps : catalog.filteredApps.slice(0, 8)}
          onOpenApp={catalog.handleOpenDetail}
        />
      )}

      {!searchQuery && activeCategory === 'all' && catalog.recentApps.length > 0 && (
        <RecentAntAppsStrip
          recentApps={catalog.recentApps}
          onOpenDetail={catalog.handleOpenDetail}
          onRemove={handleRemoveRecentApp}
        />
      )}

      {activeCategory === 'my-apps' ? (
        <DeveloperAntAppsSection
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
        <ExploreAntAppsSection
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
