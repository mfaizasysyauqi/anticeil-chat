import React, { useState, useEffect, useRef } from 'react';
import { Webhook, Copy, RefreshCw, Upload } from 'lucide-react';
import { SettingsButton, SettingsField, SettingsInput, SettingsSelectTrigger, SettingsSelectContent } from '@/shared/ui/settings-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/shared/ui/dialog';
import { Select, SelectItem, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { webhooksApi } from '@/features/webhooks/index';
import type { ColonyWebhook } from '@/features/webhooks/index';
import { copyText } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-shared';
import type { TranslateFn } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-shared';

export interface CreateWebhookDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonyId?: string;
  channels: ColonyChannel[];
  onCreateWebhook: (name: string, channelId: string, avatarUrl?: string) => void;
  initialWebhook?: ColonyWebhook | null;
  onUpdateWebhook?: (
    webhookId: string,
    updates: { name: string; channelId: string; avatarUrl?: string; enabled?: boolean },
  ) => void;
  onWebhookRegenerated?: (wh: ColonyWebhook) => void;
  t: TranslateFn;
}

export function CreateWebhookDialog({
  isOpen,
  onOpenChange,
  colonyId,
  channels,
  onCreateWebhook,
  initialWebhook,
  onUpdateWebhook,
  onWebhookRegenerated,
  t,
}: CreateWebhookDialogProps) {
  const [name, setName] = useState(initialWebhook?.name || 'Captain Hook');
  const [channelId, setChannelId] = useState(initialWebhook?.channelId || channels[0]?.id || 'general');
  const [avatarUrl, setAvatarUrl] = useState(initialWebhook?.avatarUrl || '');
  const [enabled, setEnabled] = useState(initialWebhook?.enabled !== false);
  const [currentUrl, setCurrentUrl] = useState(initialWebhook?.url || '');
  const [isRegenerating, setIsRegenerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setName(initialWebhook?.name || 'Captain Hook');
      setChannelId(initialWebhook?.channelId || channels[0]?.id || 'general');
      setAvatarUrl(initialWebhook?.avatarUrl || '');
      setEnabled(initialWebhook?.enabled !== false);
      setCurrentUrl(initialWebhook?.url || '');
    }
  }, [isOpen, initialWebhook, channels]);

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error(t('Ukuran avatar maksimal 2 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRegenerateToken = async () => {
    const cid = colonyId || initialWebhook?.colonyId;
    if (!cid || !initialWebhook) return;
    setIsRegenerating(true);
    try {
      const updated = await webhooksApi.regenerateWebhookToken(cid, initialWebhook.id);
      if (updated) {
        setCurrentUrl(updated.url);
        onWebhookRegenerated?.(updated);
        toast.success(t('Token webhook berhasil diperbarui. URL lama kini tidak berlaku.'));
      } else {
        toast.error(t('Gagal memperbarui token webhook.'));
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleSubmit = () => {
    const cleanName = name.trim() || 'Captain Hook';
    const cleanAvatar = avatarUrl.trim() || undefined;
    if (initialWebhook && onUpdateWebhook) {
      onUpdateWebhook(initialWebhook.id, { name: cleanName, channelId, avatarUrl: cleanAvatar, enabled });
    } else {
      onCreateWebhook(cleanName, channelId, cleanAvatar);
    }
    onOpenChange(false);
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const displayUrl = currentUrl
    ? currentUrl.startsWith('http')
      ? currentUrl
      : `${origin}${currentUrl}`
    : '';

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background border border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Webhook className="w-4 h-4 text-primary" />
            <span>{initialWebhook ? t('Edit Webhook') : t('Create New Webhook')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Send automated messages from external APIs and services into your channel.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <SettingsField label={t('Webhook Name')}>
            <SettingsInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('cth. TradingBot / DeployBot')}
            />
          </SettingsField>

          <SettingsField label={t('URL Avatar Bot (Opsional)')}>
            <div className="flex items-center gap-2">
              <SettingsInput
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="https://example.com/avatar.png"
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <SettingsButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileRef.current?.click()}
                className="shrink-0"
                title={t('Unggah Gambar')}
              >
                <Upload className="w-3.5 h-3.5" />
              </SettingsButton>
            </div>
          </SettingsField>

          <SettingsField label={t('Target Channel')}>
            <Select value={channelId} onValueChange={setChannelId}>
              <SettingsSelectTrigger>
                <SelectValue placeholder={t('Pilih Saluran')} />
              </SettingsSelectTrigger>
              <SettingsSelectContent>
                {channels.map((c) => (
                  <SelectItem key={c.id} value={c.id} className="text-xs">
                    #{c.name}
                  </SelectItem>
                ))}
              </SettingsSelectContent>
            </Select>
          </SettingsField>

          {initialWebhook && (
            <>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">{t('Status Webhook')}</div>
                  <div className="text-2xs text-muted-foreground">
                    {enabled ? t('Aktif menerima payload POST') : t('Dijeda — permintaan masuk ditolak (403)')}
                  </div>
                </div>
                <Switch checked={enabled} onCheckedChange={setEnabled} />
              </div>

              {displayUrl && (
                <SettingsField
                  label={t('URL Endpoint Webhook')}
                  hint={
                    initialWebhook.deliveryCount !== undefined
                      ? t('{{count}} pengiriman tercatat', { count: initialWebhook.deliveryCount })
                      : undefined
                  }
                >
                  <div className="space-y-2">
                    <SettingsInput value={displayUrl} readOnly className="font-mono text-2xs" />
                    <div className="flex items-center gap-2">
                      <SettingsButton
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => copyText(displayUrl, t('URL Webhook berhasil disalin! 📋'))}
                      >
                        <Copy className="w-3 h-3" />
                        <span>{t('Copy URL')}</span>
                      </SettingsButton>
                      <SettingsButton
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={isRegenerating}
                        onClick={handleRegenerateToken}
                      >
                        <RefreshCw className={cn('w-3 h-3', isRegenerating && 'animate-spin')} />
                        <span>{isRegenerating ? t('Membuat ulang...') : t('Buat Ulang Token')}</span>
                      </SettingsButton>
                    </div>
                  </div>
                </SettingsField>
              )}
            </>
          )}
        </div>

        <DialogFooter className="gap-2">
          <SettingsButton variant="ghost" onClick={() => onOpenChange(false)}>
            {t('Batal')}
          </SettingsButton>
          <SettingsButton variant="primary" onClick={handleSubmit}>
            {initialWebhook ? t('Simpan Perubahan') : t('Simpan Webhook')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 3. Followed Channels Dialog (Live Cross-Posting Control) ────────────────
