import { ChevronDown, ChevronUp, Clock, Copy, Check, Camera, Hash, RefreshCw, Send } from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsSelectTrigger,
  SettingsSelectContent,
} from '@/shared/ui/settings-ui';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import type { ColonyChannel } from '@/core/types';
import type { ColonyWebhook } from '@/shared/webhooks';
import { AnticeilBotAvatar } from '@/shared/ui/channels/channel-settings/integrations/anticeil-bot-avatar.tsx';

interface WebhookSettingsCardProps {
  hook: ColonyWebhook;
  isExpanded: boolean;
  isCopied: boolean;
  edits: Partial<ColonyWebhook>;
  availableChannels: ColonyChannel[];
  channel: ColonyChannel;
  authorName: string;
  onToggle: () => void;
  onDraftChange: (hookId: string, field: keyof ColonyWebhook, value: any) => void;
  onCopyWebhookUrl: (hook: ColonyWebhook) => void;
  onTestWebhook: (hook: ColonyWebhook) => void;
  onRegenerateToken: (hookId: string) => void;
  onDeleteWebhook: (hookId: string) => void;
  onUploadAvatar: (hookId: string) => void;
  formatDate: (dateStr?: string) => string;
  t: (key: string, params?: Record<string, any>) => string;
}

export function WebhookSettingsCard({
  hook,
  isExpanded,
  isCopied,
  edits,
  availableChannels,
  channel,
  authorName,
  onToggle,
  onDraftChange,
  onCopyWebhookUrl,
  onTestWebhook,
  onRegenerateToken,
  onDeleteWebhook,
  onUploadAvatar,
  formatDate,
  t,
}: WebhookSettingsCardProps) {
  const currentName = edits.name !== undefined ? edits.name : hook.name;
  const currentChannelId = edits.channelId !== undefined ? edits.channelId : hook.channelId;
  const currentAvatarUrl = edits.avatarUrl !== undefined ? edits.avatarUrl : hook.avatarUrl;

  return (
    <SettingsCard
      padding="none"
      className="overflow-hidden"
    >
      <div
        onClick={onToggle}
        className="p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-foreground/[0.025] transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="size-9 rounded-full border border-border bg-transparent text-primary flex items-center justify-center shrink-0 overflow-hidden">
            {currentAvatarUrl ? (
              <img
                src={currentAvatarUrl}
                alt={currentName}
                className="w-full h-full object-cover"
              />
            ) : (
              <AnticeilBotAvatar seed={hook.id || currentName} logoClassName="size-5" className="rounded-full" />
            )}
          </div>

          <div className="min-w-0">
            <span className="text-sm font-bold text-foreground block truncate">
              {currentName || 'AntBot'}
            </span>
            <span className="text-2xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
              <Clock className="size-3 shrink-0" />
              {t('Created on {{date}} by {{author}}', {
                date: formatDate(hook.createdAt),
                author: authorName,
              })}
            </span>
          </div>
        </div>

        <div className="text-muted-foreground p-1">
          {isExpanded ? (
            <ChevronUp className="size-4" />
          ) : (
            <ChevronDown className="size-4" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 pt-3 border-t border-border/60 space-y-5 animate-in slide-in-from-top-2 duration-150">
          <div className="flex flex-col sm:flex-row gap-5 items-start">
            <div className="flex flex-col items-center sm:items-start shrink-0">
              <div
                onClick={() => onUploadAvatar(hook.id)}
                className="size-24 rounded-2xl border border-border bg-transparent text-primary relative flex items-center justify-center cursor-pointer group overflow-hidden hover:border-primary/60 transition-colors"
                title={t('Ubah Avatar Webhook')}
              >
                {currentAvatarUrl ? (
                  <img
                    src={currentAvatarUrl}
                    alt={currentName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <AnticeilBotAvatar seed={hook.id || currentName} logoClassName="size-12" className="rounded-2xl" />
                )}

                <div className="absolute top-1.5 right-1.5 size-6 rounded-full border border-border bg-background/85 text-foreground flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Camera className="size-3.5" />
                </div>
              </div>
              <span className="text-xss text-muted-foreground mt-2 font-medium">
                {t('Minimum Size: 128x128')}
              </span>
            </div>

            <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SettingsField label={t('Name')}>
                <SettingsInput
                  value={currentName}
                  onChange={(e) => onDraftChange(hook.id, 'name', e.target.value)}
                  placeholder="AntBot"
                />
              </SettingsField>

              <SettingsField label={t('Channel')}>
                <Select
                  value={currentChannelId}
                  onValueChange={(val) => onDraftChange(hook.id, 'channelId', val)}
                >
                  <SettingsSelectTrigger>
                    <SelectValue placeholder={`#${channel.name}`} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent>
                    {availableChannels.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">
                        <div className="flex items-center gap-1.5">
                          <Hash className="size-3.5 text-muted-foreground shrink-0" />
                          <span>{c.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SettingsSelectContent>
                </Select>
              </SettingsField>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
            <div className="text-xs">
              <span className="font-semibold text-foreground block">{t('Status Webhook')}</span>
              <span className="text-2xs text-muted-foreground">
                {(edits.enabled !== undefined ? edits.enabled : hook.enabled !== false)
                  ? t('Aktif menerima payload masuk')
                  : t('Dijeda sementara')}
              </span>
            </div>
            <Switch
              checked={edits.enabled !== undefined ? Boolean(edits.enabled) : hook.enabled !== false}
              onCheckedChange={(checked) => onDraftChange(hook.id, 'enabled', checked)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <SettingsButton
                variant={isCopied ? 'success' : 'outline'}
                onClick={() => onCopyWebhookUrl(hook)}
              >
                {isCopied ? (
                  <Check className="size-3.5" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {isCopied ? t('Tersalin!') : t('Copy Webhook URL')}
              </SettingsButton>

              <SettingsButton
                variant="outline"
                onClick={() => onTestWebhook(hook)}
              >
                <Send className="size-3.5" />
                <span>{t('Test')}</span>
              </SettingsButton>

              <SettingsButton
                variant="outline"
                onClick={() => onRegenerateToken(hook.id)}
              >
                <RefreshCw className="size-3.5" />
                <span>{t('Buat Ulang Token')}</span>
              </SettingsButton>
            </div>

            <SettingsButton
              variant="destructive"
              onClick={() => onDeleteWebhook(hook.id)}
            >
              {t('Delete Webhook')}
            </SettingsButton>
          </div>
        </div>
      )}
    </SettingsCard>
  );
}
