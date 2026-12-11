import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { useTranslation } from '@/core/i18n/index';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import {
  FollowedChannelsDialog,
  IntegrationsGuideDialog,
} from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-modals';
import { useChannelWebhooks } from '@/features/channels/presentation/components/channel-settings/integrations/use-channel-webhooks';
import { IntegrationsRootView } from '@/features/channels/presentation/components/channel-settings/integrations/integrations-root-view';
import { WebhooksSubview } from '@/features/channels/presentation/components/channel-settings/integrations/webhooks-subview';

export interface ChannelIntegrationsTabProps {
  channel: ColonyChannel;
  activeColony?: Colony | null;
  channels?: ColonyChannel[];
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

  const {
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
  } = useChannelWebhooks({ colonyId, channel, channels, locale, t });

  return (
    <div className="w-full space-y-6 animate-in fade-in-50 duration-200">
      <input
        type="file"
        ref={avatarInputRef}
        onChange={handleAvatarFileChange}
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
      />

      {subView === 'root' && (
        <IntegrationsRootView
          webhooksCount={webhooks.length}
          followedChannelsCount={followedChannels.length}
          onOpenWebhooks={() => setSubView('webhooks')}
          onCreateOrOpenWebhooks={handleCreateOrOpenWebhooks}
          onOpenFollowedDialog={() => setIsFollowedDialogOpen(true)}
          onLearnMore={() => setIsLearnMoreIntegrationsOpen(true)}
          t={t}
        />
      )}

      {subView === 'webhooks' && (
        <WebhooksSubview
          webhooks={webhooks}
          expandedWebhookId={expandedWebhookId}
          setExpandedWebhookId={setExpandedWebhookId}
          copiedWebhookId={copiedWebhookId}
          draftEdits={draftEdits}
          availableChannels={availableChannels}
          channel={channel}
          authorName={authorName}
          formatDate={formatDate}
          onBack={() => setSubView('root')}
          onCreateWebhook={handleCreateWebhook}
          onDraftChange={handleDraftChange}
          onCopyWebhookUrl={handleCopyWebhookUrl}
          onTestWebhook={handleTestWebhook}
          onRegenerateToken={handleRegenerateToken}
          onDeleteWebhook={handleDeleteWebhook}
          onUploadAvatar={handleUploadAvatarClick}
          onLearnMore={() => setIsLearnMoreIntegrationsOpen(true)}
          t={t}
        />
      )}

      <FloatingSaveBar
        open={Boolean(hasUnsavedChanges && expandedWebhookId)}
        onReset={() => expandedWebhookId && handleResetDraft(expandedWebhookId)}
        onSave={() => expandedWebhookId && handleSaveWebhook(expandedWebhookId)}
        isSaving={isSaving}
      />

      <FollowedChannelsDialog
        isOpen={isFollowedDialogOpen}
        onOpenChange={setIsFollowedDialogOpen}
        colonyId={colonyId}
        channels={availableChannels}
        defaultTargetChannelId={channel.id}
        onChanged={setFollowedChannels}
        t={t}
      />

      <IntegrationsGuideDialog
        isOpen={isLearnMoreIntegrationsOpen}
        onOpenChange={setIsLearnMoreIntegrationsOpen}
        sampleWebhookUrl={webhooks[0]?.url}
        t={t}
      />
    </div>
  );
}
