import {
  SettingsButton,
  SettingsEmptyState,
} from '@/shared/ui/settings-ui';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { ColonyWebhook } from '@/features/webhooks/index';
import { WebhookSettingsCard } from '@/features/channels/presentation/components/channel-settings/integrations/webhook-settings-card';

interface WebhooksSubviewProps {
  webhooks: ColonyWebhook[];
  expandedWebhookId: string | null;
  setExpandedWebhookId: (id: string | null) => void;
  copiedWebhookId: string | null;
  draftEdits: Record<string, Partial<ColonyWebhook>>;
  availableChannels: ColonyChannel[];
  channel: ColonyChannel;
  authorName: string;
  formatDate: (dateStr?: string) => string;
  onBack: () => void;
  onCreateWebhook: () => void;
  onDraftChange: (hookId: string, field: keyof ColonyWebhook, value: any) => void;
  onCopyWebhookUrl: (hook: ColonyWebhook) => void;
  onTestWebhook: (hook: ColonyWebhook) => void;
  onRegenerateToken: (hookId: string) => void;
  onDeleteWebhook: (hookId: string) => void;
  onUploadAvatar: (hookId: string) => void;
  onLearnMore: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function WebhooksSubview({
  webhooks,
  expandedWebhookId,
  setExpandedWebhookId,
  copiedWebhookId,
  draftEdits,
  availableChannels,
  channel,
  authorName,
  formatDate,
  onBack,
  onCreateWebhook,
  onDraftChange,
  onCopyWebhookUrl,
  onTestWebhook,
  onRegenerateToken,
  onDeleteWebhook,
  onUploadAvatar,
  onLearnMore,
  t,
}: WebhooksSubviewProps) {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-1.5 text-xl font-bold tracking-tight">
          <button
            type="button"
            onClick={onBack}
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
            onClick={onLearnMore}
            className="text-primary hover:underline font-medium inline cursor-pointer"
          >
            {t('Learn more')}
          </button>
          {', '}{t('or try')}{' '}
          <button
            type="button"
            onClick={onLearnMore}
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
          onClick={onCreateWebhook}
        >
          {t('New Webhook')}
        </SettingsButton>
      </div>

      <div className="pt-1">
        <h4 className="text-2xs font-bold text-muted-foreground tracking-wider uppercase">
          {t('Posting to #{{name}}', { name: channel.name })}
        </h4>
      </div>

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
            const isCopied = copiedWebhookId === hook.id;

            return (
              <WebhookSettingsCard
                key={hook.id}
                hook={hook}
                isExpanded={isExpanded}
                isCopied={isCopied}
                edits={edits}
                availableChannels={availableChannels}
                channel={channel}
                authorName={authorName}
                onToggle={() => setExpandedWebhookId(isExpanded ? null : hook.id)}
                onDraftChange={onDraftChange}
                onCopyWebhookUrl={onCopyWebhookUrl}
                onTestWebhook={onTestWebhook}
                onRegenerateToken={onRegenerateToken}
                onDeleteWebhook={onDeleteWebhook}
                onUploadAvatar={onUploadAvatar}
                formatDate={formatDate}
                t={t}
              />
            );
          })
        )}
      </div>
    </div>
  );
}
