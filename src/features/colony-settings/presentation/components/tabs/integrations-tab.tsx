import { Radio } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsCard,
} from '@/shared/ui/settings-ui';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import {
  CreateWebhookDialog,
  FollowedChannelsDialog,
  IntegrationsGuideDialog,
  ManageBotPermissionsDialog,
  TwitchIntegrationModal,
  YoutubeIntegrationModal,
} from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-modals';
import { useIntegrationsTabData } from '@/features/colony-settings/presentation/components/tabs/integrations/use-integrations-tab-data';
import { IntegrationsWebhooksSection } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-webhooks-section';
import { IntegrationsCreatorCards } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-creator-cards';
import { IntegrationsAppsSection } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-apps-section';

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
  const {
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
  } = useIntegrationsTabData({ activeColony, channels, onUpdateColony, t });

  const twitchCfg = activeColony.integrations?.twitch;
  const youtubeCfg = activeColony.integrations?.youtube;
  const isTwitchConnected = Boolean(twitchCfg?.connected);
  const isYoutubeConnected = Boolean(youtubeCfg?.connected);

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
        <IntegrationsWebhooksSection
          t={t}
          webhooks={webhooks}
          isLoadingWebhooks={isLoadingWebhooks}
          channels={channels}
          isSendingTestId={isSendingTestId}
          copiedUrl={copiedUrl}
          onCreateClick={() => {
            setEditingWebhook(null);
            setIsCreateWebhookOpen(true);
          }}
          onSendTest={handleSendTestWebhook}
          onCopyUrl={handleCopyWebhookUrl}
          onEdit={(wh) => {
            setEditingWebhook(wh);
            setIsCreateWebhookOpen(true);
          }}
          onUpdateWebhook={handleUpdateWebhook}
          onDelete={handleDeleteWebhook}
        />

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

        <IntegrationsCreatorCards
          t={t}
          twitchCfg={twitchCfg}
          youtubeCfg={youtubeCfg}
          isTwitchConnected={isTwitchConnected}
          isYoutubeConnected={isYoutubeConnected}
          onOpenTwitch={() => setIsTwitchModalOpen(true)}
          onOpenYoutube={() => setIsYoutubeModalOpen(true)}
        />
      </div>

      <IntegrationsAppsSection
        t={t}
        installedApps={installedApps}
        onNavigateSection={onNavigateSection}
        onManageApp={setManagingApp}
        onRemoveApp={handleRemoveApp}
      />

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
