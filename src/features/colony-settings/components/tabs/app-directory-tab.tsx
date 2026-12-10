import { useState, useMemo, useEffect } from 'react';
import {
  Compass,
  Grid,
  Sparkles,
  Check,
  Plus,
  ExternalLink,
  Shield,
  Terminal,
  ChevronRight,
  Bot,
  Trash2,
  Sliders,
  Hash,
  Copy,
  Rocket,
  Users,
  Award,
  RefreshCw,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
} from '@/components/ui/dialog';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsFormLabel,
  SettingsPageHeader,
  SettingsSearchInput,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { getSocket } from '@/providers/socket-provider';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import type { Colony, ColonyApp, ColonyChannel } from '@/chat/chat-types';
import {
  DIRECTORY_CATEGORIES as CATEGORIES,
  type DirectoryAppItem,
} from './directory-apps-data';
import { ManageBotPermissionsDialog } from './integrations/integrations-modals';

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
  const [activeSidebarNav, setActiveSidebarNav] = useState<'apps' | 'installed' | 'servers' | 'quests'>('apps');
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

  return (
    <div className="flex flex-col lg:flex-row min-h-[680px] -m-4 md:-m-6 bg-transparent text-foreground">
      {/* ── Left Sidebar (Discover Nav) ── */}
      <div className="w-full lg:w-60 shrink-0 bg-transparent border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-col justify-between">
        <div className="space-y-4">
          <div className="flex items-center gap-2 px-2 py-1">
            <Compass className="w-5 h-5 text-primary" />
            <h2 className="text-base font-bold tracking-tight text-foreground">
              {t('App Directory')}
            </h2>
          </div>

          <nav className="space-y-1">
            {/* Apps Catalog */}
            <button
              type="button"
              onClick={() => setActiveSidebarNav('apps')}
              className={cn(
                'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
                activeSidebarNav === 'apps'
                  ? 'border-primary text-primary font-bold'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              )}
            >
              <div className="flex items-center gap-3">
                <Grid className="w-4 h-4 shrink-0" />
                <span>{t('Browse Directory')}</span>
              </div>
            </button>

            {/* Installed Bots & Apps */}
            <button
              type="button"
              onClick={() => setActiveSidebarNav('installed')}
              className={cn(
                'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
                activeSidebarNav === 'installed'
                  ? 'border-primary text-primary font-bold'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              )}
            >
              <div className="flex items-center gap-3">
                <Bot className="w-4 h-4 shrink-0" />
                <span>{t('Installed Apps')}</span>
              </div>
              <SettingsBadge
                tone={activeSidebarNav === 'installed' ? 'primary' : 'default'}
              >
                {installedApps.length}
              </SettingsBadge>
            </button>

            {/* Servers */}
            <button
              type="button"
              onClick={() => setActiveSidebarNav('servers')}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
                activeSidebarNav === 'servers'
                  ? 'border-primary text-primary font-bold'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              )}
            >
              <Compass className="w-4 h-4 shrink-0" />
              <span>{t('Colonies')}</span>
            </button>

            {/* Quests */}
            <button
              type="button"
              onClick={() => setActiveSidebarNav('quests')}
              className={cn(
                'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
                activeSidebarNav === 'quests'
                  ? 'border-primary text-primary font-bold'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
              )}
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{t('Quests')}</span>
            </button>
          </nav>
        </div>

        {/* Back to Integrations shortcut */}
        {onNavigateSection && (
          <div className="pt-4 border-t border-border">
            <button
              type="button"
              onClick={() => onNavigateSection('integrations')}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors cursor-pointer mb-2"
            >
              <span>← {t('Back to Integrations')}</span>
            </button>
          </div>
        )}

        {/* Shortcut to Aplikasi */}
        {onNavigateToApps && (
          <div className="pt-2 border-t border-border">
            <SettingsButton
              variant="primary"
              size="default"
              onClick={() => {
                onClose?.();
                onNavigateToApps();
              }}
              className="w-full justify-between px-3"
            >
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 shrink-0" />
                <span>{t('Buka Aplikasi')}</span>
              </div>
              <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
            </SettingsButton>
          </div>
        )}
      </div>

      {/* ── Main View Area ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto max-h-[82vh] custom-scrollbar">
        {activeSidebarNav === 'apps' ? (
          <>
            {/* Top Category Tabs & Search Bar */}
            <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md border-b border-border px-6 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
              {/* Category Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto scrollbar-none">
                <Grid className="w-4 h-4 text-muted-foreground mr-1 shrink-0 hidden sm:block" />
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer shrink-0 bg-transparent',
                      selectedCategory === cat
                        ? 'border-primary text-primary font-bold'
                        : 'border-border/70 text-muted-foreground hover:border-foreground/45 hover:text-foreground'
                    )}
                  >
                    {t(cat)}
                  </button>
                ))}
              </div>

              {/* Search bar */}
              <SettingsSearchInput
                value={searchQuery}
                onValueChange={setSearchQuery}
                placeholder={t('Search bots & apps...')}
                containerClassName="w-full md:w-64 shrink-0"
                className="h-8"
              />
            </div>

            {/* Hero Banner */}
            <SettingsCard tone="primary" padding="lg" className="mx-6 mt-6">
              <div className="max-w-xl space-y-2">
                <SettingsBadge tone="primary" className="font-bold">
                  <Bot className="w-3 h-3" />
                  <span>{t('EKOSISTEM BOT COLONY')}</span>
                </SettingsBadge>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground uppercase font-sans">
                  {t('FIND THINGS TO DO TOGETHER')}
                </h1>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  {t(
                    'Bring the fun to your hangouts with apps for games, music, moderation, slash commands, and creative tools.'
                  )}
                </p>
              </div>
            </SettingsCard>

            {/* Apps Section: Promoted Games / Grid */}
            <div className="p-6 space-y-8">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
                    {selectedCategory === 'Featured' ? t('Promoted Apps & Games') : t(selectedCategory)}
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {filteredApps.length} {t('apps available')}
                  </span>
                </div>

                {/* Grid of Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {filteredApps.length === 0 && (
                    <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
                      {t('Belum ada aplikasi di direktori. Aplikasi yang didaftarkan administrator akan muncul di sini.')}
                    </div>
                  )}
                  {filteredApps.map((app) => {
                    const installed = isAppInstalled(app.id);
                    return (
                      <SettingsCard
                        key={app.id}
                        interactive
                        padding="none"
                        onClick={() => {
                          if (installed) {
                            handleOpenManageModal(app);
                          } else {
                            setSelectedApp(app);
                          }
                        }}
                        className="group flex flex-col overflow-hidden"
                      >
                        {/* Banner Image / Gradient */}
                        <div className="relative h-32 w-full overflow-hidden border-b border-border/60">
                          {app.bannerImage ? (
                            <img
                              src={app.bannerImage}
                              alt={app.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className={cn('w-full h-full bg-gradient-to-br', app.bannerGradient)} />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent" />
                        </div>

                        {/* App Content */}
                        <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <div
                                className={cn(
                                  'w-7 h-7 rounded-lg flex items-center justify-center text-sm border border-border shrink-0',
                                  app.iconBg
                                )}
                              >
                                {app.iconText}
                              </div>
                              <div className="min-w-0 flex-1">
                                <span className="text-xs font-bold text-foreground block truncate group-hover:text-primary transition-colors">
                                  {app.name}
                                </span>
                                <span className="text-[10px] text-muted-foreground truncate block">
                                  {app.author}
                                </span>
                              </div>
                            </div>

                            <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                              {t(app.description)}
                            </p>
                          </div>

                          {/* Action status button */}
                          <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                            <span className="text-[10px] font-semibold text-muted-foreground">
                              {t(app.category)}
                            </span>
                            {installed ? (
                              <SettingsBadge tone="success" className="rounded-md text-[11px]">
                                <Check className="w-3 h-3" />
                                {t('Installed')}
                              </SettingsBadge>
                            ) : (
                              <span className="text-[11px] font-semibold text-primary group-hover:underline flex items-center gap-0.5">
                                {t('View App')}
                                <ChevronRight className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </div>
                      </SettingsCard>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        ) : activeSidebarNav === 'installed' ? (
          /* ── Installed Apps View ── */
          <div className="p-6 space-y-6">
            <SettingsPageHeader
              className="border-b border-border pb-5"
              icon={<Bot className="w-5 h-5 text-primary" />}
              title={t('Installed Colony Apps & Bots')}
              badge={
                <SettingsBadge tone="primary" className="font-bold">
                  {installedApps.length}
                </SettingsBadge>
              }
              description={t(
                'Kelola bot dan aplikasi yang aktif di colony ini, sesuaikan perizinan slash command, dan atur batasan saluran.'
              )}
              actions={
                <SettingsButton
                  variant="primary"
                  size="sm"
                  onClick={() => setActiveSidebarNav('apps')}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Add More Apps')}</span>
                </SettingsButton>
              }
            />

            {installedApps.length === 0 ? (
              <SettingsEmptyState
                className="py-16"
                icon={<Bot className="w-6 h-6" />}
                title={t('Belum Ada Aplikasi Terpasang')}
                description={t('Tingkatkan keseruan koloni Anda dengan menambahkan game, musik, atau auto-moderasi dari App Directory.')}
                action={
                  <SettingsButton
                    variant="primary"
                    size="sm"
                    onClick={() => setActiveSidebarNav('apps')}
                  >
                    {t('Buka Direktori Aplikasi')}
                  </SettingsButton>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {installedApps.map((app) => {
                  const allowedChannelsCount = app.allowedChannels?.length || 0;
                  const isEnabled = app.enabled !== false;
                  return (
                    <SettingsCard
                      key={app.id}
                      padding="md"
                      className="flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-foreground/40"
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-transparent border border-border flex items-center justify-center text-2xl shrink-0">
                          {app.icon || '🤖'}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-foreground truncate">
                              {app.name}
                            </span>
                            {app.verified && (
                              <span className="text-primary text-xs font-bold" title={t('Verified Bot')}>
                                ✓
                              </span>
                            )}
                            <SettingsBadge tone="default" className="rounded-sm">
                              {t(app.category)}
                            </SettingsBadge>
                            <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                              <span
                                className={cn(
                                  'w-1.5 h-1.5 rounded-full',
                                  isEnabled ? 'bg-success' : 'bg-muted-foreground'
                                )}
                              />
                              {isEnabled ? t('Active') : t('Disabled')}
                            </SettingsBadge>
                          </div>

                          <p className="text-xs text-muted-foreground line-clamp-1 max-w-xl">
                            {t(app.description)}
                          </p>

                          {/* Slash Commands & Channel Scope pill */}
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            {app.slashCommands && app.slashCommands.length > 0 && (
                              <div className="flex items-center gap-1 text-[11px] text-primary font-mono">
                                <Terminal className="w-3 h-3 text-muted-foreground" />
                                <span>{app.slashCommands[0]}</span>
                                {app.slashCommands.length > 1 && (
                                  <span className="text-[10px] text-muted-foreground">
                                    {t('+{{count}} lainnya', { count: app.slashCommands.length - 1 })}
                                  </span>
                                )}
                              </div>
                            )}

                            <span className="text-[10px] text-muted-foreground">•</span>

                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Hash className="w-3 h-3" />
                              <span>
                                {allowedChannelsCount === 0
                                  ? t('All Channels')
                                  : `${allowedChannelsCount} ${t('channels')}`}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                        <SettingsButton
                          size="sm"
                          variant="outline"
                          onClick={() => handleOpenManageModal(app)}
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>{t('Manage & Permissions')}</span>
                        </SettingsButton>

                        <SettingsButton
                          size="icon"
                          variant="ghost"
                          onClick={() => handleUninstallApp(app.id, app.name)}
                          className="hover:text-destructive hover:border-destructive/60"
                          title={t('Hapus dari Colony')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </SettingsButton>
                      </div>
                    </SettingsCard>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeSidebarNav === 'servers' ? (
          <div className="p-6 space-y-6">
            <SettingsPageHeader
              className="border-b border-border pb-5"
              icon={<Compass className="w-5 h-5 text-primary" />}
              title={t('Discover Public Colonies')}
              description={t('Jelajahi Colony publik yang terdaftar dan ikuti pengumuman atau bergabung ke komunitas baru.')}
              actions={
                <SettingsButton
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setIsLoadingDiscover(true);
                    void coloniesApi
                      .getDiscoverColonies()
                      .then(setDiscoverColonies)
                      .finally(() => setIsLoadingDiscover(false));
                  }}
                >
                  <RefreshCw className={cn('w-3.5 h-3.5', isLoadingDiscover && 'animate-spin')} />
                  <span>{t('Muat Ulang')}</span>
                </SettingsButton>
              }
            />

            {isLoadingDiscover ? (
              <div className="text-xs text-muted-foreground py-8 text-center">{t('Memuat Colony publik...')}</div>
            ) : discoverColonies.length === 0 ? (
              <SettingsEmptyState
                className="py-16"
                icon={<Compass className="w-6 h-6" />}
                title={t('Belum Ada Colony Publik Lain')}
                description={t('Colony yang disetel ke mode publik di Pengaturan Akses akan tampil di sini.')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {discoverColonies.map((c) => (
                  <SettingsCard key={c.id} padding="md" className="flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-foreground truncate">{c.name}</span>
                        <SettingsBadge tone="default">
                          <Users className="w-3 h-3" />
                          {c.membersCount ?? 1}
                        </SettingsBadge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {c.description || t('Komunitas Colony Anticeil')}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-border/60">
                      <span className="text-[11px] font-mono text-muted-foreground truncate">
                        {c.customInviteVanity ? `.gg/${c.customInviteVanity}` : c.inviteCode || c.id}
                      </span>
                      <SettingsButton
                        size="xs"
                        variant={c.id === activeColony.id ? 'success' : 'primary'}
                        disabled={c.id === activeColony.id || joiningColonyId === c.id}
                        onClick={() => handleJoinDiscoverColony(c)}
                      >
                        {c.id === activeColony.id
                          ? t('Colony Aktif')
                          : joiningColonyId === c.id
                          ? t('Bergabung...')
                          : t('Gabung')}
                      </SettingsButton>
                    </div>
                  </SettingsCard>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 space-y-6">
            <SettingsPageHeader
              className="border-b border-border pb-5"
              icon={<Sparkles className="w-5 h-5 text-primary" />}
              title={t('Community Quests & Dew Rewards')}
              description={t('Selesaikan tantangan aktif komunitas untuk mendapatkan hadiah Dew langsung ke saldo Anda.')}
            />

            {isLoadingQuests ? (
              <div className="text-xs text-muted-foreground py-8 text-center">{t('Memuat daftar Quest...')}</div>
            ) : quests.length === 0 ? (
              <SettingsEmptyState
                className="py-16"
                icon={<Award className="w-6 h-6" />}
                title={t('Belum Ada Quest Aktif')}
                description={t('Quest komunitas baru yang dibuat akan muncul otomatis di sini.')}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {quests.map((q) => (
                  <SettingsCard key={q.id} padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-foreground truncate">{q.title}</span>
                        <SettingsBadge tone="primary">+{q.rewardDew || 0} Dew</SettingsBadge>
                        <SettingsBadge tone={q.status === 'claimed' ? 'success' : 'default'}>
                          {t(q.status || 'available')}
                        </SettingsBadge>
                      </div>
                      <p className="text-xs text-muted-foreground">{q.description}</p>
                    </div>
                    <SettingsButton
                      size="sm"
                      variant={q.status === 'completed' ? 'primary' : 'outline'}
                      disabled={q.status === 'claimed' || q.status === 'in_progress'}
                      onClick={() => handleQuestAction(q)}
                      className="shrink-0"
                    >
                      {q.status === 'claimed'
                        ? t('Diklaim')
                        : q.status === 'completed'
                        ? t('Klaim Hadiah')
                        : q.status === 'in_progress'
                        ? t('Sedang Berjalan')
                        : t('Terima Quest')}
                    </SettingsButton>
                  </SettingsCard>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── App Detail & Add to Server Modal ── */}
      <Dialog open={!!selectedApp} onOpenChange={(open) => !open && setSelectedApp(null)}>
        {selectedApp && (
          <DialogContent size="md" className="p-0 overflow-hidden bg-background border-border text-foreground">
            {/* Modal Banner */}
            <div className="relative h-40 w-full overflow-hidden border-b border-border/60">
              {selectedApp.bannerImage ? (
                <img
                  src={selectedApp.bannerImage}
                  alt={selectedApp.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={cn('w-full h-full bg-gradient-to-br', selectedApp.bannerGradient)} />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
            </div>

            {/* Modal Header & Content */}
            <div className="p-6 pt-0 space-y-5 -mt-8 relative z-10">
              <div className="flex items-end justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border border-border ring-4 ring-background',
                      selectedApp.iconBg
                    )}
                  >
                    {selectedApp.iconText}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-lg font-bold text-foreground">
                        {selectedApp.name}
                      </h3>
                      {selectedApp.verified && (
                        <span title={t('Verified App')} className="text-primary text-sm font-bold">
                          ✓
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {selectedApp.author} • {t(selectedApp.category)}
                    </span>
                  </div>
                </div>

                {/* Add to Server button */}
                <SettingsButton
                  variant={isAppInstalled(selectedApp.id) ? 'success' : 'primary'}
                  size="default"
                  onClick={() => handleInstallApp(selectedApp)}
                  disabled={isInstalling || isAppInstalled(selectedApp.id)}
                  className="px-4 shrink-0"
                >
                  {isAppInstalled(selectedApp.id) ? (
                    <span className="flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      {t('Added to Colony')}
                    </span>
                  ) : isInstalling ? (
                    t('Adding...')
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" />
                      {t('Add to Colony')}
                    </span>
                  )}
                </SettingsButton>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <p className="text-xs text-foreground/90 leading-relaxed">
                  {t(selectedApp.longDescription)}
                </p>
              </div>

              {/* Slash Commands */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5" />
                    <span>{t('Slash Commands')}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground">
                    {t('Klik perintah untuk menyalin')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedApp.commands.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => copyToClipboard(cmd)}
                      className="px-2.5 py-1 rounded-md bg-transparent border border-border hover:border-primary/60 text-[11px] text-primary font-mono transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <span>{cmd}</span>
                      <Copy className="w-3 h-3 text-muted-foreground/60" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Permissions */}
              <div className="space-y-2 pt-1 border-t border-border">
                <SettingsFormLabel className="gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  <span>{t('Permissions Requested')}</span>
                </SettingsFormLabel>
                <div className="flex flex-wrap gap-1.5">
                  {selectedApp.permissions.map((perm) => (
                    <SettingsBadge key={perm} tone="default" className="rounded-md">
                      {perm}
                    </SettingsBadge>
                  ))}
                </div>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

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
