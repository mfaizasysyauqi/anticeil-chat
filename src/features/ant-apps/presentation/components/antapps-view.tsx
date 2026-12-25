import { useEffect, useState } from 'react';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { clearChannelWatchCache } from '@/shared/ui/voice-ant-apps/hooks/use-youtube-player';
import type { ColonyChannel, Colony, ColonyMember } from '@/core/types';
import { AntAppDestinationDialog } from '@/features/ant-apps/presentation/components/antapp-destination-dialog';
import { SplitAntAppStage } from '@/features/ant-apps/presentation/components/split-antapp-stage';
import { AntAppDetailView } from '@/features/ant-apps/presentation/components/antapp-detail-view';
import { AntAppFormModal } from '@/features/ant-apps/presentation/components/antapp-form-modal';
import { MY_APPS_STORAGE_KEY } from '@/features/ant-apps/presentation/components/antapps-view-data';
import { useDeveloperMode } from '@/features/ant-apps/presentation/hooks/use-developer-mode';
import { useMyAntApps } from '@/features/ant-apps/presentation/hooks/use-my-antapps';
import { useRecentAntApps } from '@/features/ant-apps/presentation/hooks/use-recent-antapps';
import { useAntAppsCatalog } from '@/features/ant-apps/presentation/hooks/use-antapps-catalog';
import { useStandaloneAntApp } from '@/features/ant-apps/presentation/hooks/use-standalone-antapp';
import type { AppPaneId } from '@/features/ant-apps/presentation/hooks/use-standalone-antapp';
import { useAntAppLaunch } from '@/features/ant-apps/presentation/hooks/use-antapp-launch';
import { useFloatingAntAppStore } from '@/features/ant-apps/presentation/stores/floating-antapp-store';
import { AntAppsViewHeader } from '@/features/ant-apps/presentation/components/antapps-view-header';
import { AntAppsViewContent } from '@/features/ant-apps/presentation/components/antapps-view-content';

export interface AppsViewProps {
  channels: ColonyChannel[];
  colonies?: Colony[];
  members?: ColonyMember[];
  currentUser?: any;
  socket?: any;
  activeCallChannelId?: string | null;
  onLaunchAntApp: (appId: string, fromChat?: boolean, targetChannelId?: string, targetColonyId?: string) => void;
  onOpenSidebar: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  onStartDM?: (member: ColonyMember) => void;
  setActiveColonyId?: (colonyId: string) => void;
  setActiveChannelId?: (chId: string) => void;
  selectedAntAppId?: string | null;
  setSelectedAntAppId?: (id: string | null) => void;
  isAntAppOpen?: boolean;
  setIsAntAppOpen?: (open: boolean) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function AntAppsView({
  channels,
  colonies = [],
  members = [],
  currentUser,
  socket,
  activeCallChannelId,
  onLaunchAntApp,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  onStartDM,
  setActiveColonyId,
  setActiveChannelId,
  selectedAntAppId,
  setSelectedAntAppId,
  isAntAppOpen,
  setIsAntAppOpen,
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
  } = useMyAntApps({ currentUser });

  const { recentAppIds, trackRecentApp, handleRemoveRecentApp } = useRecentAntApps();

  const catalog = useAntAppsCatalog({
    currentUser,
    myApps,
    setMyApps,
    isDeveloperMode,
    activeCategory,
    searchQuery,
    trackRecentApp,
    recentAppIds,
  });

  const [selectedAppForLaunch, setSelectedAppForLaunch] = useState<AntAppDefinition | null>(null);
  const [isLaunchDialogOpen, setIsLaunchDialogOpen] = useState(false);

  const standalone = useStandaloneAntApp({
    appList: catalog.allCombinedApps,
    selectedAntAppId,
    isAntAppOpen,
    activeCallChannelId,
    activitySubtitle: t('Mode Standalone'),
    onRequestLaunch: (app) => {
      setSelectedAppForLaunch(app);
      setIsLaunchDialogOpen(true);
    },
  });

  const { handleLaunchStandalone, handleOpenSendToChannel, handleConfirmLaunch } = useAntAppLaunch({
    appList: catalog.appList,
    currentUser,
    requireAuth,
    socket,
    channels,
    activeCallChannelId,
    onLaunchAntApp,
    onStartDM,
    setActiveColonyId,
    setActiveChannelId,
    setSelectedAntAppId,
    setIsAntAppOpen,
    setStandaloneApp: standalone.setStandaloneApp,
    setSelectedAppForLaunch,
    setIsLaunchDialogOpen,
    trackRecentApp,
  });

  useEffect(() => {
    const tryRestore = () => {
      const pending = useFloatingAntAppStore.getState().consumeRestore();
      if (!pending) return;
      trackRecentApp(pending.id);
      standalone.openApp(pending);
      setSelectedAntAppId?.(pending.id);
      setIsAntAppOpen?.(true);
    };
    tryRestore();
    return useFloatingAntAppStore.subscribe(tryRestore);
  }, [standalone.openApp, setSelectedAntAppId, setIsAntAppOpen, trackRecentApp]);

  const handleCloseStandalonePane = (pane: AppPaneId) => {
    const remainingApp = pane === 'primary' ? standalone.secondaryApp : standalone.primaryApp;
    standalone.closePane(pane);
    setSelectedAntAppId?.(remainingApp?.id ?? null);
    setIsAntAppOpen?.(Boolean(remainingApp));
    if (remainingApp) return;
    clearChannelWatchCache();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_antapp_close'));
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('antapp');
    url.searchParams.delete('antapp2');
    window.history.replaceState(null, '', url.toString());
  };

  const handleSelectSplitApp = (app: AntAppDefinition) => {
    trackRecentApp(app.id);
    standalone.openApp(app);
    setSelectedAntAppId?.(app.id);
    setIsAntAppOpen?.(true);
  };

  const handleFocusStandalonePane = (pane: AppPaneId) => {
    standalone.focusPane(pane);
    const app = pane === 'primary' ? standalone.primaryApp : standalone.secondaryApp;
    if (app) setSelectedAntAppId?.(app.id);
  };

  if (standalone.primaryApp) {
    return (
      <>
        <SplitAntAppStage
          primaryApp={standalone.primaryApp}
          secondaryApp={standalone.secondaryApp}
          isSplit={standalone.isSplit}
          focusedPane={standalone.focusedPane}
          splitPercent={standalone.splitPercent}
          appList={catalog.allCombinedApps}
          currentUser={currentUser}
          socket={socket}
          onOpenSidebar={onOpenSidebar}
          horizontalPadding={horizontalPadding}
          onFocusPane={handleFocusStandalonePane}
          onClosePane={handleCloseStandalonePane}
          onOpenSendToChannel={handleOpenSendToChannel}
          onSelectApp={handleSelectSplitApp}
          onToggleSplit={standalone.enableSplit}
          onSwapPanes={standalone.swapPanes}
          onSplitPercentChange={standalone.setSplitPercent}
        />

        <AntAppDestinationDialog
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
        <AntAppDetailView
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

        <AntAppDestinationDialog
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
      <AntAppsViewHeader
        horizontalPadding={horizontalPadding}
        onOpenSidebar={onOpenSidebar}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        isDeveloperMode={isDeveloperMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      <AntAppsViewContent
        catalog={catalog}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        activeCategory={activeCategory}
        handleRemoveRecentApp={handleRemoveRecentApp}
        openCreateModal={openCreateModal}
        openEditModal={openEditModal}
        handleToggleVisibility={handleToggleVisibility}
        handleDeleteCustomApp={handleDeleteCustomApp}
        handleLaunchStandalone={handleLaunchStandalone}
        handleOpenSendToChannel={handleOpenSendToChannel}
        verticalPadding={verticalPadding}
      />

      <AntAppFormModal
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

      <AntAppDestinationDialog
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
