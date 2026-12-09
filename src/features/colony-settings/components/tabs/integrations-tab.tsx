import React, { useState, useEffect } from 'react';
import {
  Webhook,
  Radio,
  Plus,
  Trash2,
  Copy,
  Check,
  Send,
  Search,
  Pencil,
  Sliders,
  Hash,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsCard,
  SettingsListCard,
  SettingsListRow,
  SettingsBadge,
  SettingsEmptyState,
} from '@/components/ui/settings-ui';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { getSocket } from '@/providers/socket-provider';
import { webhooksApi, type ColonyWebhook, type FollowedChannelItem } from '@/features/webhooks/api/webhooks-api';
import type { Colony, ColonyChannel, ColonyApp } from '@/chat/chat-types';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import {
  CreateWebhookDialog,
  FollowedChannelsDialog,
  IntegrationsGuideDialog,
  ManageBotPermissionsDialog,
  TwitchIntegrationModal,
  YoutubeIntegrationModal,
} from './integrations/integrations-modals';

interface IntegrationsTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onNavigateSection?: (section: string) => void;
  onClose?: () => void;
  onOpenWebhooks?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function IntegrationsTab({
  activeColony,
  channels = [],
  onUpdateColony,
  onNavigateSection,
  t,
}: IntegrationsTabProps) {
  const [webhooks, setWebhooks] = useState<ColonyWebhook[]>([]);
  const [isLoadingWebhooks, setIsLoadingWebhooks] = useState(false);
  const [isCreateWebhookOpen, setIsCreateWebhookOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<ColonyWebhook | null>(null);
  const [isSendingTestId, setIsSendingTestId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [followedChannels, setFollowedChannels] = useState<FollowedChannelItem[]>([]);
  const [installedApps, setInstalledApps] = useState<ColonyApp[]>(activeColony.installedApps || []);
  const [colonyRoles, setColonyRoles] = useState<Array<{ id: string; name: string; color?: string }>>([]);

  // Modals State
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isFollowedChannelsOpen, setIsFollowedChannelsOpen] = useState(false);
  const [isTwitchModalOpen, setIsTwitchModalOpen] = useState(false);
  const [isYoutubeModalOpen, setIsYoutubeModalOpen] = useState(false);
  const [managingApp, setManagingApp] = useState<ColonyApp | null>(null);
  const [isSavingBotPerms, setIsSavingBotPerms] = useState(false);
  const [isRevokingBot, setIsRevokingBot] = useState(false);

  useEffect(() => {
    setInstalledApps(activeColony.installedApps || []);
  }, [activeColony.id, activeColony.installedApps]);

  useEffect(() => {
    if (!activeColony?.id) return;
    let mounted = true;
    setIsLoadingWebhooks(true);

    Promise.all([
      webhooksApi.getColonyWebhooks(activeColony.id),
      webhooksApi.getFollowedChannels(activeColony.id),
      coloniesApi.getColonyApps(activeColony.id),
      coloniesApi.getRoles(activeColony.id),
    ])
      .then(([whList, followList, appsList, rolesList]) => {
        if (!mounted) return;
        setWebhooks(whList);
        setFollowedChannels(followList);
        if (Array.isArray(appsList)) setInstalledApps(appsList);
        if (Array.isArray(rolesList)) setColonyRoles(rolesList);
      })
      .finally(() => {
        if (mounted) setIsLoadingWebhooks(false);
      });

    return () => {
      mounted = false;
    };
  }, [activeColony?.id]);

  // Real-time WebSocket updates
  useEffect(() => {
    if (!activeColony?.id) return;
    const socket = getSocket();

    const onWebhookUpdated = (data: { colonyId?: string }) => {
      if (data?.colonyId === activeColony.id) {
        void webhooksApi.getColonyWebhooks(activeColony.id).then(setWebhooks);
      }
    };
    const onFollowUpdated = (data: { colonyId?: string }) => {
      if (data?.colonyId === activeColony.id) {
        void webhooksApi.getFollowedChannels(activeColony.id).then(setFollowedChannels);
      }
    };
    const onAppInstalled = (data: { hubId?: string; app?: ColonyApp }) => {
      if (data?.hubId === activeColony.id && data.app) {
        setInstalledApps((prev) => [data.app!, ...prev.filter((a) => a.id !== data.app!.id)]);
      }
    };
    const onAppUninstalled = (data: { hubId?: string; appId?: string }) => {
      if (data?.hubId === activeColony.id && data.appId) {
        setInstalledApps((prev) => prev.filter((a) => a.id !== data.appId));
      }
    };
    const onAppUpdated = (data: {
      hubId?: string;
      appId?: string;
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

    socket.on('COLONY_WEBHOOK_UPDATED', onWebhookUpdated);
    socket.on('COLONY_FOLLOWED_CHANNEL_UPDATED', onFollowUpdated);
    socket.on('COLONY_APP_INSTALLED', onAppInstalled);
    socket.on('COLONY_APP_UNINSTALLED', onAppUninstalled);
    socket.on('COLONY_APP_UPDATED', onAppUpdated);

    return () => {
      socket.off('COLONY_WEBHOOK_UPDATED', onWebhookUpdated);
      socket.off('COLONY_FOLLOWED_CHANNEL_UPDATED', onFollowUpdated);
      socket.off('COLONY_APP_INSTALLED', onAppInstalled);
      socket.off('COLONY_APP_UNINSTALLED', onAppUninstalled);
      socket.off('COLONY_APP_UPDATED', onAppUpdated);
    };
  }, [activeColony?.id]);

  const handleCreateWebhook = async (name: string, channelId: string, avatarUrl?: string) => {
    const created = await webhooksApi.createColonyWebhook(activeColony.id, {
      name,
      channelId,
      avatarUrl,
    });
    if (created) {
      setWebhooks((prev) => [created, ...prev.filter((w) => w.id !== created.id)]);
      toast.success(t('Webhook "{{name}}" berhasil dibuat! 🪝', { name: created.name }));
    } else {
      toast.error(t('Gagal membuat webhook'));
    }
  };

  const handleUpdateWebhook = async (
    webhookId: string,
    updates: { name?: string; channelId?: string; avatarUrl?: string; enabled?: boolean },
  ) => {
    const updated = await webhooksApi.updateColonyWebhook(activeColony.id, webhookId, updates);
    if (updated) {
      setWebhooks((prev) =>
        prev.map((w) => (w.id === webhookId ? { ...w, ...updates, ...updated } : w)),
      );
      toast.success(t('Pengaturan webhook berhasil diperbarui!'));
    } else {
      toast.error(t('Gagal memperbarui webhook'));
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    const ok = await webhooksApi.deleteColonyWebhook(activeColony.id, id);
    if (ok) {
      setWebhooks((prev) => prev.filter((w) => w.id !== id));
      toast.info(t('Webhook telah dihapus.'));
    } else {
      toast.error(t('Gagal menghapus webhook'));
    }
  };

  const handleCopyWebhookUrl = (url: string) => {
    const fullUrl = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedUrl(url);
    toast.success(t('URL Webhook berhasil disalin! 📋'));
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const handleSendTestWebhook = async (wh: ColonyWebhook) => {
    setIsSendingTestId(wh.id);
    try {
      const res = await webhooksApi.sendWebhookPayload(wh.url, {
        content: t('Uji payload dari webhook **{{webhook}}** untuk Colony **{{colony}}** berhasil diproses.', { webhook: wh.name, colony: activeColony.name }),
        username: wh.name,
        avatar_url: wh.avatarUrl || undefined,
        embeds: [
          {
            title: t('Webhook Ping Terverifikasi'),
            description: t('Target saluran: #{{channel}}', { channel: wh.channelName || channels.find((c) => c.id === wh.channelId)?.name || 'general' }),
          },
        ],
      });
      if (res.ok) {
        toast.success(t('Pesan tes webhook berhasil dikirim ke saluran! 🎉'));
        const refreshed = await webhooksApi.getColonyWebhooks(activeColony.id);
        setWebhooks(refreshed);
      } else {
        toast.error(res.error || t('Gagal mengirim tes webhook'));
      }
    } finally {
      setIsSendingTestId(null);
    }
  };

  const handleSaveBotPermissions = async (
    appId: string,
    updates: { permissions: string[]; allowedChannels: string[]; enabled: boolean },
  ) => {
    setIsSavingBotPerms(true);
    try {
      await coloniesApi.updateColonyAppPermissions(activeColony.id, appId, updates);
      const next = installedApps.map((a) => (a.id === appId ? { ...a, ...updates } : a));
      setInstalledApps(next);
      if (onUpdateColony) {
        await onUpdateColony(activeColony.id, { installedApps: next });
      }
      toast.success(t('Izin dan ruang lingkup saluran bot diperbarui! 🛡️'));
      setManagingApp(null);
    } catch {
      toast.error(t('Gagal memperbarui izin bot'));
    } finally {
      setIsSavingBotPerms(false);
    }
  };

  const handleRemoveApp = async (appId: string, appName: string) => {
    setIsRevokingBot(true);
    try {
      const updated = installedApps.filter((a) => a.id !== appId);
      await coloniesApi.uninstallColonyApp(activeColony.id, appId);
      setInstalledApps(updated);
      if (onUpdateColony) {
        await onUpdateColony(activeColony.id, { installedApps: updated });
      }
      setManagingApp(null);
      toast.success(t('{{appName}} telah dihapus dari colony.', { appName }));
    } catch {
      toast.error(t('Gagal menghapus aplikasi'));
    } finally {
      setIsRevokingBot(false);
    }
  };

  const twitchCfg = activeColony.integrations?.twitch;
  const youtubeCfg = activeColony.integrations?.youtube;
  const isTwitchConnected = Boolean(twitchCfg?.connected);
  const isYoutubeConnected = Boolean(youtubeCfg?.connected);

  const handleCreatorUpdated = async (nextIntegrations: Colony['integrations']) => {
    if (onUpdateColony) {
      await onUpdateColony(activeColony.id, { integrations: nextIntegrations });
    }
    const updatedRoles = await coloniesApi.getRoles(activeColony.id);
    if (Array.isArray(updatedRoles)) setColonyRoles(updatedRoles);
  };

  return (
    <div className="space-y-8 w-full">
      <SettingsPageHeader
        title={t('Integrations')}
        description={
          <>
            {t('Customize your colony with integrations. Manage webhooks, followed channels, and apps, as well as Twitch and YouTube settings for creators.')}{' '}
            <button
              type="button"
              onClick={() => setIsGuideOpen(true)}
              className="text-primary hover:underline font-semibold cursor-pointer inline"
            >
              {t('Learn more about managing integrations.')}
            </button>
          </>
        }
      />

      {/* 4 Integration Action Cards */}
      <div className="space-y-3">
        {/* 1. Webhooks Card */}
        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
              <Webhook className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">{t('Webhooks')}</h3>
              <p className="text-xs text-muted-foreground">
                {isLoadingWebhooks ? t('Memuat...') : t('{{count}} webhooks', { count: webhooks.length })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="primary"
            size="default"
            onClick={() => {
              setEditingWebhook(null);
              setIsCreateWebhookOpen(true);
            }}
            className="shrink-0"
          >
            {t('Create Webhook')}
          </SettingsButton>
        </SettingsCard>

        {/* Webhooks Expanded List */}
        {webhooks.length > 0 && (
          <div className="pl-4 space-y-2 border-l border-border ml-4">
            {webhooks.map((wh) => {
              const isEnabled = wh.enabled !== false;
              return (
                <SettingsCard
                  key={wh.id}
                  padding="sm"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {wh.avatarUrl ? (
                      <img src={wh.avatarUrl} alt={wh.name} className="size-8 rounded-lg object-cover border border-border" />
                    ) : (
                      <div className="size-8 rounded-lg border border-primary/50 bg-transparent flex items-center justify-center text-primary text-xs font-bold">
                        🪝
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-foreground truncate">{wh.name}</span>
                        <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                          {isEnabled ? t('Aktif') : t('Dijeda')}
                        </SettingsBadge>
                        {typeof wh.deliveryCount === 'number' && wh.deliveryCount > 0 && (
                          <SettingsBadge tone="default">
                            {wh.deliveryCount}x
                          </SettingsBadge>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground truncate block font-mono">
                        #{wh.channelName || channels.find((c) => c.id === wh.channelId)?.name || 'general'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <Switch
                      checked={isEnabled}
                      onCheckedChange={(checked) => void handleUpdateWebhook(wh.id, { enabled: checked })}
                      title={isEnabled ? t('Nonaktifkan webhook') : t('Aktifkan webhook')}
                    />
                    <SettingsButton
                      size="xs"
                      variant="outline"
                      onClick={() => handleSendTestWebhook(wh)}
                      disabled={isSendingTestId === wh.id}
                    >
                      <Send className="w-3 h-3" />
                      <span>{isSendingTestId === wh.id ? '...' : t('Test')}</span>
                    </SettingsButton>
                    <SettingsButton
                      size="xs"
                      variant={copiedUrl === wh.url ? 'success' : 'outline'}
                      onClick={() => handleCopyWebhookUrl(wh.url)}
                    >
                      {copiedUrl === wh.url ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{t('Copy URL')}</span>
                    </SettingsButton>
                    <SettingsButton
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        setEditingWebhook(wh);
                        setIsCreateWebhookOpen(true);
                      }}
                      title={t('Edit Webhook')}
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{t('Edit')}</span>
                    </SettingsButton>
                    <SettingsButton
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => handleDeleteWebhook(wh.id)}
                      className="hover:text-destructive hover:border-destructive/40"
                      title={t('Hapus Webhook')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </SettingsButton>
                  </div>
                </SettingsCard>
              );
            })}
          </div>
        )}

        {/* 2. Channels Followed Card */}
        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-border bg-transparent flex items-center justify-center text-muted-foreground shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">{t('Channels Followed')}</h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} saluran', { count: followedChannels.length })} •{' '}
                {t('{{count}} aktif meneruskan', {
                  count: followedChannels.filter((f) => f.enabled !== false).length,
                })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="outline"
            size="default"
            onClick={() => setIsFollowedChannelsOpen(true)}
            className="shrink-0"
          >
            {followedChannels.length > 0 ? t('Manage') : t('Follow Channel')}
          </SettingsButton>
        </SettingsCard>

        {/* 3. Twitch Card */}
        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-brand-twitch/60 bg-transparent flex items-center justify-center text-brand-twitch shrink-0">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">{t('Twitch')}</h3>
              <p className="text-xs text-muted-foreground">
                {isTwitchConnected
                  ? `${t('Terhubung ke {{target}} • {{role}}', {
                      target: twitchCfg?.displayTitle || twitchCfg?.accountName || '',
                      role: twitchCfg?.roleName || t('Sinkronisasi role aktif'),
                    })}${
                      twitchCfg?.syncedEmotesCount
                        ? ` • ${t('{{count}} emote', { count: twitchCfg.syncedEmotesCount })}`
                        : ''
                    }`
                  : t('Sync your subscribers to roles and unlock your Twitch emotes')}
              </p>
            </div>
          </div>

          <SettingsButton
            variant={isTwitchConnected ? 'primary' : 'outline'}
            size="default"
            onClick={() => setIsTwitchModalOpen(true)}
            className="shrink-0"
          >
            {isTwitchConnected ? t('Manage Twitch') : t('Connect Twitch')}
          </SettingsButton>
        </SettingsCard>

        {/* 4. YouTube Card */}
        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-destructive/60 bg-transparent flex items-center justify-center text-destructive shrink-0">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">{t('YouTube')}</h3>
              <p className="text-xs text-muted-foreground">
                {isYoutubeConnected
                  ? t('Terhubung ke {{target}} • {{role}}', {
                      target: youtubeCfg?.displayTitle || youtubeCfg?.channelName || '',
                      role: youtubeCfg?.roleName || t('Sinkronisasi membership aktif'),
                    })
                  : t('Sync your channel members to roles and create an exclusive experience')}
              </p>
            </div>
          </div>

          <SettingsButton
            variant={isYoutubeConnected ? 'primary' : 'outline'}
            size="default"
            onClick={() => setIsYoutubeModalOpen(true)}
            className="shrink-0"
          >
            {isYoutubeConnected ? t('Manage YouTube') : t('Connect YouTube')}
          </SettingsButton>
        </SettingsCard>
      </div>

      {/* SECTION 2: Bots and Apps */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground">{t('Bots and Apps')}</h3>
          {onNavigateSection && (
            <SettingsButton
              size="xs"
              variant="ghost"
              onClick={() => onNavigateSection('app-directory')}
              className="text-primary hover:text-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Add Apps')}</span>
            </SettingsButton>
          )}
        </div>

        {installedApps.length === 0 ? (
          <SettingsEmptyState
            dashed={false}
            icon={<Search className="w-5 h-5 text-primary" />}
            title={t("You don't have any apps yet!")}
            description={
              <>
                {t('Visit the')}{' '}
                <button
                  type="button"
                  onClick={() => onNavigateSection?.('app-directory')}
                  className="text-primary hover:underline font-semibold cursor-pointer"
                >
                  {t('App Directory')}
                </button>{' '}
                {t('to add apps to your colony')}
              </>
            }
          />
        ) : (
          <SettingsListCard>
            {installedApps.map((app) => {
              const isEnabled = app.enabled !== false;
              const scopeCount = app.allowedChannels?.length || 0;
              return (
                <SettingsListRow
                  key={app.id}
                  interactive
                  className="flex-col sm:flex-row sm:items-center items-start gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl border border-border bg-transparent flex items-center justify-center text-lg shrink-0">
                      {app.icon || '🤖'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-foreground truncate">{app.name}</span>
                        {app.verified && (
                          <span className="text-primary text-xs font-bold" title={t('Bot Terverifikasi')}>
                            ✓
                          </span>
                        )}
                        <SettingsBadge className="rounded-sm py-0">{app.category}</SettingsBadge>
                        <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                          <span className={cn('w-1.5 h-1.5 rounded-full', isEnabled ? 'bg-success' : 'bg-muted-foreground')} />
                          {isEnabled ? t('Active') : t('Disabled')}
                        </SettingsBadge>
                        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Hash className="w-3 h-3" />
                          {scopeCount === 0
                            ? t('All Channels')
                            : t('{{count}} saluran', { count: scopeCount })}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate max-w-md mt-0.5">
                        {app.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <SettingsButton
                      size="xs"
                      variant="outline"
                      onClick={() => setManagingApp(app)}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>{t('Manage')}</span>
                    </SettingsButton>
                    <SettingsButton
                      size="xs"
                      variant="destructive"
                      onClick={() => handleRemoveApp(app.id, app.name)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Remove')}</span>
                    </SettingsButton>
                  </div>
                </SettingsListRow>
              );
            })}
          </SettingsListCard>
        )}
      </div>

      <IntegrationsGuideDialog
        isOpen={isGuideOpen}
        onOpenChange={setIsGuideOpen}
        sampleWebhookUrl={webhooks[0]?.url}
        t={t}
      />

      <CreateWebhookDialog
        isOpen={isCreateWebhookOpen}
        onOpenChange={(open) => {
          setIsCreateWebhookOpen(open);
          if (!open) setEditingWebhook(null);
        }}
        colonyId={activeColony.id}
        channels={channels}
        onCreateWebhook={handleCreateWebhook}
        initialWebhook={editingWebhook}
        onUpdateWebhook={handleUpdateWebhook}
        onWebhookRegenerated={(updatedWh) => {
          setWebhooks((prev) => prev.map((w) => (w.id === updatedWh.id ? updatedWh : w)));
          setEditingWebhook(updatedWh);
        }}
        t={t}
      />

      <FollowedChannelsDialog
        isOpen={isFollowedChannelsOpen}
        onOpenChange={setIsFollowedChannelsOpen}
        colonyId={activeColony.id}
        channels={channels}
        onChanged={setFollowedChannels}
        t={t}
      />

      <TwitchIntegrationModal
        isOpen={isTwitchModalOpen}
        onOpenChange={setIsTwitchModalOpen}
        colonyId={activeColony.id}
        channels={channels}
        roles={colonyRoles}
        initialConfig={twitchCfg}
        onUpdated={handleCreatorUpdated}
        t={t}
      />

      <YoutubeIntegrationModal
        isOpen={isYoutubeModalOpen}
        onOpenChange={setIsYoutubeModalOpen}
        colonyId={activeColony.id}
        channels={channels}
        roles={colonyRoles}
        initialConfig={youtubeCfg}
        onUpdated={handleCreatorUpdated}
        t={t}
      />

      <ManageBotPermissionsDialog
        managingApp={managingApp}
        channels={channels}
        isSaving={isSavingBotPerms}
        isRevoking={isRevokingBot}
        onClose={() => setManagingApp(null)}
        onSave={handleSaveBotPermissions}
        onUninstall={handleRemoveApp}
        t={t}
      />
    </div>
  );
}
