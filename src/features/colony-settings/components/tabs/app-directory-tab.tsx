import { useState, useMemo, useEffect } from 'react';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { getSocket } from '@/core/providers/socket-provider';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import type { Colony, ColonyApp, ColonyChannel } from '@/chat/chat-types';
import type { DirectoryAppItem } from './directory-apps-data';
import { ManageBotPermissionsDialog } from './integrations/integrations-modals';
import { AppDirectorySidebar, type AppDirectoryNav } from './app-directory/app-directory-sidebar';
import { AppDirectoryCatalogView } from './app-directory/app-directory-catalog-view';
import { AppDirectoryInstalledView } from './app-directory/app-directory-installed-view';
import { AppDirectoryColoniesView } from './app-directory/app-directory-colonies-view';
import { AppDirectoryQuestsView } from './app-directory/app-directory-quests-view';
import { AppDirectoryDetailDialog } from './app-directory/app-directory-detail-dialog';

export type { DirectoryAppItem };

interface AppDirectoryTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  onNavigateSection?: (section: string) => void;
  onNavigateToApps?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AppDirectoryTab({
  activeColony,
  channels = [],
  onUpdateColony,
  onClose,
  onNavigateSection,
  onNavigateToApps,
  t,
}: AppDirectoryTabProps) {
  const [activeSidebarNav, setActiveSidebarNav] = useState<AppDirectoryNav>('apps');
  const [selectedCategory, setSelectedCategory] = useState<string>('Featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedApp, setSelectedApp] = useState<DirectoryAppItem | null>(null);
  const [managingApp, setManagingApp] = useState<ColonyApp | null>(null);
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
  const [installedApps, setInstalledApps] = useState<ColonyApp[]>(activeColony.installedApps || []);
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
    if (activeColony.installedApps) {
      setInstalledApps(activeColony.installedApps);
    }
  }, [activeColony.installedApps]);

  useEffect(() => {
    if (!activeColony?.id) return;
    let isMounted = true;
    coloniesApi.getColonyApps(activeColony.id).then((apps) => {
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

    const handleAppInstalled = (data: { hubId: string; app: ColonyApp }) => {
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

  const isAppInstalled = (appId: string) => installedApps.some((a) => a.id === appId);
  const getInstalledApp = (appId: string) => installedApps.find((a) => a.id === appId);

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

  const handleOpenManageModal = (appItem: ColonyApp | DirectoryAppItem) => {
    const existing = getInstalledApp(appItem.id);
    const dirApp = 'commands' in appItem ? appItem : null;
    const colApp = !dirApp ? (appItem as ColonyApp) : null;

    const app: ColonyApp = existing || {
      id: appItem.id,
      name: appItem.name,
      description: appItem.description,
      category: appItem.category,
      icon: dirApp ? dirApp.iconText : colApp?.icon,
      banner: dirApp ? dirApp.bannerImage : colApp?.banner,
      badge: appItem.badge,
      verified: appItem.verified,
      slashCommands: dirApp ? dirApp.commands : colApp?.slashCommands || [],
      permissions: appItem.permissions || ['Send Messages', 'Embed Links', 'Use Slash Commands'],
      allowedChannels: [],
      enabled: true,
      author: dirApp ? dirApp.author : colApp?.author,
      installedAt: new Date().toISOString(),
    };
    setManagingApp(app);
    setSelectedApp(null);
  };

  const handleInstallApp = async (app: DirectoryAppItem) => {
    if (isAppInstalled(app.id)) {
      toast.info(t('{{name}} sudah terpasang di server ini.', { name: app.name }));
      handleOpenManageModal(app);
      return;
    }

    setIsInstalling(true);
    try {
      const newApp: ColonyApp = {
        id: app.id,
        name: app.name,
        description: app.description,
        category: app.category,
        icon: app.iconText,
        banner: app.bannerImage,
        badge: app.badge,
        verified: app.verified,
        slashCommands: app.commands,
        permissions: app.permissions,
        allowedChannels: [],
        enabled: true,
        author: app.author,
        installedAt: new Date().toISOString(),
      };

      const updated = [newApp, ...installedApps.filter((a) => a.id !== newApp.id)];
      setInstalledApps(updated);
      await coloniesApi.installColonyApp(activeColony.id, app.id, newApp);
      if (onUpdateColony) await onUpdateColony(activeColony.id, { installedApps: updated });

      toast.success(t('{{name}} berhasil ditambahkan ke server! 🤖🎉', { name: app.name }));
      setSelectedApp(null);
    } catch {
      toast.error(t('Gagal menambahkan aplikasi ke colony'));
    } finally {
      setIsInstalling(false);
    }
  };

  const handleUninstallApp = async (appId: string, appName: string) => {
    setIsRevoking(true);
    try {
      const updated = installedApps.filter((a) => a.id !== appId);
      setInstalledApps(updated);
      await coloniesApi.uninstallColonyApp(activeColony.id, appId);
      if (onUpdateColony) await onUpdateColony(activeColony.id, { installedApps: updated });

      toast.success(t('Bot {{name}} berhasil dicabut dari server.', { name: appName }));
      setManagingApp(null);
    } catch {
      toast.error(t('Gagal mencabut bot dari colony'));
    } finally {
      setIsRevoking(false);
    }
  };

  const handleSavePermissions = async (
    appId: string,
    updates: { permissions: string[]; allowedChannels: string[]; enabled: boolean },
  ) => {
    setIsSavingPermissions(true);
    try {
      const updatedList = installedApps.map((a) => (a.id === appId ? { ...a, ...updates } : a));
      setInstalledApps(updatedList);

      await coloniesApi.updateColonyAppPermissions(activeColony.id, appId, updates);
      if (onUpdateColony) await onUpdateColony(activeColony.id, { installedApps: updatedList });

      toast.success(t('Pengaturan izin bot {{name}} berhasil disimpan! 🛡️', { name: managingApp?.name || appId }));
      setManagingApp(null);
    } catch {
      toast.error(t('Gagal memperbarui izin bot'));
    } finally {
      setIsSavingPermissions(false);
    }
  };

  const handleJoinDiscoverColony = async (colony: Colony) => {
    setJoiningColonyId(colony.id);
    try {
      await coloniesApi.joinColony(colony);
      toast.success(t('Berhasil bergabung ke Colony {{colony}}!', { colony: colony.name }));
    } catch (e: any) {
      toast.error(e?.message || t('Gagal bergabung ke Colony.'));
    } finally {
      setJoiningColonyId(null);
    }
  };

  const handleQuestAction = async (q: any) => {
    const endpoint =
      q.status === 'completed' ? '/v1/community/quests/claim' : '/v1/community/quests/accept';
    const res = await api.post<any>(endpoint, { questId: q.id });
    if (res?.success) {
      toast.success(res.message || t('Status quest diperbarui!'));
      const refreshed = await api.get<any[]>('/v1/community/quests');
      setQuests(Array.isArray(refreshed) ? refreshed : []);
    } else {
      toast.error(res?.message || t('Gagal memproses quest.'));
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t('Perintah {{cmd}} disalin ke clipboard!', { cmd: text }));
  };

  const handleBrowseApps = () => setActiveSidebarNav('apps');

  const handleReloadDiscover = () => {
    setIsLoadingDiscover(true);
    void coloniesApi
      .getDiscoverColonies()
      .then(setDiscoverColonies)
      .finally(() => setIsLoadingDiscover(false));
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-[680px] -m-4 md:-m-6 bg-transparent text-foreground">
      <AppDirectorySidebar
        activeNav={activeSidebarNav}
        onSelectNav={setActiveSidebarNav}
        installedAppsCount={installedApps.length}
        onNavigateSection={onNavigateSection}
        onNavigateToApps={onNavigateToApps}
        onClose={onClose}
        t={t}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto max-h-[82vh] custom-scrollbar">
        {activeSidebarNav === 'apps' ? (
          <AppDirectoryCatalogView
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
          <AppDirectoryInstalledView
            installedApps={installedApps}
            onOpenManage={handleOpenManageModal}
            onUninstall={handleUninstallApp}
            onBrowseApps={handleBrowseApps}
            t={t}
          />
        ) : activeSidebarNav === 'servers' ? (
          <AppDirectoryColoniesView
            activeColonyId={activeColony.id}
            discoverColonies={discoverColonies}
            isLoadingDiscover={isLoadingDiscover}
            joiningColonyId={joiningColonyId}
            onJoinColony={handleJoinDiscoverColony}
            onReload={handleReloadDiscover}
            t={t}
          />
        ) : (
          <AppDirectoryQuestsView
            quests={quests}
            isLoadingQuests={isLoadingQuests}
            onQuestAction={handleQuestAction}
            t={t}
          />
        )}
      </div>

      <AppDirectoryDetailDialog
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
