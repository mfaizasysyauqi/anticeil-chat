import React, { useState } from 'react';
import { Flame } from 'lucide-react';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import { TopBarTabButton } from '@/shared/ui/top-bar-tab-button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import { cn } from '@/shared/utils';
import type { VoiceAppDefinition } from '@/features/voice/data/voice-activities';
import { clearChannelWatchCache } from '@/features/voice/components/activities/hooks/use-youtube-player';
import type { ColonyChannel, Colony, ColonyMember } from '@/chat/chat-types';
import { ActivityDestinationDialog } from './activity-destination-dialog';
import { StandaloneAppStage } from './standalone-app-stage';
import { AppDetailView } from './app-detail-view';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { useTranslation } from '@/core/i18n';
import { resolveValidAppIcon } from './activity-card';
import { RecentAppsStrip } from './recent-apps-strip';
import { DeveloperAppsSection } from './developer-apps-section';
import { ExploreAppsSection } from './explore-apps-section';
import { AppFormModal } from './app-form-modal';
import { CATEGORY_TABS, MY_APPS_STORAGE_KEY } from './apps-view-data';
import { useDeveloperMode } from '../hooks/use-developer-mode';
import { useMyApps } from '../hooks/use-my-apps';
import { useRecentApps } from '../hooks/use-recent-apps';
import { useAppsCatalog } from '../hooks/use-apps-catalog';
import { useStandaloneApp } from '../hooks/use-standalone-app';
import { useAppLaunch } from '../hooks/use-app-launch';

export interface AppsViewProps {
  channels: ColonyChannel[];
  colonies?: Colony[];
  members?: ColonyMember[];
  currentUser?: any;
  socket?: any;
  activeCallChannelId?: string | null;
  onLaunchActivity: (appId: string, fromChat?: boolean, targetChannelId?: string, targetColonyId?: string) => void;
  onOpenSidebar: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  onStartDM?: (member: ColonyMember) => void;
  setActiveColonyId?: (colonyId: string) => void;
  setActiveChannelId?: (chId: string) => void;
  selectedActivityAppId?: string | null;
  setSelectedActivityAppId?: (id: string | null) => void;
  isActivityOpen?: boolean;
  setIsActivityOpen?: (open: boolean) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function AppsView({
  channels,
  colonies = [],
  members = [],
  currentUser,
  socket,
  activeCallChannelId,
  onLaunchActivity,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  onStartDM,
  setActiveColonyId,
  setActiveChannelId,
  selectedActivityAppId,
  setSelectedActivityAppId,
  isActivityOpen,
  setIsActivityOpen,
  requireAuth,
}: AppsViewProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps'>('all');

  const { isDeveloperMode } = useDeveloperMode(setActiveCategory);

  const {
    myApps,
    setMyApps,
    isCreateModalOpen,
    setIsCreateModalOpen,
    editingAppId,
    setEditingAppId,
    createForm,
    setCreateForm,
    isUploadingLogo,
    isUploadingBanner,
    openCreateModal,
    openEditModal,
    handleUploadAsset,
    handleCreateApp,
    handleToggleVisibility,
    handleDeleteCustomApp,
  } = useMyApps({ currentUser });

  const { recentAppIds, trackRecentApp, handleRemoveRecentApp } = useRecentApps();

  const catalog = useAppsCatalog({
    currentUser,
    myApps,
    setMyApps,
    isDeveloperMode,
    activeCategory,
    searchQuery,
    trackRecentApp,
    recentAppIds,
  });

  const [selectedAppForLaunch, setSelectedAppForLaunch] = useState<VoiceAppDefinition | null>(null);
  const [isLaunchDialogOpen, setIsLaunchDialogOpen] = useState(false);

  const { standaloneApp, setStandaloneApp } = useStandaloneApp({
    appList: catalog.appList,
    selectedActivityAppId,
    isActivityOpen,
    activeCallChannelId,
    onRequestLaunch: (app) => {
      setSelectedAppForLaunch(app);
      setIsLaunchDialogOpen(true);
    },
  });

  const { handleLaunchStandalone, handleOpenSendToChannel, handleConfirmLaunch } = useAppLaunch({
    appList: catalog.appList,
    currentUser,
    requireAuth,
    socket,
    channels,
    activeCallChannelId,
    onLaunchActivity,
    onStartDM,
    setActiveColonyId,
    setActiveChannelId,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setStandaloneApp,
    setSelectedAppForLaunch,
    setIsLaunchDialogOpen,
    trackRecentApp,
  });

  if (standaloneApp) {
    return (
      <>
        <StandaloneAppStage
          app={standaloneApp}
          onClose={() => {
            const standaloneId = `standalone-${standaloneApp.id}`;
            clearChannelWatchCache(standaloneId);
            clearChannelWatchCache();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('anticeil_activity_close', { detail: { channelId: standaloneId } }));
            }
            setStandaloneApp(null);
            setSelectedActivityAppId?.(null);
            setIsActivityOpen?.(false);
            const url = new URL(window.location.href);
            url.searchParams.delete('activity');
            window.history.replaceState(null, '', url.toString());
          }}
          onOpenSendToChannel={() => handleOpenSendToChannel(standaloneApp)}
          currentUser={currentUser}
          socket={socket}
          onOpenSidebar={onOpenSidebar}
          horizontalPadding={horizontalPadding}
        />

        <ActivityDestinationDialog
          open={isLaunchDialogOpen}
          onOpenChange={setIsLaunchDialogOpen}
          app={selectedAppForLaunch}
          colonies={colonies}
          channels={channels}
          members={members}
          onConfirmLaunch={handleConfirmLaunch}
          onLaunchStandalone={handleLaunchStandalone}
        />
      </>
    );
  }

  if (catalog.selectedDetailApp) {
    return (
      <>
        <AppDetailView
          app={catalog.selectedDetailApp}
          allApps={catalog.allCombinedApps}
          colonies={colonies}
          currentUser={currentUser}
          onBack={catalog.handleBackFromDetail}
          onLaunchStandalone={handleLaunchStandalone}
          onOpenSendToChannel={handleOpenSendToChannel}
          onSelectOtherApp={catalog.handleOpenDetail}
          onAppUpdated={(updated) => {
            catalog.setAppList((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setMyApps((prev) => {
              const exists = prev.some((a) => a.id === updated.id);
              if (!exists) return prev;
              const next = prev.map((a) => (a.id === updated.id ? updated : a));
              try {
                localStorage.setItem(MY_APPS_STORAGE_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
            catalog.setSelectedDetailApp(updated);
          }}
          horizontalPadding={horizontalPadding}
          verticalPadding={verticalPadding}
        />

        <ActivityDestinationDialog
          open={isLaunchDialogOpen}
          onOpenChange={setIsLaunchDialogOpen}
          app={selectedAppForLaunch}
          colonies={colonies}
          channels={channels}
          members={members}
          onConfirmLaunch={handleConfirmLaunch}
          onLaunchStandalone={handleLaunchStandalone}
        />
      </>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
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
            placeholder={t('Cari aktivitas...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {!searchQuery && activeCategory === 'all' && (
          <div
            onClick={() => catalog.handleOpenDetail(catalog.featuredApp)}
            className="relative overflow-hidden rounded-2xl border border-border/80 shadow-2xl cursor-pointer group bg-scrim min-h-[180px] sm:min-h-[220px] flex flex-col justify-end p-5 sm:p-7 transition-all hover:border-primary/50"
          >
            {catalog.featuredApp.bannerImage && (
              <img
                src={catalog.featuredApp.bannerImage}
                alt={catalog.featuredApp.title}
                className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/65 to-scrim/30" />

            <div className="relative z-10 flex items-center justify-between gap-4 w-full">
              <div className="space-y-2 max-w-2xl min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xss font-bold bg-primary text-primary-foreground shadow-sm">
                  <Flame className="w-3 h-3 fill-current" /> {t('UNGGULAN')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-scrim-foreground tracking-tight drop-shadow-md group-hover:text-primary transition-colors">
                  {catalog.featuredApp.title}
                </h2>
                <p className="text-xs sm:text-sm text-scrim-muted leading-relaxed font-medium line-clamp-2 drop-shadow-xs max-w-xl">
                  {catalog.featuredApp.description}
                </p>
              </div>

              <div className="shrink-0 flex items-center justify-center pl-2">
                {catalog.featuredApp.id === 'watch-together' || catalog.featuredApp.id === 'youtube' ? (
                  <div className="size-14 sm:size-18 md:size-20 rounded-2xl sm:rounded-3xl bg-qr-bg flex items-center justify-center shadow-2xl shadow-scrim group-hover:scale-105 group-hover:rotate-2 transition-all duration-300 border border-scrim-border">
                    <svg
                      className="w-8 h-6 sm:w-11 sm:h-8 md:w-12 md:h-9 text-brand-youtube fill-current drop-shadow-xs"
                      viewBox="0 0 24 24"
                    >
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                  </div>
                ) : (
                  <div
                    className={cn(
                      'size-14 sm:size-18 md:size-20 rounded-2xl sm:rounded-3xl flex items-center justify-center shadow-2xl shadow-scrim group-hover:scale-105 group-hover:rotate-2 transition-all duration-300 border border-scrim-border overflow-hidden',
                      catalog.featuredApp.logoUrl ? 'bg-card' : catalog.featuredApp.iconBg || 'bg-primary',
                      !catalog.featuredApp.logoUrl && (catalog.featuredApp.iconColor || 'text-primary-foreground')
                    )}
                  >
                    {catalog.featuredApp.logoUrl ? (
                      <img src={catalog.featuredApp.logoUrl} alt={catalog.featuredApp.title} className="w-full h-full object-cover" />
                    ) : (
                      (() => {
                        const FeaturedIcon = resolveValidAppIcon(catalog.featuredApp);
                        return <FeaturedIcon className="w-7 h-7 sm:w-9 sm:h-9 md:w-10 md:h-10" />;
                      })()
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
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

      <AppFormModal
        open={isCreateModalOpen}
        editingAppId={editingAppId}
        form={createForm}
        setForm={setCreateForm}
        isUploadingLogo={isUploadingLogo}
        isUploadingBanner={isUploadingBanner}
        onUploadAsset={handleUploadAsset}
        onSubmit={handleCreateApp}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingAppId(null);
        }}
      />

      <ActivityDestinationDialog
        open={isLaunchDialogOpen}
        onOpenChange={setIsLaunchDialogOpen}
        app={selectedAppForLaunch}
        colonies={colonies}
        channels={channels}
        members={members}
        onConfirmLaunch={handleConfirmLaunch}
        onLaunchStandalone={handleLaunchStandalone}
      />
    </div>
  );
}
