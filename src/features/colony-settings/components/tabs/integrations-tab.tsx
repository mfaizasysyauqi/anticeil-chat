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
import { toast } from 'sonner';
import { webhooksApi, type ColonyWebhook, type FollowedChannelItem } from '@/features/webhooks/api/webhooks-api';
import type { Colony, ColonyChannel, ColonyApp } from '@/chat/chat-types';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import {
  CreateWebhookDialog,
  FollowedChannelsDialog,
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
  t: (key: string) => string;
}

export function IntegrationsTab({
  activeColony,
  channels = [],
  onUpdateColony,
  onNavigateSection,
  onClose,
  onOpenWebhooks,
  t,
}: IntegrationsTabProps) {
  // Webhooks State
  const [webhooks, setWebhooks] = useState<ColonyWebhook[]>([]);
  const [isLoadingWebhooks, setIsLoadingWebhooks] = useState(false);
  const [isCreateWebhookOpen, setIsCreateWebhookOpen] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState<ColonyWebhook | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [followedChannels, setFollowedChannels] = useState<FollowedChannelItem[]>([]);

  useEffect(() => {
    if (activeColony?.id) {
      setIsLoadingWebhooks(true);
      webhooksApi
        .getColonyWebhooks(activeColony.id)
        .then(setWebhooks)
        .finally(() => setIsLoadingWebhooks(false));
      webhooksApi
        .getFollowedChannels(activeColony.id)
        .then(setFollowedChannels)
        .catch(() => {});
    }
  }, [activeColony?.id]);

  // Channels Followed Modal State
  const [isFollowedChannelsOpen, setIsFollowedChannelsOpen] = useState(false);

  // Twitch & YouTube Integration Modals (hydrated from PostgreSQL colony integrations)
  const [isTwitchModalOpen, setIsTwitchModalOpen] = useState(false);
  const [isTwitchConnected, setIsTwitchConnected] = useState(
    Boolean(activeColony.integrations?.twitch?.connected),
  );
  const [twitchAccount, setTwitchAccount] = useState(
    activeColony.integrations?.twitch?.accountName || '',
  );

  const [isYoutubeModalOpen, setIsYoutubeModalOpen] = useState(false);
  const [isYoutubeConnected, setIsYoutubeConnected] = useState(
    Boolean(activeColony.integrations?.youtube?.connected),
  );
  const [youtubeChannel, setYoutubeChannel] = useState(
    activeColony.integrations?.youtube?.channelName || '',
  );

  useEffect(() => {
    setIsTwitchConnected(Boolean(activeColony.integrations?.twitch?.connected));
    setTwitchAccount(activeColony.integrations?.twitch?.accountName || '');
    setIsYoutubeConnected(Boolean(activeColony.integrations?.youtube?.connected));
    setYoutubeChannel(activeColony.integrations?.youtube?.channelName || '');
  }, [activeColony.id, activeColony.integrations]);

  const installedApps: ColonyApp[] = activeColony.installedApps || [];

  const handleCreateWebhook = async (name: string, channelId: string, avatarUrl?: string) => {
    try {
      const created = await webhooksApi.createColonyWebhook(activeColony.id, {
        name,
        channelId,
        avatarUrl,
      });
      if (created) {
        setWebhooks((prev) => [created, ...prev]);
        toast.success(t(`Webhook "${created.name}" berhasil dibuat! 🪝`));
      } else {
        toast.error(t('Gagal membuat webhook'));
      }
    } catch {
      toast.error(t('Gagal membuat webhook'));
    }
  };

  const handleUpdateWebhook = async (
    webhookId: string,
    updates: { name: string; channelId: string; avatarUrl?: string },
  ) => {
    try {
      const updated = await webhooksApi.updateColonyWebhook(activeColony.id, webhookId, updates);
      if (updated) {
        setWebhooks((prev) =>
          prev.map((w) => (w.id === webhookId ? { ...w, ...updates, ...updated } : w)),
        );
        toast.success(t(`Webhook "${updates.name}" berhasil diperbarui!`));
      } else {
        toast.error(t('Gagal memperbarui webhook'));
      }
    } catch {
      toast.error(t('Gagal memperbarui webhook'));
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    try {
      const ok = await webhooksApi.deleteColonyWebhook(activeColony.id, id);
      if (ok) {
        setWebhooks((prev) => prev.filter((w) => w.id !== id));
        toast.info(t('Webhook telah dihapus.'));
      } else {
        toast.error(t('Gagal menghapus webhook'));
      }
    } catch {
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
    setIsSendingTest(true);
    try {
      const ok = await webhooksApi.sendTestWebhook(wh.url, {
        content: `Halo dari webhook **${wh.name}**! Integrasi server #${activeColony.name} berfungsi sempurna. 🚀`,
        username: wh.name,
        avatar_url: wh.avatarUrl || undefined,
      });
      if (ok) {
        toast.success(t('Pesan tes webhook berhasil dikirim ke channel! 🎉'));
      } else {
        toast.error(t('Gagal mengirim tes webhook'));
      }
    } catch {
      toast.error(t('Gagal mengirim tes webhook'));
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleRemoveApp = async (appId: string, appName: string) => {
    if (!onUpdateColony) return;
    try {
      const updated = installedApps.filter((a) => a.id !== appId);
      await coloniesApi.uninstallColonyApp(activeColony.id, appId);
      await onUpdateColony(activeColony.id, { installedApps: updated });
      toast.success(t(`${appName} telah dihapus dari server.`));
    } catch {
      toast.error(t('Gagal menghapus aplikasi'));
    }
  };

  return (
    <div className="space-y-8 w-full pb-16">
      <SettingsPageHeader
        title={t('Integrations')}
        description={
          <>
            {t('Customize your colony with integrations. Manage webhooks, followed channels, and apps, as well as Twitch and YouTube settings for creators.')}{' '}
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                toast.info(t('Dokumentasi integrasi Anticeil'));
              }}
              className="text-primary hover:underline font-semibold"
            >
              {t('Learn more about managing integrations.')}
            </a>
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
              <h3 className="text-sm font-bold text-foreground">
                {t('Webhooks')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {webhooks.length} {t('webhooks')}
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
            {webhooks.map((wh) => (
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
                    <span className="text-xs font-bold text-foreground block truncate">
                      {wh.name}
                    </span>
                    <span className="text-[11px] text-muted-foreground truncate block font-mono">
                      #{wh.channelName || channels.find((c) => c.id === wh.channelId)?.name || 'general'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <SettingsButton
                    size="xs"
                    variant="outline"
                    onClick={() => handleSendTestWebhook(wh)}
                    disabled={isSendingTest}
                  >
                    <Send className="w-3 h-3" />
                    <span>{t('Test')}</span>
                  </SettingsButton>
                  <SettingsButton
                    size="xs"
                    variant={copiedUrl === wh.url ? 'success' : 'outline'}
                    onClick={() => handleCopyWebhookUrl(wh.url)}
                  >
                    {copiedUrl === wh.url ? (
                      <Check className="w-3 h-3" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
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
            ))}
          </div>
        )}

        {/* 2. Channels Followed Card */}
        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-9 h-9 rounded-lg border border-border bg-transparent flex items-center justify-center text-muted-foreground shrink-0">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('Channels Followed')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {followedChannels.length} {t('channels')}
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
            <div className="w-9 h-9 rounded-lg border border-[#9146FF]/60 bg-transparent flex items-center justify-center text-[#9146FF] shrink-0">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('Twitch')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isTwitchConnected
                  ? t(`Terhubung ke ${twitchAccount} • Emotes dan subs aktif disinkronkan`)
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
              <h3 className="text-sm font-bold text-foreground">
                {t('YouTube')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isYoutubeConnected
                  ? t(`Terhubung ke ${youtubeChannel} • Sinkronisasi membership aktif`)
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
          <h3 className="text-sm font-bold text-foreground">
            {t('Bots and Apps')}
          </h3>
          {installedApps.length > 0 && onNavigateSection && (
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
                  onClick={() => {
                    if (onNavigateSection) {
                      onNavigateSection('app-directory');
                    } else {
                      toast.info(t('Buka tab App Directory di panel samping.'));
                    }
                  }}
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
            {installedApps.map((app) => (
              <SettingsListRow
                key={app.id}
                interactive
                className="flex-col sm:flex-row sm:items-center items-start"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl border border-border bg-transparent flex items-center justify-center text-lg shrink-0">
                    {app.icon || '🤖'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-foreground truncate">
                        {app.name}
                      </span>
                      {app.verified && (
                        <span className="text-primary text-xs font-bold" title="Verified Bot">
                          ✓
                        </span>
                      )}
                      <SettingsBadge className="rounded-sm py-0">
                        {app.category}
                      </SettingsBadge>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate max-w-md mt-0.5">
                      {app.description}
                    </p>
                  </div>
                </div>

                <SettingsButton
                  size="xs"
                  variant="destructive"
                  onClick={() => handleRemoveApp(app.id, app.name)}
                  className="shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('Remove')}</span>
                </SettingsButton>
              </SettingsListRow>
            ))}
          </SettingsListCard>
        )}
      </div>

      <CreateWebhookDialog
        isOpen={isCreateWebhookOpen}
        onOpenChange={(open) => {
          setIsCreateWebhookOpen(open);
          if (!open) setEditingWebhook(null);
        }}
        channels={channels}
        onCreateWebhook={handleCreateWebhook}
        initialWebhook={editingWebhook}
        onUpdateWebhook={handleUpdateWebhook}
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
        isConnected={isTwitchConnected}
        initialAccount={twitchAccount}
        onConnect={async (acc) => {
          const nextIntegrations = {
            ...(activeColony.integrations || {}),
            twitch: { connected: true, accountName: acc, connectedAt: new Date().toISOString() },
          };
          setTwitchAccount(acc);
          setIsTwitchConnected(true);
          if (onUpdateColony) {
            await onUpdateColony(activeColony.id, { integrations: nextIntegrations });
          }
          toast.success(t(`Akun Twitch @${acc} berhasil terhubung! 🎮`));
        }}
        onDisconnect={async () => {
          const nextIntegrations = {
            ...(activeColony.integrations || {}),
            twitch: { connected: false, accountName: '' },
          };
          setTwitchAccount('');
          setIsTwitchConnected(false);
          if (onUpdateColony) {
            await onUpdateColony(activeColony.id, { integrations: nextIntegrations });
          }
          toast.info(t('Integrasi Twitch diputuskan.'));
        }}
        t={t}
      />

      <YoutubeIntegrationModal
        isOpen={isYoutubeModalOpen}
        onOpenChange={setIsYoutubeModalOpen}
        isConnected={isYoutubeConnected}
        initialChannel={youtubeChannel}
        onConnect={async (ch) => {
          const nextIntegrations = {
            ...(activeColony.integrations || {}),
            youtube: { connected: true, channelName: ch, connectedAt: new Date().toISOString() },
          };
          setYoutubeChannel(ch);
          setIsYoutubeConnected(true);
          if (onUpdateColony) {
            await onUpdateColony(activeColony.id, { integrations: nextIntegrations });
          }
          toast.success(t(`Channel YouTube ${ch} berhasil terhubung! 📺`));
        }}
        onDisconnect={async () => {
          const nextIntegrations = {
            ...(activeColony.integrations || {}),
            youtube: { connected: false, channelName: '' },
          };
          setYoutubeChannel('');
          setIsYoutubeConnected(false);
          if (onUpdateColony) {
            await onUpdateColony(activeColony.id, { integrations: nextIntegrations });
          }
          toast.info(t('Integrasi YouTube diputuskan.'));
        }}
        t={t}
      />
    </div>
  );
}
