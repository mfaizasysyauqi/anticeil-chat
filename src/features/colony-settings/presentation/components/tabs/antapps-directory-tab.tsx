import { useState, useMemo, useEffect } from 'react';
import { api } from '@/core/network/api';
import { getSocket } from '@/core/providers/socket-provider';
import { coloniesApi } from '@/shared/api/colonies/colonies-api';
import type { Colony, AntApp, ColonyChannel } from '@/core/types';
import type { DirectoryAppItem } from '@/features/colony-settings/presentation/components/tabs/directory-apps-data';
import { ManageBotPermissionsDialog } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-modals.tsx';
import { AntAppsDirectorySidebar, type AntAppsDirectoryNav } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-sidebar';
import { AntAppsDirectoryCatalogView } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-catalog-view';
import { AntAppsDirectoryInstalledView } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-installed-view';
import { AntAppsDirectoryColoniesView } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-colonies-view';
import { AntAppsDirectoryQuestsView } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-quests-view';
import { AntAppsDirectoryDetailDialog } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-detail-dialog';
import { useAppDirectoryActions } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/use-antapps-directory-actions';

export type { DirectoryAppItem };

interface AntAppsDirectoryTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  onNavigateSection?: (section: string) => void;
  onNavigateToApps?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AntAppsDirectoryTab({
  activeColony,
  channels = [],
  onUpdateColony,
  onClose,
  onNavigateSection,
  onNavigateToApps,
  t,
}: AntAppsDirectoryTabProps) {
  const [activeSidebarNav, setActiveSidebarNav] = useState<AntAppsDirectoryNav>('apps');
  const [selectedCategory, setSelectedCategory] = useState<string>('Featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApp, setSelectedApp] = useState<DirectoryAppItem | null>(null);
  const [managingApp, setManagingApp] = useState<AntApp | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [isSavingPermissions, setIsSavingPermissions] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);

  // Discover Colonies & Quests live state
  const [discoverColonies, setDiscoverColonies] = useState<Colony[]>([]);
  const [isLoadingDiscover, setIsLoadingDiscover] = useState(false);
  const [joiningColonyId, setJoiningColonyId] = useState<string | null>(null);
  const [quests, setQuests] = useState<any[]>([]);
  const [isLoadingQuests, setIsLoadingQuests] = useState(false);

  // Installed Apps & Catalog state with live sync
  const [installedAntApps, setInstalledApps] = useState<AntApp[]>(activeColony.installedAntApps || []);
  const [remoteApps, setRemoteApps] = useState<DirectoryAppItem[]>([]);

  useEffect(() => {
    api
      .get<DirectoryAppItem[]>('/v1/community/apps')
      .then((res) => {
        if (Array.isArray(res) && res.length > 0) setRemoteApps(res);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeColony.installedAntApps) {
      setInstalledApps(activeColony.installedAntApps);
    }
  }, [activeColony.installedAntApps]);

  useEffect(() => {
    if (!activeColony?.id) return;
    let isMounted = true;
    coloniesApi.getInstalledAntApps(activeColony.id).then((apps) => {
      if (isMounted && Array.isArray(apps)) {
        setInstalledApps(apps);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [activeColony?.id]);

  useEffect(() => {
    if (activeSidebarNav === 'servers') {
      setIsLoadingDiscover(true);
      coloniesApi
        .getDiscoverColonies()
        .then(setDiscoverColonies)
        .finally(() => setIsLoadingDiscover(false));
    } else if (activeSidebarNav === 'quests') {
      setIsLoadingQuests(true);
      api
        .get<any[]>('/v1/community/quests')
        .then((res) => setQuests(Array.isArray(res) ? res : []))
        .finally(() => setIsLoadingQuests(false));
    }
  }, [activeSidebarNav]);

  // Real-time WebSocket Listeners
  useEffect(() => {
    if (!activeColony?.id) return;
    const socket = getSocket();

    const handleAppInstalled = (data: { hubId: string; app: AntApp }) => {
      if (data?.hubId === activeColony.id && data?.app) {
        setInstalledApps((prev) => [data.app, ...prev.filter((a) => a.id !== data.app.id)]);
      }
    };

    const handleAppUninstalled = (data: { hubId: string; appId: string }) => {
      if (data?.hubId === activeColony.id && data?.appId) {
        setInstalledApps((prev) => prev.filter((a) => a.id !== data.appId));
        if (managingApp?.id === data.appId) setManagingApp(null);
      }
    };

    const handleAppUpdated = (data: {
      hubId: string;
      appId: string;
      permissions?: string[];
      allowedChannels?: string[];
      enabled?: boolean;
    }) => {
      if (data?.hubId === activeColony.id && data.appId) {
        setInstalledApps((prev) =>
          prev.map((a) =>
            a.id === data.appId
              ? {
                  ...a,
                  permissions: data.permissions ?? a.permissions,
                  allowedChannels: data.allowedChannels ?? a.allowedChannels,
                  enabled: data.enabled ?? a.enabled,
                }
              : a,
          ),
        );
      }
    };

    socket.on('COLONY_APP_INSTALLED', handleAppInstalled);
    socket.on('COLONY_APP_UNINSTALLED', handleAppUninstalled);
    socket.on('COLONY_APP_UPDATED', handleAppUpdated);

    return () => {
      socket.off('COLONY_APP_INSTALLED', handleAppInstalled);
      socket.off('COLONY_APP_UNINSTALLED', handleAppUninstalled);
      socket.off('COLONY_APP_UPDATED', handleAppUpdated);
    };
  }, [activeColony.id, managingApp?.id]);

  const isAppInstalled = (appId: string) => installedAntApps.some((a) => a.id === appId);
  const getInstalledApp = (appId: string) => installedAntApps.find((a) => a.id === appId);

  const filteredApps = useMemo(() => {
    return remoteApps.filter((app) => {
      const matchSearch =
        searchQuery === '' ||
        app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.author.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory = selectedCategory === 'Featured' || app.category === selectedCategory;
      return matchSearch && matchCategory;
    });
  }, [remoteApps, searchQuery, selectedCategory]);

  const {
    handleOpenManageModal,
    handleInstallApp,
    handleUninstallApp,
    handleSavePermissions,
    handleJoinDiscoverColony,
    handleQuestAction,
    copyToClipboard,
    handleBrowseApps,
    handleReloadDiscover,
  } = useAppDirectoryActions({
    activeColony,
    onUpdateColony,
    t,
    installedAntApps,
    setInstalledApps,
    managingApp,
    setManagingApp,
    setSelectedApp,
    setIsInstalling,
    setIsRevoking,
    setIsSavingPermissions,
    isAppInstalled,
    getInstalledApp,
    setJoiningColonyId,
    setQuests,
    setActiveSidebarNav,
    setIsLoadingDiscover,
    setDiscoverColonies,
  });

  return (
    <div className="flex flex-col lg:flex-row min-h-[680px] -m-4 md:-m-6 bg-transparent text-foreground">
      <AntAppsDirectorySidebar
        activeNav={activeSidebarNav}
        onSelectNav={setActiveSidebarNav}
        installedAntAppsCount={installedAntApps.length}
        onNavigateSection={onNavigateSection}
        onNavigateToApps={onNavigateToApps}
        onClose={onClose}
        t={t}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto max-h-[82vh] custom-scrollbar">
        {activeSidebarNav === 'apps' ? (
          <AntAppsDirectoryCatalogView
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            filteredApps={filteredApps}
            isAppInstalled={isAppInstalled}
            onOpenManage={handleOpenManageModal}
            onSelectApp={setSelectedApp}
            t={t}
          />
        ) : activeSidebarNav === 'installed' ? (
          <AntAppsDirectoryInstalledView
            installedAntApps={installedAntApps}
            onOpenManage={handleOpenManageModal}
            onUninstall={handleUninstallApp}
            onBrowseApps={handleBrowseApps}
            t={t}
          />
        ) : activeSidebarNav === 'servers' ? (
          <AntAppsDirectoryColoniesView
            activeColonyId={activeColony.id}
            discoverColonies={discoverColonies}
            isLoadingDiscover={isLoadingDiscover}
            joiningColonyId={joiningColonyId}
            onJoinColony={handleJoinDiscoverColony}
            onReload={handleReloadDiscover}
            t={t}
          />
        ) : (
          <AntAppsDirectoryQuestsView
            quests={quests}
            isLoadingQuests={isLoadingQuests}
            onQuestAction={handleQuestAction}
            t={t}
          />
        )}
      </div>

      <AntAppsDirectoryDetailDialog
        selectedApp={selectedApp}
        isInstalled={selectedApp ? isAppInstalled(selectedApp.id) : false}
        isInstalling={isInstalling}
        onInstall={handleInstallApp}
        onClose={() => setSelectedApp(null)}
        onCopyCommand={copyToClipboard}
        t={t}
      />

      <ManageBotPermissionsDialog
        managingApp={managingApp}
        channels={channels}
        isSaving={isSavingPermissions}
        isRevoking={isRevoking}
        onClose={() => setManagingApp(null)}
        onSave={handleSavePermissions}
        onUninstall={handleUninstallApp}
        t={t}
      />
    </div>
  );
}

