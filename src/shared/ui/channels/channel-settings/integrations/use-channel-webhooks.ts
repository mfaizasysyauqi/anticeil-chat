import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getSocket } from '@/core/providers/socket-provider';
import type { ColonyChannel } from '@/core/types';
import {
  webhooksApi,
  type ColonyWebhook,
  type FollowedChannelItem,
} from '@/shared/webhooks';

interface UseChannelWebhooksParams {
  colonyId: string;
  channel: ColonyChannel;
  channels: ColonyChannel[];
  locale: string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelWebhooks({
  colonyId,
  channel,
  channels,
  locale,
  t,
}: UseChannelWebhooksParams) {
  const webhookMutations = {
    createColonyWebhook: useMutation({
      mutationFn: (args: Parameters<typeof webhooksApi.createColonyWebhook>) =>
        webhooksApi.createColonyWebhook(...args),
    }),
    regenerateWebhookToken: useMutation({
      mutationFn: (args: Parameters<typeof webhooksApi.regenerateWebhookToken>) =>
        webhooksApi.regenerateWebhookToken(...args),
    }),
    sendWebhookPayload: useMutation({
      mutationFn: (args: Parameters<typeof webhooksApi.sendWebhookPayload>) =>
        webhooksApi.sendWebhookPayload(...args),
    }),
    getColonyWebhooks: useMutation({
      mutationFn: (args: Parameters<typeof webhooksApi.getColonyWebhooks>) =>
        webhooksApi.getColonyWebhooks(...args),
    }),
    deleteColonyWebhook: useMutation({
      mutationFn: (args: Parameters<typeof webhooksApi.deleteColonyWebhook>) =>
        webhooksApi.deleteColonyWebhook(...args),
    }),
    updateColonyWebhook: useMutation({
      mutationFn: (args: Parameters<typeof webhooksApi.updateColonyWebhook>) =>
        webhooksApi.updateColonyWebhook(...args),
    }),
  };

  const createColonyWebhook = (...args: Parameters<typeof webhooksApi.createColonyWebhook>) =>
    webhookMutations.createColonyWebhook.mutateAsync(args);
  const regenerateWebhookToken = (...args: Parameters<typeof webhooksApi.regenerateWebhookToken>) =>
    webhookMutations.regenerateWebhookToken.mutateAsync(args);
  const sendWebhookPayload = (...args: Parameters<typeof webhooksApi.sendWebhookPayload>) =>
    webhookMutations.sendWebhookPayload.mutateAsync(args);
  const getColonyWebhooks = (...args: Parameters<typeof webhooksApi.getColonyWebhooks>) =>
    webhookMutations.getColonyWebhooks.mutateAsync(args);
  const deleteColonyWebhook = (...args: Parameters<typeof webhooksApi.deleteColonyWebhook>) =>
    webhookMutations.deleteColonyWebhook.mutateAsync(args);
  const updateColonyWebhook = (...args: Parameters<typeof webhooksApi.updateColonyWebhook>) =>
    webhookMutations.updateColonyWebhook.mutateAsync(args);
  const [subView, setSubView] = useState<'root' | 'webhooks'>('root');

  const [webhooks, setWebhooks] = useState<ColonyWebhook[]>([]);
  const [followedChannels, setFollowedChannels] = useState<FollowedChannelItem[]>([]);
  const [expandedWebhookId, setExpandedWebhookId] = useState<string | null>(null);
  const [copiedWebhookId, setCopiedWebhookId] = useState<string | null>(null);

  const [draftEdits, setDraftEdits] = useState<Record<string, Partial<ColonyWebhook>>>({});
  const [isSaving, setIsSaving] = useState(false);

  const [isFollowedDialogOpen, setIsFollowedDialogOpen] = useState(false);
  const [isLearnMoreIntegrationsOpen, setIsLearnMoreIntegrationsOpen] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadWebhookId, setActiveUploadWebhookId] = useState<string | null>(null);

  const availableChannels = useMemo(() => {
    if (channels && channels.length > 0) return channels;
    return [channel];
  }, [channels, channel]);

  useEffect(() => {
    let isMounted = true;
    const cacheKey = `colony_webhooks_${colonyId}_${channel.id}`;
    const cached = localStorage.getItem(cacheKey);
    let initialList: ColonyWebhook[] = [];

    if (cached) {
      try {
        initialList = JSON.parse(cached);
        if (Array.isArray(initialList) && initialList.length > 0) {
          setWebhooks(initialList);
        }
      } catch {
      }
    }

    webhooksApi.getColonyWebhooks(colonyId).then((res) => {
      if (!isMounted) return;
      if (Array.isArray(res)) {
        const forChannel = res.filter((w) => !w.channelId || w.channelId === channel.id);
        setWebhooks(forChannel);
        localStorage.setItem(cacheKey, JSON.stringify(forChannel));
      }
    });

    webhooksApi.getFollowedChannels(colonyId, channel.id).then((items) => {
      if (isMounted) setFollowedChannels(items);
    });

    return () => {
      isMounted = false;
    };
  }, [colonyId, channel.id, channel.name]);

  useEffect(() => {
    const socket = getSocket();
    const onFollowUpdated = (data: { colonyId?: string }) => {
      if (data?.colonyId !== colonyId) return;
      webhooksApi
        .getFollowedChannels(colonyId, channel.id)
        .then((items) => setFollowedChannels(items));
    };

    socket.on('COLONY_FOLLOWED_CHANNEL_UPDATED', onFollowUpdated);

    return () => {
      socket.off('COLONY_FOLLOWED_CHANNEL_UPDATED', onFollowUpdated);
    };
  }, [colonyId, channel.id]);

  const saveLocalWebhooks = (newList: ColonyWebhook[]) => {
    setWebhooks(newList);
    localStorage.setItem(`colony_webhooks_${colonyId}_${channel.id}`, JSON.stringify(newList));
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString(locale === 'en' ? 'en-US' : 'id-ID', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const handleCreateWebhook = async () => {
    const botNames = ['AntBot', 'Scout Ant', 'Worker Ant', 'Relay Ant'];
    const defaultName =
      webhooks.length < botNames.length
        ? botNames[webhooks.length]
        : `AntBot ${webhooks.length + 1}`;
    const created = await createColonyWebhook(colonyId, {
      name: defaultName,
      channelId: channel.id,
    });
    if (!created || !created.id) {
      toast.error(t('Gagal membuat webhook di server.'));
      return;
    }

    const updated = [created, ...webhooks];
    saveLocalWebhooks(updated);
    setExpandedWebhookId(created.id);
    setSubView('webhooks');
    toast.success(t('Webhook berhasil dibuat!'));
  };

  const handleCopyWebhookUrl = (hook: ColonyWebhook) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com';
    const rawUrl = hook.url || `/api/v1/webhooks/${hook.id}/${hook.token}`;
    const targetUrl = rawUrl.startsWith('http') ? rawUrl : `${origin}${rawUrl}`;
    navigator.clipboard.writeText(targetUrl);
    setCopiedWebhookId(hook.id);
    toast.success(t('URL Webhook berhasil disalin!'));
    setTimeout(() => {
      setCopiedWebhookId(null);
    }, 2000);
  };

  const handleRegenerateToken = async (hookId: string) => {
    const updated = await regenerateWebhookToken(colonyId, hookId);
    if (!updated) {
      toast.error(t('Gagal memperbarui token webhook.'));
      return;
    }
    saveLocalWebhooks(webhooks.map((w) => (w.id === hookId ? updated : w)));
    toast.success(t('Token webhook diperbarui. URL lama tidak lagi berlaku.'));
  };

  const handleTestWebhook = async (hook: ColonyWebhook) => {
    const res = await sendWebhookPayload(hook.url, {
      content: `Uji pengiriman webhook **${hook.name}** ke saluran #${channel.name}.`,
      username: hook.name,
      avatar_url: hook.avatarUrl || undefined,
    });
    if (res.ok) {
      toast.success(t('Pesan tes webhook berhasil dikirim!'));
      const fresh = await getColonyWebhooks(colonyId);
      if (Array.isArray(fresh)) saveLocalWebhooks(fresh);
    } else {
      toast.error(res.error || t('Gagal mengirim tes webhook.'));
    }
  };

  const handleDeleteWebhook = async (hookId: string) => {
    const ok = await deleteColonyWebhook(colonyId, hookId);
    if (!ok) {
      toast.error(t('Gagal menghapus webhook di server.'));
      return;
    }
    const updated = webhooks.filter((w) => w.id !== hookId);
    saveLocalWebhooks(updated);
    if (expandedWebhookId === hookId) {
      setExpandedWebhookId(null);
    }
    if (draftEdits[hookId]) {
      const nextEdits = { ...draftEdits };
      delete nextEdits[hookId];
      setDraftEdits(nextEdits);
    }
    toast.success(t('Webhook telah dihapus.'));
  };

  const handleDraftChange = (hookId: string, field: keyof ColonyWebhook, value: any) => {
    setDraftEdits((prev) => ({
      ...prev,
      [hookId]: {
        ...(prev[hookId] || {}),
        [field]: value,
      },
    }));
  };

  const handleSaveWebhook = async (hookId: string) => {
    const edits = draftEdits[hookId];
    if (!edits) return;

    setIsSaving(true);
    try {
      const saved = await updateColonyWebhook(colonyId, hookId, edits);
      if (!saved) {
        toast.error(t('Gagal menyimpan pengaturan webhook!'));
        return;
      }
      const updated = webhooks.map((w) =>
        w.id === hookId ? { ...w, ...edits, ...saved } : w,
      );
      saveLocalWebhooks(updated);

      const nextEdits = { ...draftEdits };
      delete nextEdits[hookId];
      setDraftEdits(nextEdits);

      toast.success(t('Pengaturan webhook berhasil disimpan!'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDraft = (hookId: string) => {
    const nextEdits = { ...draftEdits };
    delete nextEdits[hookId];
    setDraftEdits(nextEdits);
  };

  const handleUploadAvatarClick = (hookId: string) => {
    setActiveUploadWebhookId(hookId);
    if (avatarInputRef.current) {
      avatarInputRef.current.value = '';
      avatarInputRef.current.click();
    }
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeUploadWebhookId) return;

    if (file.size > 2 * 1024 * 1024) {
      toast.error(t('Ukuran avatar terlalu besar! Maksimal 2MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (dataUrl) {
        handleDraftChange(activeUploadWebhookId, 'avatarUrl', dataUrl);
        toast.success(t('Avatar webhook diperbarui. Klik Simpan untuk menerapkan.'));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateOrOpenWebhooks = () => {
    if (webhooks.length === 0) {
      handleCreateWebhook();
    } else {
      setSubView('webhooks');
      if (!expandedWebhookId && webhooks.length > 0) {
        setExpandedWebhookId(webhooks[0].id);
      }
    }
  };

  const activeDraft = expandedWebhookId ? draftEdits[expandedWebhookId] : null;
  const hasUnsavedChanges = !!activeDraft && Object.keys(activeDraft).length > 0;

  return {
    subView,
    setSubView,
    webhooks,
    followedChannels,
    setFollowedChannels,
    expandedWebhookId,
    setExpandedWebhookId,
    copiedWebhookId,
    draftEdits,
    isSaving,
    isFollowedDialogOpen,
    setIsFollowedDialogOpen,
    isLearnMoreIntegrationsOpen,
    setIsLearnMoreIntegrationsOpen,
    avatarInputRef,
    availableChannels,
    formatDate,
    handleCreateWebhook,
    handleCopyWebhookUrl,
    handleRegenerateToken,
    handleTestWebhook,
    handleDeleteWebhook,
    handleDraftChange,
    handleSaveWebhook,
    handleResetDraft,
    handleUploadAvatarClick,
    handleAvatarFileChange,
    handleCreateOrOpenWebhooks,
    hasUnsavedChanges,
  };
}
