import { Webhook, Trash2, Copy, Check, Send, Pencil } from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsBadge,
} from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import type { ColonyWebhook } from '@/features/webhooks/index';

interface IntegrationsWebhooksSectionProps {
  t: (key: string, params?: Record<string, any>) => string;
  webhooks: ColonyWebhook[];
  isLoadingWebhooks: boolean;
  channels: ColonyChannel[];
  isSendingTestId: string | null;
  copiedUrl: string | null;
  onCreateClick: () => void;
  onSendTest: (webhook: ColonyWebhook) => void;
  onCopyUrl: (url: string) => void;
  onEdit: (webhook: ColonyWebhook) => void;
  onUpdateWebhook: (
    webhookId: string,
    updates: { name?: string; channelId?: string; avatarUrl?: string; enabled?: boolean },
  ) => Promise<void>;
  onDelete: (id: string) => void;
}

export function IntegrationsWebhooksSection({
  t,
  webhooks,
  isLoadingWebhooks,
  channels,
  isSendingTestId,
  copiedUrl,
  onCreateClick,
  onSendTest,
  onCopyUrl,
  onEdit,
  onUpdateWebhook,
  onDelete,
}: IntegrationsWebhooksSectionProps) {
  return (
    <>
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
          onClick={onCreateClick}
          className="shrink-0"
        >
          {t('Create Webhook')}
        </SettingsButton>
      </SettingsCard>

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
                    <span className="text-2xs text-muted-foreground truncate block font-mono">
                      #{wh.channelName || channels.find((c) => c.id === wh.channelId)?.name || 'general'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={(checked) => void onUpdateWebhook(wh.id, { enabled: checked })}
                    title={isEnabled ? t('Nonaktifkan webhook') : t('Aktifkan webhook')}
                  />
                  <SettingsButton
                    size="xs"
                    variant="outline"
                    onClick={() => onSendTest(wh)}
                    disabled={isSendingTestId === wh.id}
                  >
                    <Send className="w-3 h-3" />
                    <span>{isSendingTestId === wh.id ? '...' : t('Test')}</span>
                  </SettingsButton>
                  <SettingsButton
                    size="xs"
                    variant={copiedUrl === wh.url ? 'success' : 'outline'}
                    onClick={() => onCopyUrl(wh.url)}
                  >
                    {copiedUrl === wh.url ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{t('Copy URL')}</span>
                  </SettingsButton>
                  <SettingsButton
                    size="xs"
                    variant="outline"
                    onClick={() => onEdit(wh)}
                    title={t('Edit Webhook')}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{t('Edit')}</span>
                  </SettingsButton>
                  <SettingsButton
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => onDelete(wh.id)}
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
    </>
  );
}
