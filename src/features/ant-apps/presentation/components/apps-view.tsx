import { useState } from 'react';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { clearChannelWatchCache } from '@/shared/ui/voice-activities/hooks/use-youtube-player';
import type { ColonyChannel, Colony, ColonyMember } from '@/core/types';
import { ActivityDestinationDialog } from '@/features/ant-apps/presentation/components/activity-destination-dialog';
import { AtlasSplitSuggestionDialog } from '@/features/ant-apps/presentation/components/atlas-split-suggestion-dialog';
import { SplitAppStage } from '@/features/ant-apps/presentation/components/split-app-stage';
import { AppDetailView } from '@/features/ant-apps/presentation/components/app-detail-view';
import { AppFormModal } from '@/features/ant-apps/presentation/components/app-form-modal';
import { MY_APPS_STORAGE_KEY } from '@/features/ant-apps/presentation/components/apps-view-data';
import { useDeveloperMode } from '@/features/ant-apps/presentation/hooks/use-developer-mode';
import { useMyApps } from '@/features/ant-apps/presentation/hooks/use-my-apps';
import { useRecentApps } from '@/features/ant-apps/presentation/hooks/use-recent-apps';
import { useAppsCatalog } from '@/features/ant-apps/presentation/hooks/use-apps-catalog';
import { useStandaloneApp } from '@/features/ant-apps/presentation/hooks/use-standalone-app';
import type { AppPaneId } from '@/features/ant-apps/presentation/hooks/use-standalone-app';
import { useAppLaunch } from '@/features/ant-apps/presentation/hooks/use-app-launch';
import { AppsViewHeader } from '@/features/ant-apps/presentation/components/apps-view-header';
import { AppsViewContent } from '@/features/ant-apps/presentation/components/apps-view-content';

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

  const standalone = useStandaloneApp({
    appList: catalog.allCombinedApps,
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
    setStandaloneApp: standalone.setStandaloneApp,
    setSelectedAppForLaunch,
    setIsLaunchDialogOpen,
    trackRecentApp,
  });

  const handleCloseStandalonePane = (pane: AppPaneId) => {
    const remainingApp = pane === 'primary' ? standalone.secondaryApp : standalone.primaryApp;
    standalone.closePane(pane);
    setSelectedActivityAppId?.(remainingApp?.id ?? null);
    setIsActivityOpen?.(Boolean(remainingApp));
    if (remainingApp) return;
    clearChannelWatchCache();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_activity_close'));
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('activity');
    url.searchParams.delete('activity2');
    window.history.replaceState(null, '', url.toString());
  };

  const handleSelectSplitApp = (app: VoiceAppDefinition) => {
    trackRecentApp(app.id);
    standalone.openApp(app);
    setSelectedActivityAppId?.(app.id);
    setIsActivityOpen?.(true);
  };

  const handleFocusStandalonePane = (pane: AppPaneId) => {
    standalone.focusPane(pane);
    const app = pane === 'primary' ? standalone.primaryApp : standalone.secondaryApp;
    if (app) setSelectedActivityAppId?.(app.id);
  };

  if (standalone.primaryApp) {
    return (
      <>
        <SplitAppStage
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

        <AtlasSplitSuggestionDialog
          open={Boolean(standalone.copilotSplitSuggestion)}
          onOpenChange={(open) => {
            if (!open) standalone.declineCopilotSplit();
          }}
          copilotApp={standalone.copilotSplitSuggestion?.copilotApp ?? null}
          appsToReplace={standalone.copilotSplitSuggestion?.appsToReplace ?? []}
          onAccept={() => {
            const copilotAppId = standalone.copilotSplitSuggestion?.copilotApp?.id ?? null;
            standalone.acceptCopilotSplit();
            if (copilotAppId) setSelectedActivityAppId?.(copilotAppId);
            setIsActivityOpen?.(true);
          }}
          onDecline={standalone.declineCopilotSplit}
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
      <AppsViewHeader
        horizontalPadding={horizontalPadding}
        onOpenSidebar={onOpenSidebar}
        activeCategory={activeCategory}
        setActiveCategory={setActiveCategory}
        isDeveloperMode={isDeveloperMode}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      <AppsViewContent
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
