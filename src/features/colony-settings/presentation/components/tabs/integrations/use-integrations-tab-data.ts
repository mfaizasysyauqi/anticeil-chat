import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getSocket } from '@/core/providers/socket-provider';
import { webhooksApi, type ColonyWebhook, type FollowedChannelItem } from '@/shared/webhooks';
import type { Colony, ColonyChannel, AntApp } from '@/core/types';
import { coloniesApi } from '@/shared/api/colonies/colonies-api';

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
  const queryClient = useQueryClient();
  const integrationsKey = ['colony-integrations', activeColony?.id ?? ''] as const;
  const [isCreateWebhookOpen, setIsCreateWebhookOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<ColonyWebhook | null>(null);
  const [isSendingTestId, setIsSendingTestId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [followedChannels, setFollowedChannels] = useState<FollowedChannelItem[]>([]);
  const [installedAntApps, setInstalledApps] = useState<AntApp[]>(activeColony.installedAntApps || []);
  const [colonyRoles, setColonyRoles] = useState<Array<{ id: string; name: string; color?: string }>>([]);

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isFollowedChannelsOpen, setIsFollowedChannelsOpen] = useState(false);
  const [isYoutubeModalOpen, setIsYoutubeModalOpen] = useState(false);
  const [managingApp, setManagingApp] = useState<AntApp | null>(null);
  const [isSavingBotPerms, setIsSavingBotPerms] = useState(false);
  const [isRevokingBot, setIsRevokingBot] = useState(false);

  useEffect(() => {
    setInstalledApps(activeColony.installedAntApps || []);
  }, [activeColony.id, activeColony.installedAntApps]);

  const integrationsQuery = useQuery({
    queryKey: integrationsKey,
    queryFn: async () => {
      const [whList, followList, appsList, rolesList] = await Promise.all([
        webhooksApi.getColonyWebhooks(activeColony.id),
        webhooksApi.getFollowedChannels(activeColony.id),
        coloniesApi.getInstalledAntApps(activeColony.id),
        coloniesApi.getRoles(activeColony.id),
      ]);
      return { whList, followList, appsList, rolesList };
    },
    enabled: Boolean(activeColony?.id),
  });

  useEffect(() => {
    const data = integrationsQuery.data;
    if (!data) return;
    setWebhooks(data.whList);
    setFollowedChannels(data.followList);
    if (Array.isArray(data.appsList)) setInstalledApps(data.appsList);
    if (Array.isArray(data.rolesList)) setColonyRoles(data.rolesList);
  }, [integrationsQuery.data]);

  const isLoadingWebhooks = integrationsQuery.isLoading;

  useEffect(() => {
    if (!activeColony?.id) return;
    const socket = getSocket();

    const onWebhookUpdated = (data: { colonyId?: string }) => {
      if (data?.colonyId === activeColony.id) {
        void queryClient.invalidateQueries({ queryKey: ['colony-integrations', activeColony.id] });
      }
    };
    const onFollowUpdated = (data: { colonyId?: string }) => {
      if (data?.colonyId === activeColony.id) {
        void queryClient.invalidateQueries({ queryKey: ['colony-integrations', activeColony.id] });
      }
    };
    const onAppInstalled = (data: { hubId?: string; app?: AntApp }) => {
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

  const createWebhookMutation = useMutation({
    mutationFn: (params: { name: string; channelId: string; avatarUrl?: string }) =>
      webhooksApi.createColonyWebhook(activeColony.id, params),
  });

  const updateWebhookMutation = useMutation({
    mutationFn: (params: {
      webhookId: string;
      updates: Parameters<typeof webhooksApi.updateColonyWebhook>[2];
    }) => webhooksApi.updateColonyWebhook(activeColony.id, params.webhookId, params.updates),
  });

  const deleteWebhookMutation = useMutation({
    mutationFn: (id: string) => webhooksApi.deleteColonyWebhook(activeColony.id, id),
  });

  const sendTestWebhookMutation = useMutation({
    mutationFn: (params: {
      url: string;
      payload: Parameters<typeof webhooksApi.sendWebhookPayload>[1];
    }) => webhooksApi.sendWebhookPayload(params.url, params.payload),
  });

  const refreshWebhooksMutation = useMutation({
    mutationFn: () => webhooksApi.getColonyWebhooks(activeColony.id),
  });

  const updateBotPermsMutation = useMutation({
    mutationFn: (params: {
      appId: string;
      updates: Parameters<typeof coloniesApi.updateColonyAppPermissions>[2];
    }) => coloniesApi.updateColonyAppPermissions(activeColony.id, params.appId, params.updates),
  });

  const uninstallAppMutation = useMutation({
    mutationFn: (appId: string) => coloniesApi.uninstallAntApp(activeColony.id, appId),
  });

  const rolesMutation = useMutation({
    mutationFn: () => coloniesApi.getRoles(activeColony.id),
  });

  const handleCreateWebhook = async (name: string, channelId: string, avatarUrl?: string) => {
    const created = await createWebhookMutation.mutateAsync({ name, channelId, avatarUrl });
    if (created) {
      setWebhooks((prev) => [created, ...prev.filter((w) => w.id !== created.id)]);
      toast.success(t('Webhook "{{name}}" berhasil dibuat!', { name: created.name }));
    } else {
      toast.error(t('Gagal membuat webhook'));
    }
  };

  const handleUpdateWebhook = async (
    webhookId: string,
    updates: { name?: string; channelId?: string; avatarUrl?: string; enabled?: boolean },
  ) => {
    const updated = await updateWebhookMutation.mutateAsync({ webhookId, updates });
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
    const ok = await deleteWebhookMutation.mutateAsync(id);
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
    toast.success(t('URL Webhook berhasil disalin!'));
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const handleSendTestWebhook = async (wh: ColonyWebhook) => {
    setIsSendingTestId(wh.id);
    try {
      const res = await sendTestWebhookMutation.mutateAsync({ url: wh.url, payload: {
        content: t('Uji payload dari webhook **{{webhook}}** untuk Colony **{{colony}}** berhasil diproses.', { webhook: wh.name, colony: activeColony.name }),
        username: wh.name,
        avatar_url: wh.avatarUrl || undefined,
        embeds: [
          {
            title: t('Webhook Ping Terverifikasi'),
            description: t('Target saluran: #{{channel}}', { channel: wh.channelName || channels.find((c) => c.id === wh.channelId)?.name || 'general' }),
          },
        ],
        },
      });
      if (res.ok) {
        toast.success(t('Pesan tes webhook berhasil dikirim ke saluran!'));
        const refreshed = await refreshWebhooksMutation.mutateAsync();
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
      await updateBotPermsMutation.mutateAsync({ appId, updates });
      const next = installedAntApps.map((a) => (a.id === appId ? { ...a, ...updates } : a));
      setInstalledApps(next);
      if (onUpdateColony) {
        await onUpdateColony(activeColony.id, { installedAntApps: next });
      }
      toast.success(t('Izin dan ruang lingkup saluran bot diperbarui!'));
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
      const updated = installedAntApps.filter((a) => a.id !== appId);
      await uninstallAppMutation.mutateAsync(appId);
      setInstalledApps(updated);
      if (onUpdateColony) {
        await onUpdateColony(activeColony.id, { installedAntApps: updated });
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
    const updatedRoles = await rolesMutation.mutateAsync();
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
    installedAntApps,
    setInstalledApps,
    colonyRoles,
    isGuideOpen,
    setIsGuideOpen,
    isFollowedChannelsOpen,
    setIsFollowedChannelsOpen,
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

