import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Check,
  Camera,
  ExternalLink,
  Hash,
  RefreshCw,
  Send,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsSelectTrigger,
  SettingsSelectContent,
  SettingsEmptyState,
} from '@/components/ui/settings-ui';
import { FloatingSaveBar } from '@/components/ui/floating-save-bar';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import type { Colony, ColonyChannel } from '@/chat/chat-types';
import {
  webhooksApi,
  type ColonyWebhook,
  type FollowedChannelItem,
} from '@/features/webhooks/api/webhooks-api';
import {
  FollowedChannelsDialog,
  IntegrationsGuideDialog,
} from '@/features/colony-settings/components/tabs/integrations/integrations-modals';
import { Switch } from '@/components/ui/switch';

export interface ChannelIntegrationsTabProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  channels?: ColonyChannel[];
}

// Discord Clyde SVG Icon
function DiscordClydeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09-.01-.02-.04-.03-.07-.03-1.5.26-2.93.71-4.27 1.33-.01 0-.02.01-.03.02-2.72 4.07-3.47 8.03-3.1 11.95 0 .02.01.04.03.05 1.8 1.32 3.53 2.12 5.24 2.65.03.01.06 0 .07-.02.4-.55.76-1.13 1.07-1.74.02-.04 0-.08-.04-.09-.57-.22-1.11-.48-1.64-.78-.04-.02-.04-.08-.01-.11.11-.08.22-.17.33-.25.02-.02.05-.02.07-.01 3.44 1.57 7.15 1.57 10.55 0 .02-.01.05-.01.07.01.11.09.22.17.33.26.04.03.04.09-.01.11-.52.31-1.07.56-1.64.78-.04.01-.05.06-.04.09.32.61.68 1.19 1.07 1.74.02.02.04.03.07.02 1.72-.53 3.45-1.33 5.25-2.65.02-.01.03-.03.03-.05.44-4.53-.73-8.46-3.1-11.95-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.83 2.12-1.89 2.12z" />
    </svg>
  );
}

export function ChannelIntegrationsTab({
  channel,
  activeColony,
  channels = [],
}: ChannelIntegrationsTabProps) {
  const { t, locale } = useTranslation();
  const colonyId = activeColony?.id || channel.colonyId || 'anticeil';
  const authorName = activeColony?.name
    ? `_${activeColony.name.toLowerCase().replace(/\s+/g, '_')}_`
    : '_anticeil_colony_';

  // Navigation Subview
  const [subView, setSubView] = useState<'root' | 'webhooks'>('root');

  // Webhooks & Followed Channels State
  const [webhooks, setWebhooks] = useState<ColonyWebhook[]>([]);
  const [followedChannels, setFollowedChannels] = useState<FollowedChannelItem[]>([]);
  const [expandedWebhookId, setExpandedWebhookId] = useState<string | null>(null);
  const [copiedWebhookId, setCopiedWebhookId] = useState<string | null>(null);

  // Unsaved Webhook draft edits
  const [draftEdits, setDraftEdits] = useState<Record<string, Partial<ColonyWebhook>>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Modals
  const [isFollowedDialogOpen, setIsFollowedDialogOpen] = useState(false);
  const [isLearnMoreIntegrationsOpen, setIsLearnMoreIntegrationsOpen] = useState(false);

  // File input ref for avatar uploads
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadWebhookId, setActiveUploadWebhookId] = useState<string | null>(null);

  // Channels list for dropdown
  const availableChannels = useMemo(() => {
    if (channels && channels.length > 0) return channels;
    return [channel];
  }, [channels, channel]);

  // Load webhooks from API & local cache (scoped to this channel)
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
        // ignore parse error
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

  // Helper to persist webhooks locally
  const saveLocalWebhooks = (newList: ColonyWebhook[]) => {
    setWebhooks(newList);
    localStorage.setItem(`colony_webhooks_${colonyId}_${channel.id}`, JSON.stringify(newList));
  };

  // Format date helper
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

  // Create new webhook (server-first so ID & token match Postgres)
  const handleCreateWebhook = async () => {
    const defaultName = webhooks.length === 0 ? 'Spidey Bot' : `Captain Hook ${webhooks.length + 1}`;
    const created = await webhooksApi.createColonyWebhook(colonyId, {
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
    toast.success(t('Webhook berhasil dibuat! 🎉'));
  };

  // Copy webhook URL
  const handleCopyWebhookUrl = (hook: ColonyWebhook) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com';
    const rawUrl = hook.url || `/api/v1/webhooks/${hook.id}/${hook.token}`;
    const targetUrl = rawUrl.startsWith('http') ? rawUrl : `${origin}${rawUrl}`;
    navigator.clipboard.writeText(targetUrl);
    setCopiedWebhookId(hook.id);
    toast.success(t('URL Webhook berhasil disalin! 📋'));
    setTimeout(() => {
      setCopiedWebhookId(null);
    }, 2000);
  };

  const handleRegenerateToken = async (hookId: string) => {
    const updated = await webhooksApi.regenerateWebhookToken(colonyId, hookId);
    if (!updated) {
      toast.error(t('Gagal memperbarui token webhook.'));
      return;
    }
    saveLocalWebhooks(webhooks.map((w) => (w.id === hookId ? updated : w)));
    toast.success(t('Token webhook diperbarui. URL lama tidak lagi berlaku.'));
  };

  const handleTestWebhook = async (hook: ColonyWebhook) => {
    const res = await webhooksApi.sendWebhookPayload(hook.url, {
      content: `Uji pengiriman webhook **${hook.name}** ke saluran #${channel.name}.`,
      username: hook.name,
      avatar_url: hook.avatarUrl || undefined,
    });
    if (res.ok) {
      toast.success(t('Pesan tes webhook berhasil dikirim!'));
      const fresh = await webhooksApi.getColonyWebhooks(colonyId);
      if (Array.isArray(fresh)) saveLocalWebhooks(fresh);
    } else {
      toast.error(res.error || t('Gagal mengirim tes webhook.'));
    }
  };

  // Delete webhook
  const handleDeleteWebhook = async (hookId: string) => {
    const ok = await webhooksApi.deleteColonyWebhook(colonyId, hookId);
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

  // Update webhook field draft
  const handleDraftChange = (hookId: string, field: keyof ColonyWebhook, value: any) => {
    setDraftEdits((prev) => ({
      ...prev,
      [hookId]: {
        ...(prev[hookId] || {}),
        [field]: value,
      },
    }));
  };

  // Save changes to webhook
  const handleSaveWebhook = async (hookId: string) => {
    const edits = draftEdits[hookId];
    if (!edits) return;

    setIsSaving(true);
    try {
      const saved = await webhooksApi.updateColonyWebhook(colonyId, hookId, edits);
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

  // Reset draft edits for a webhook
  const handleResetDraft = (hookId: string) => {
    const nextEdits = { ...draftEdits };
    delete nextEdits[hookId];
    setDraftEdits(nextEdits);
  };

  // Trigger avatar upload
  const handleUploadAvatarClick = (hookId: string) => {
    setActiveUploadWebhookId(hookId);
    if (avatarInputRef.current) {
      avatarInputRef.current.value = '';
      avatarInputRef.current.click();
    }
  };

  // Handle avatar file selection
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

  // Current active webhook edits for bottom save bar
  const activeDraft = expandedWebhookId ? draftEdits[expandedWebhookId] : null;
  const hasUnsavedChanges = !!activeDraft && Object.keys(activeDraft).length > 0;

  return (
    <div className="w-full space-y-6 animate-in fade-in-50 duration-200">
      {/* Hidden File Input for Avatar */}
      <input
        type="file"
        ref={avatarInputRef}
        onChange={handleAvatarFileChange}
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
      />

      {/* 1. ROOT VIEW: Integrations Overview */}
      {subView === 'root' && (
        <div className="space-y-6">
          <SettingsPageHeader
            title={t('Integrations')}
            description={
              <>
                {t('Customize your colony with integrations. Manage webhooks and followed channels that post into this channel.')}{' '}
                <button
                  type="button"
                  onClick={() => setIsLearnMoreIntegrationsOpen(true)}
                  className="text-primary hover:underline font-medium inline cursor-pointer"
                >
                  {t('Learn more about managing integrations.')}
                </button>
              </>
            }
          />

          <div className="h-px bg-border/60" />

          <div className="space-y-3">
            {/* Card 1: Webhooks */}
            <SettingsCard
              interactive
              padding="md"
              onClick={() => setSubView('webhooks')}
              className="flex items-center justify-between gap-4 group"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0 text-muted-foreground group-hover:text-foreground transition-colors">
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                    {t('Webhooks')}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t('{{count}} webhooks', { count: webhooks.length })}
                  </p>
                </div>
              </div>

              <SettingsButton
                variant="primary"
                onClick={(e) => {
                  e.stopPropagation();
                  if (webhooks.length === 0) {
                    handleCreateWebhook();
                  } else {
                    setSubView('webhooks');
                    if (!expandedWebhookId && webhooks.length > 0) {
                      setExpandedWebhookId(webhooks[0].id);
                    }
                  }
                }}
                className="shrink-0"
              >
                {t('Create Webhook')}
              </SettingsButton>
            </SettingsCard>

            {/* Card 2: Channels Followed */}
            <SettingsCard padding="md" className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-10 h-10 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0 text-muted-foreground">
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M7 7h.01" />
                    <path d="m17 7-6 6" />
                    <path d="M12 7h5v5" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground">
                    {t('Channels Followed')}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {t('{{count}} saluran', { count: followedChannels.length })}
                  </p>
                </div>
              </div>

              <SettingsButton
                variant="outline"
                onClick={() => setIsFollowedDialogOpen(true)}
                className="shrink-0"
              >
                {followedChannels.length > 0 ? t('Manage') : t('Follow Channel')}
              </SettingsButton>
            </SettingsCard>
          </div>
        </div>
      )}

      {/* 2. SUBVIEW: Integrations > Webhooks */}
      {subView === 'webhooks' && (
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-1.5 text-xl font-bold tracking-tight">
              <button
                type="button"
                onClick={() => setSubView('root')}
                className="text-muted-foreground hover:text-foreground hover:underline transition-colors cursor-pointer"
              >
                {t('Integrations')}
              </button>
              <span className="text-muted-foreground font-normal">{'>'}</span>
              <span className="text-foreground">{t('Webhooks')}</span>
            </div>

            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed max-w-xl">
              {t('Webhooks are a simple way to post messages from other apps and websites into Anticeil using internet magic.')}{' '}
              <button
                type="button"
                onClick={() => setIsLearnMoreIntegrationsOpen(true)}
                className="text-primary hover:underline font-medium inline cursor-pointer"
              >
                {t('Learn more')}
              </button>
              {', '}{t('or try')}{' '}
              <button
                type="button"
                onClick={() => setIsLearnMoreIntegrationsOpen(true)}
                className="text-primary hover:underline font-medium inline cursor-pointer"
              >
                {t('building one yourself.')}
              </button>
            </p>
          </div>

          <div className="h-px bg-border/60" />

          <div>
            <SettingsButton
              variant="primary"
              onClick={handleCreateWebhook}
            >
              {t('New Webhook')}
            </SettingsButton>
          </div>

          <div className="pt-1">
            <h4 className="text-[11px] font-bold text-muted-foreground tracking-wider uppercase">
              {t('Posting to #{{name}}', { name: channel.name })}
            </h4>
          </div>

          {/* Webhooks Accordion List */}
          <div className="space-y-3">
            {webhooks.length === 0 ? (
              <SettingsEmptyState
                title={t('Belum ada webhook untuk saluran ini')}
                description={t('Klik tombol "Webhook Baru" di atas untuk membuat integrasi webhook otomatis pertama Anda.')}
              />
            ) : (
              webhooks.map((hook) => {
                const isExpanded = expandedWebhookId === hook.id;
                const edits = draftEdits[hook.id] || {};
                const currentName = edits.name !== undefined ? edits.name : hook.name;
                const currentChannelId = edits.channelId !== undefined ? edits.channelId : hook.channelId;
                const currentAvatarUrl = edits.avatarUrl !== undefined ? edits.avatarUrl : hook.avatarUrl;
                const isCopied = copiedWebhookId === hook.id;

                return (
                  <SettingsCard
                    key={hook.id}
                    padding="none"
                    className="overflow-hidden"
                  >
                    {/* Collapsed Header Bar */}
                    <div
                      onClick={() => setExpandedWebhookId(isExpanded ? null : hook.id)}
                      className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-foreground/[0.025] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full border border-border bg-transparent text-primary flex items-center justify-center shrink-0 overflow-hidden">
                          {currentAvatarUrl ? (
                            <img
                              src={currentAvatarUrl}
                              alt={currentName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <DiscordClydeIcon className="w-5 h-5" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <span className="text-sm font-bold text-foreground block truncate">
                            {currentName || 'Spidey Bot'}
                          </span>
                          <span className="text-[11px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                            <Clock className="w-3 h-3 shrink-0" />
                            {t('Created on {{date}} by {{author}}', {
                              date: formatDate(hook.createdAt),
                              author: authorName,
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="text-muted-foreground p-1">
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </div>
                    </div>

                    {/* Expanded Body Form */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-3 border-t border-border/60 space-y-5 animate-in slide-in-from-top-2 duration-150">
                        <div className="flex flex-col sm:flex-row gap-5 items-start">
                          {/* Avatar Box */}
                          <div className="flex flex-col items-center sm:items-start shrink-0">
                            <div
                              onClick={() => handleUploadAvatarClick(hook.id)}
                              className="w-24 h-24 rounded-2xl border border-border bg-transparent text-primary relative flex items-center justify-center cursor-pointer group overflow-hidden hover:border-primary/60 transition-colors"
                              title={t('Ubah Avatar Webhook')}
                            >
                              {currentAvatarUrl ? (
                                <img
                                  src={currentAvatarUrl}
                                  alt={currentName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <DiscordClydeIcon className="w-12 h-12" />
                              )}

                              <div className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full border border-border bg-background/85 text-foreground flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Camera className="w-3.5 h-3.5" />
                              </div>
                            </div>
                            <span className="text-[10px] text-muted-foreground mt-2 font-medium">
                              {t('Minimum Size: 128x128')}
                            </span>
                          </div>

                          {/* Inputs: Name & Channel */}
                          <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <SettingsField label={t('Name')}>
                              <SettingsInput
                                value={currentName}
                                onChange={(e) => handleDraftChange(hook.id, 'name', e.target.value)}
                                placeholder="Spidey Bot"
                              />
                            </SettingsField>

                            <SettingsField label={t('Channel')}>
                              <Select
                                value={currentChannelId}
                                onValueChange={(val) => handleDraftChange(hook.id, 'channelId', val)}
                              >
                                <SettingsSelectTrigger>
                                  <SelectValue placeholder={`#${channel.name}`} />
                                </SettingsSelectTrigger>
                                <SettingsSelectContent>
                                  {availableChannels.map((c) => (
                                    <SelectItem key={c.id} value={c.id} className="text-xs">
                                      <div className="flex items-center gap-1.5">
                                        <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                        <span>{c.name}</span>
                                      </div>
                                    </SelectItem>
                                  ))}
                                </SettingsSelectContent>
                              </Select>
                            </SettingsField>
                          </div>
                        </div>

                        {/* Active Toggle */}
                        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                          <div className="text-xs">
                            <span className="font-semibold text-foreground block">{t('Status Webhook')}</span>
                            <span className="text-[11px] text-muted-foreground">
                              {(edits.enabled !== undefined ? edits.enabled : hook.enabled !== false)
                                ? t('Aktif menerima payload masuk')
                                : t('Dijeda sementara')}
                            </span>
                          </div>
                          <Switch
                            checked={edits.enabled !== undefined ? Boolean(edits.enabled) : hook.enabled !== false}
                            onCheckedChange={(checked) => handleDraftChange(hook.id, 'enabled', checked)}
                          />
                        </div>

                        {/* Action Buttons Row */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <SettingsButton
                              variant={isCopied ? 'success' : 'outline'}
                              onClick={() => handleCopyWebhookUrl(hook)}
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {isCopied ? t('Tersalin!') : t('Copy Webhook URL')}
                            </SettingsButton>

                            <SettingsButton
                              variant="outline"
                              onClick={() => handleTestWebhook(hook)}
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{t('Test')}</span>
                            </SettingsButton>

                            <SettingsButton
                              variant="outline"
                              onClick={() => handleRegenerateToken(hook.id)}
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>{t('Buat Ulang Token')}</span>
                            </SettingsButton>
                          </div>

                          <SettingsButton
                            variant="destructive"
                            onClick={() => handleDeleteWebhook(hook.id)}
                          >
                            {t('Delete Webhook')}
                          </SettingsButton>
                        </div>
                      </div>
                    )}
                  </SettingsCard>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────────── */}
      {/* 3. FLOATING SAVE BAR (Discord Style)                             */}
      {/* ───────────────────────────────────────────────────────────────── */}
      {/* 3. FLOATING SAVE BAR (When Webhook Draft Edited) */}
      <FloatingSaveBar
        open={Boolean(hasUnsavedChanges && expandedWebhookId)}
        onReset={() => expandedWebhookId && handleResetDraft(expandedWebhookId)}
        onSave={() => expandedWebhookId && handleSaveWebhook(expandedWebhookId)}
        isSaving={isSaving}
      />

      {/* 4. MODAL: Channels Followed CRUD */}
      <FollowedChannelsDialog
        isOpen={isFollowedDialogOpen}
        onOpenChange={setIsFollowedDialogOpen}
        colonyId={colonyId}
        channels={availableChannels}
        defaultTargetChannelId={channel.id}
        onChanged={setFollowedChannels}
        t={t}
      />

      {/* 5. MODAL: Integrations Learn More */}
      <IntegrationsGuideDialog
        isOpen={isLearnMoreIntegrationsOpen}
        onOpenChange={setIsLearnMoreIntegrationsOpen}
        sampleWebhookUrl={webhooks[0]?.url}
        t={t}
      />
    </div>
  );
}
