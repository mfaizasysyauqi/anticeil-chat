import type { Dispatch, SetStateAction } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { coloniesApi } from '@/shared/api/colonies/colonies-api';
import type { Colony, AntApp } from '@/core/types';
import type { DirectoryAppItem } from '@/features/colony-settings/presentation/components/tabs/directory-apps-data';
import type { AntAppsDirectoryNav } from '@/features/colony-settings/presentation/components/tabs/antapps-directory/antapps-directory-sidebar';

interface UseAppDirectoryActionsParams {
  activeColony: Colony;
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
  installedAntApps: AntApp[];
  setInstalledApps: Dispatch<SetStateAction<AntApp[]>>;
  managingApp: AntApp | null;
  setManagingApp: Dispatch<SetStateAction<AntApp | null>>;
  setSelectedApp: Dispatch<SetStateAction<DirectoryAppItem | null>>;
  setIsInstalling: Dispatch<SetStateAction<boolean>>;
  setIsRevoking: Dispatch<SetStateAction<boolean>>;
  setIsSavingPermissions: Dispatch<SetStateAction<boolean>>;
  isAppInstalled: (appId: string) => boolean;
  getInstalledApp: (appId: string) => AntApp | undefined;
  setJoiningColonyId: Dispatch<SetStateAction<string | null>>;
  setQuests: Dispatch<SetStateAction<any[]>>;
  setActiveSidebarNav: Dispatch<SetStateAction<AntAppsDirectoryNav>>;
  setIsLoadingDiscover: Dispatch<SetStateAction<boolean>>;
  setDiscoverColonies: Dispatch<SetStateAction<Colony[]>>;
}

export function useAppDirectoryActions({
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
}: UseAppDirectoryActionsParams) {
  const appMutations = {
    installAntApp: useMutation({
      mutationFn: (args: Parameters<typeof coloniesApi.installAntApp>) =>
        coloniesApi.installAntApp(...args),
    }),
    uninstallAntApp: useMutation({
      mutationFn: (args: Parameters<typeof coloniesApi.uninstallAntApp>) =>
        coloniesApi.uninstallAntApp(...args),
    }),
    updateColonyAppPermissions: useMutation({
      mutationFn: (args: Parameters<typeof coloniesApi.updateColonyAppPermissions>) =>
        coloniesApi.updateColonyAppPermissions(...args),
    }),
    joinColony: useMutation({
      mutationFn: (args: Parameters<typeof coloniesApi.joinColony>) =>
        coloniesApi.joinColony(...args),
    }),
  };

  const installAntApp = (...args: Parameters<typeof coloniesApi.installAntApp>) =>
    appMutations.installAntApp.mutateAsync(args);
  const uninstallAntApp = (...args: Parameters<typeof coloniesApi.uninstallAntApp>) =>
    appMutations.uninstallAntApp.mutateAsync(args);
  const updateColonyAppPermissions = (
    ...args: Parameters<typeof coloniesApi.updateColonyAppPermissions>
  ) => appMutations.updateColonyAppPermissions.mutateAsync(args);
  const joinColony = (...args: Parameters<typeof coloniesApi.joinColony>) =>
    appMutations.joinColony.mutateAsync(args);
  const handleOpenManageModal = (appItem: AntApp | DirectoryAppItem) => {
    const existing = getInstalledApp(appItem.id);
    const dirApp = 'commands' in appItem ? appItem : null;
    const colApp = !dirApp ? (appItem as AntApp) : null;

    const app: AntApp = existing || {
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
      const newApp: AntApp = {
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

      const updated = [newApp, ...installedAntApps.filter((a) => a.id !== newApp.id)];
      setInstalledApps(updated);
      await installAntApp(activeColony.id, app.id, newApp);
      if (onUpdateColony) await onUpdateColony(activeColony.id, { installedAntApps: updated });

      toast.success(t('{{name}} berhasil ditambahkan ke server!', { name: app.name }));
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
      const updated = installedAntApps.filter((a) => a.id !== appId);
      setInstalledApps(updated);
      await uninstallAntApp(activeColony.id, appId);
      if (onUpdateColony) await onUpdateColony(activeColony.id, { installedAntApps: updated });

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
      const updatedList = installedAntApps.map((a) => (a.id === appId ? { ...a, ...updates } : a));
      setInstalledApps(updatedList);

      await updateColonyAppPermissions(activeColony.id, appId, updates);
      if (onUpdateColony) await onUpdateColony(activeColony.id, { installedAntApps: updatedList });

      toast.success(t('Pengaturan izin bot {{name}} berhasil disimpan!', { name: managingApp?.name || appId }));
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
      await joinColony(colony);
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

  return {
    handleOpenManageModal,
    handleInstallApp,
    handleUninstallApp,
    handleSavePermissions,
    handleJoinDiscoverColony,
    handleQuestAction,
    copyToClipboard,
    handleBrowseApps,
    handleReloadDiscover,
  };
}

