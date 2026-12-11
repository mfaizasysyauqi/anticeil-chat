import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { getSocket } from '@/core/providers/socket-provider';
import { webhooksApi, type ColonyWebhook, type FollowedChannelItem } from '@/features/webhooks/index';
import type { Colony, ColonyChannel, ColonyApp } from '@/features/chat/domain/entities/chat-types';
import { coloniesApi } from '@/features/colonies/api/colonies-api';

interface UseIntegrationsTabDataParams {
  activeColony: Colony;
  channels: ColonyChannel[];
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useIntegrationsTabData({
  activeColony,
  channels,
  onUpdateColony,
  t,
}: UseIntegrationsTabDataParams) {
  const [webhooks, setWebhooks] = useState<ColonyWebhook[]>([]);
  const [isLoadingWebhooks, setIsLoadingWebhooks] = useState(false);
  const [isCreateWebhookOpen, setIsCreateWebhookOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<ColonyWebhook | null>(null);
  const [isSendingTestId, setIsSendingTestId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [followedChannels, setFollowedChannels] = useState<FollowedChannelItem[]>([]);
  const [installedApps, setInstalledApps] = useState<ColonyApp[]>(activeColony.installedApps || []);
  const [colonyRoles, setColonyRoles] = useState<Array<{ id: string; name: string; color?: string }>>([]);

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

  const handleCreatorUpdated = async (nextIntegrations: Colony['integrations']) => {
    if (onUpdateColony) {
      await onUpdateColony(activeColony.id, { integrations: nextIntegrations });
    }
    const updatedRoles = await coloniesApi.getRoles(activeColony.id);
    if (Array.isArray(updatedRoles)) setColonyRoles(updatedRoles);
  };

  return {
    webhooks,
    setWebhooks,
    isLoadingWebhooks,
    isCreateWebhookOpen,
    setIsCreateWebhookOpen,
    editingWebhook,
    setEditingWebhook,
    isSendingTestId,
    copiedUrl,
    followedChannels,
    setFollowedChannels,
    installedApps,
    setInstalledApps,
    colonyRoles,
    isGuideOpen,
    setIsGuideOpen,
    isFollowedChannelsOpen,
    setIsFollowedChannelsOpen,
    isTwitchModalOpen,
    setIsTwitchModalOpen,
    isYoutubeModalOpen,
    setIsYoutubeModalOpen,
    managingApp,
    setManagingApp,
    isSavingBotPerms,
    isRevokingBot,
    handleCreateWebhook,
    handleUpdateWebhook,
    handleDeleteWebhook,
    handleCopyWebhookUrl,
    handleSendTestWebhook,
    handleSaveBotPermissions,
    handleRemoveApp,
    handleCreatorUpdated,
  };
}
