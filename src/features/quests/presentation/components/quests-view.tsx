import { useState, useMemo } from 'react';
import { QuestCard } from '@/features/quests/presentation/components/quest-card';
import { QuestFilterPanel } from '@/features/quests/presentation/components/quest-filter-panel';
import { QuestEditorDialog } from '@/features/quests/presentation/components/quest-editor-dialog';
import { ChevronDown, Flame, Clock } from 'lucide-react';
import { QuestsEmptyState } from '@/features/quests/presentation/components/quests-empty-state';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { QuestsHeader } from '@/features/quests/presentation/components/quests-header';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/shared/ui/dropdown-menu';
import { AppFilterDrawer } from '@/shared/ui/app-filter-drawer';
import { FilterToggleButton } from '@/shared/ui/filter-toggle-button';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { BUTTON_STYLES, SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { cn, isOfficialDeveloperUser } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { QuestItem } from '@/features/quests/data/datasources/quests-api';
import { useQuestsData } from '@/features/quests/presentation/hooks/use-quests-data';
import { useQuestsAdmin } from '@/features/quests/presentation/hooks/use-quests-admin';
import { QuestsHeroBanner } from '@/features/quests/presentation/components/quests-hero-banner';
import { QuestsClaimedList } from '@/features/quests/presentation/components/quests-claimed-list';

export interface QuestsViewProps {
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  onNavigateShop?: () => void;
  onLaunchActivity?: (appId: string) => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function QuestsView({
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  onNavigateShop,
  onLaunchActivity,
  currentUser,
  requireAuth,
}: QuestsViewProps) {
  const { t } = useTranslation();
  const isAdmin = isOfficialDeveloperUser(currentUser);
  const [activeTab, setActiveTab] = useState<'all' | 'accepted' | 'claimed'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'suggested' | 'reward_desc' | 'alphabetical'>('suggested');
  const [searchQuery, setSearchQuery] = useState('');

  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showOnlyHighReward, setShowOnlyHighReward] = useState(false);
  const [showOnlyFeatured, setShowOnlyFeatured] = useState(false);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterCategory !== 'all') count++;
    if (filterStatus !== 'all') count++;
    if (showOnlyHighReward) count++;
    if (showOnlyFeatured) count++;
    return count;
  }, [filterCategory, filterStatus, showOnlyHighReward, showOnlyFeatured]);

  const handleResetFilters = () => {
    setFilterCategory('all');
    setFilterStatus('all');
    setShowOnlyHighReward(false);
    setShowOnlyFeatured(false);
  };

  const {
    quests,
    setQuests,
    claimedQuests,
    balance,
    handleAcceptQuest,
    handleProgressQuest,
    handleClaimReward,
  } = useQuestsData({ currentUser, requireAuth, onLaunchActivity });

  const {
    isQuestModalOpen,
    setIsQuestModalOpen,
    editingQuest,
    isSubmittingQuest,
    questCoverFile,
    questCoverPreview,
    questFileInputRef,
    questForm,
    setQuestForm,
    handleOpenCreateQuest,
    handleOpenEditQuest,
    handleQuestFileChange,
    handleRemoveQuestCover,
    handleSaveQuest,
    handleDeleteQuest,
  } = useQuestsAdmin({ currentUser, requireAuth, isAdmin, setQuests });

  const filteredQuests = useMemo(() => {
    let list = [...quests];
    if (filterCategory !== 'all') {
      list = list.filter((q) => q.category === filterCategory);
    }
    if (filterStatus !== 'all') {
      list = list.filter((q) => (q.status || 'not_started') === filterStatus);
    }
    if (showOnlyHighReward) {
      list = list.filter((q) => (q.rewardDew || 0) >= 75);
    }
    if (showOnlyFeatured) {
      list = list.filter((q) => Boolean(q.badge));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.promoter.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'reward_desc') {
      list.sort((a, b) => b.rewardDew - a.rewardDew);
    } else if (sortBy === 'alphabetical') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    }
    return list;
  }, [quests, filterCategory, filterStatus, showOnlyHighReward, showOnlyFeatured, sortBy, searchQuery]);

  const acceptedCount = useMemo(() => {
    return quests.filter((q) => q.status === 'in_progress' || q.status === 'completed').length;
  }, [quests]);

  const acceptedQuests = useMemo(() => {
    let list = quests.filter((q) => q.status === 'in_progress' || q.status === 'completed');
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.promoter.toLowerCase().includes(q)
      );
    }
    return list;
  }, [quests, searchQuery]);

  const renderQuestCard = (quest: QuestItem) => (
    <QuestCard
      quest={quest}
      isAdmin={isAdmin}
      handleAcceptQuest={handleAcceptQuest}
      handleProgressQuest={handleProgressQuest}
      handleClaimReward={handleClaimReward}
      handleOpenEditQuest={handleOpenEditQuest}
      handleDeleteQuest={handleDeleteQuest}
    />
  );

  const renderFilterContent = () => (
    <QuestFilterPanel
      filterCategory={filterCategory}
      filterStatus={filterStatus}
      showOnlyFeatured={showOnlyFeatured}
      showOnlyHighReward={showOnlyHighReward}
      setFilterCategory={setFilterCategory}
      setFilterStatus={setFilterStatus}
      setShowOnlyFeatured={setShowOnlyFeatured}
      setShowOnlyHighReward={setShowOnlyHighReward}
    />
  );

  const heroQuest = quests[0] || null;

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <QuestsHeader
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        acceptedCount={acceptedCount}
        claimedCount={claimedQuests.length}
        dewBalance={balance?.dew ?? 0}
        paidDew={balance?.paidDew}
        seasonalDew={balance?.seasonalDew}
        seasonLabel={balance?.seasonLabel}
        seasonEndsAt={balance?.seasonEndsAt}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isAdmin={isAdmin}
        onCreateQuest={handleOpenCreateQuest}
        onNavigateShop={onNavigateShop}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {activeTab === 'all' && (
          <>
            <PageSectionHeader
              icon={Flame}
              title={t('Available Quests')}
              count={filteredQuests.length}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className={cn(BUTTON_STYLES.TOOLBAR_BORDERED, 'w-auto px-2.5 sm:px-3 whitespace-nowrap shrink-0')}
                  >
                    <span>
                      {sortBy === 'suggested'
                        ? t('Suggested')
                        : sortBy === 'reward_desc'
                        ? t('Hadiah Tertinggi')
                        : t('Nama (A-Z)')}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40 bg-card border-border z-[150] text-foreground">
                  <DropdownMenuItem onClick={() => setSortBy('suggested')} className="text-xs cursor-pointer">
                    {t('Suggested')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSortBy('reward_desc')} className="text-xs cursor-pointer">
                    {t('Hadiah Tertinggi')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSortBy('alphabetical')} className="text-xs cursor-pointer">
                    {t('Nama (A-Z)')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <FilterToggleButton
                isOpen={isFilterDrawerOpen}
                label={t('Filter')}
                activeCount={activeFilterCount}
                onClick={() => setIsFilterDrawerOpen((prev) => !prev)}
              />
            </PageSectionHeader>

            {heroQuest && (
              <QuestsHeroBanner
                heroQuest={heroQuest}
                isAdmin={isAdmin}
                onClaimReward={handleClaimReward}
                onProgressQuest={handleProgressQuest}
                onAcceptQuest={handleAcceptQuest}
                onOpenEditQuest={handleOpenEditQuest}
                onDeleteQuest={handleDeleteQuest}
              />
            )}

              {filteredQuests.length === 0 ? (
                <QuestsEmptyState
                  activeTab="all"
                  searchQuery={searchQuery}
                  hasActiveFilters={activeFilterCount > 0 || filterCategory !== 'all'}
                  isAdmin={isAdmin}
                  onResetSearch={() => setSearchQuery('')}
                  onResetFilters={handleResetFilters}
                  onCreateQuest={handleOpenCreateQuest}
                />
              ) : (
                <div className={SURFACE_STYLES.CARD_GRID}>
                  {filteredQuests.map((quest) => renderQuestCard(quest))}
                </div>
              )}
            </>
          )}

          {activeTab === 'accepted' && (
            <div>
              {acceptedQuests.length === 0 ? (
                <QuestsEmptyState
                  activeTab="accepted"
                  onGoToAll={() => setActiveTab('all')}
                />
              ) : (
                <div className="space-y-3">
                  <PageSectionHeader
                    icon={Clock}
                    title={t('Quest Diterima')}
                    count={acceptedQuests.length}
                  />

                  <div className={SURFACE_STYLES.CARD_GRID}>
                    {acceptedQuests.map((quest) => renderQuestCard(quest))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'claimed' && (
          <div>
            {claimedQuests.length === 0 ? (
              <QuestsEmptyState
                activeTab="claimed"
                onGoToAll={() => setActiveTab('all')}
              />
            ) : (
              <QuestsClaimedList claimedQuests={claimedQuests} />
            )}
          </div>
        )}
        </div>
      </ScrollArea>

      <AppFilterDrawer
        open={isFilterDrawerOpen}
        onOpenChange={setIsFilterDrawerOpen}
        title={t('Filter Quests')}
        activeFilterCount={activeFilterCount}
        onReset={handleResetFilters}
      >
        {renderFilterContent()}
      </AppFilterDrawer>
      </div>

      <QuestEditorDialog
        isQuestModalOpen={isQuestModalOpen}
        setIsQuestModalOpen={setIsQuestModalOpen}
        editingQuest={editingQuest}
        isSubmittingQuest={isSubmittingQuest}
        questForm={questForm}
        setQuestForm={setQuestForm}
        questCoverPreview={questCoverPreview}
        questCoverFile={questCoverFile}
        questFileInputRef={questFileInputRef}
        handleQuestFileChange={handleQuestFileChange}
        handleRemoveQuestCover={handleRemoveQuestCover}
        handleSaveQuest={handleSaveQuest}
      />
    </div>
  );
}
