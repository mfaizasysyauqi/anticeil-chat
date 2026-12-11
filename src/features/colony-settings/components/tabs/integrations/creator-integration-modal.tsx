import React, { useState, useEffect } from 'react';
import { RefreshCw, Send, CheckCircle2, Tv } from 'lucide-react';
import { SettingsBadge, SettingsButton, SettingsCard, SettingsField, SettingsInput, SettingsSelectTrigger, SettingsSelectContent } from '@/components/ui/settings-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectItem, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { cn, sanitizeHref } from '@/lib/utils';
import type { Colony, ColonyChannel, ColonyCreatorIntegration } from '@/chat/chat-types';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import type { TranslateFn } from './integrations-shared';

interface CreatorRoleOption {
  id: string;
  name: string;
  color?: string;
}

function CreatorIntegrationModal({
  provider,
  isOpen,
  onOpenChange,
  colonyId,
  channels = [],
  roles = [],
  initialConfig,
  onUpdated,
  t,
}: {
  provider: 'twitch' | 'youtube';
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonyId: string;
  channels?: ColonyChannel[];
  roles?: CreatorRoleOption[];
  initialConfig?: ColonyCreatorIntegration;
  onUpdated?: (integrations: Colony['integrations']) => void;
  t: TranslateFn;
}) {
  const isTwitch = provider === 'twitch';
  const [channelInput, setChannelInput] = useState('');
  const [roleId, setRoleId] = useState('__auto__');
  const [graceDays, setGraceDays] = useState('7');
  const [syncEmotes, setSyncEmotes] = useState(true);
  const [notifChannelId, setNotifChannelId] = useState('');
  const [customEmoteName, setCustomEmoteName] = useState('');
  const [customEmoteUrl, setCustomEmoteUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTestingLive, setIsTestingLive] = useState(false);
  const [configState, setConfigState] = useState<ColonyCreatorIntegration | undefined>(initialConfig);

  useEffect(() => {
    if (isOpen) {
      setConfigState(initialConfig);
      setChannelInput(
        (isTwitch ? initialConfig?.accountName : initialConfig?.channelName) ||
          initialConfig?.channelUrl ||
          '',
      );
      setRoleId(initialConfig?.roleId || '__auto__');
      setGraceDays(String(initialConfig?.gracePeriodDays || 7));
      setSyncEmotes(initialConfig?.syncEmotes !== false);
      setNotifChannelId(initialConfig?.notificationChannelId || channels[0]?.id || '');
      setCustomEmoteName('');
      setCustomEmoteUrl('');
    }
  }, [isOpen, initialConfig, isTwitch, channels]);

  const handleSave = async () => {
    if (!channelInput.trim()) {
      toast.error(t(isTwitch ? 'Masukkan username atau URL Twitch terlebih dahulu.' : 'Masukkan handle atau URL YouTube terlebih dahulu.'));
      return;
    }
    setIsSaving(true);
    try {
      const selectedRole = roles.find((r) => r.id === roleId);
      const res = await coloniesApi.saveCreatorIntegration(colonyId, provider, {
        ...(isTwitch ? { accountName: channelInput.trim() } : { channelName: channelInput.trim() }),
        channelUrl: channelInput.trim(),
        roleId: roleId === '__auto__' ? undefined : roleId,
        roleName: selectedRole?.name,
        gracePeriodDays: Number(graceDays),
        syncEmotes: isTwitch ? syncEmotes : undefined,
        notificationChannelId: notifChannelId || undefined,
      });
      if (res?.integration) {
        setConfigState(res.integration);
        onUpdated?.(res.integrations);
        toast.success(
          isTwitch
            ? t('Akun Twitch {{name}} berhasil disimpan!', { name: res.integration.accountName })
            : t('Channel YouTube {{name}} berhasil disimpan!', { name: res.integration.channelName }),
        );
      }
    } catch (e: any) {
      toast.error(e?.message || t('Gagal menyimpan integrasi kreator.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      const selectedRole = roles.find((r) => r.id === roleId);
      const customEmotes =
        isTwitch && customEmoteName.trim() && customEmoteUrl.trim()
          ? [{ name: customEmoteName.trim(), url: customEmoteUrl.trim() }]
          : undefined;
      const res = await coloniesApi.syncCreatorIntegration(colonyId, provider, {
        ...(channelInput.trim()
          ? isTwitch
            ? { accountName: channelInput.trim(), channelUrl: channelInput.trim() }
            : { channelName: channelInput.trim(), channelUrl: channelInput.trim() }
          : {}),
        roleId: roleId === '__auto__' ? undefined : roleId,
        roleName: selectedRole?.name,
        gracePeriodDays: Number(graceDays),
        syncEmotes: isTwitch ? syncEmotes : undefined,
        notificationChannelId: notifChannelId || undefined,
        customEmotes,
      });
      if (res?.integration) {
        setConfigState(res.integration);
        if (res.integration.roleId) setRoleId(res.integration.roleId);
        onUpdated?.(res.integrations);
        setCustomEmoteName('');
        setCustomEmoteUrl('');
        toast.success(
          `${t('Sinkronisasi selesai: {{count}} anggota cocok ({{role}})', {
            count: res.syncedMembersCount || 0,
            role: res.role?.name || t('Peran'),
          })}${
            isTwitch && res.syncedEmotesCount
              ? ` • ${t('+{{count}} emote ditambahkan', { count: res.syncedEmotesCount })}`
              : ''
          }.`,
        );
      }
    } catch (e: any) {
      toast.error(e?.message || t('Gagal menjalankan sinkronisasi.'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTestLive = async () => {
    setIsTestingLive(true);
    try {
      await coloniesApi.testCreatorAnnouncement(colonyId, provider, {
        channelId: notifChannelId || channels[0]?.id,
      });
      toast.success(t('Notifikasi pengumuman live berhasil dikirim ke saluran pilihan! 🎉'));
    } catch (e: any) {
      toast.error(e?.message || t('Gagal mengirim uji notifikasi live.'));
    } finally {
      setIsTestingLive(false);
    }
  };

  const handleDisconnect = async () => {
    const res = await coloniesApi.disconnectCreatorIntegration(colonyId, provider);
    onUpdated?.(res?.integrations);
    setConfigState(undefined);
    toast.info(t(isTwitch ? 'Integrasi Twitch diputuskan.' : 'Integrasi YouTube diputuskan.'));
    onOpenChange(false);
  };

  const isConnected = Boolean(configState?.connected);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="max-h-[88vh] overflow-y-auto bg-background border border-border text-foreground custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Tv className={cn('w-4 h-4', isTwitch ? 'text-brand-twitch' : 'text-destructive')} />
            <span>{t(isTwitch ? 'Integrasi Kreator Twitch' : 'Integrasi Kreator YouTube')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t(
              isTwitch
                ? 'Sinkronkan pelanggan Twitch ke Role Colony, aktifkan periode tenggang, emote khusus, dan notifikasi siaran langsung.'
                : 'Hubungkan kanal YouTube untuk sinkronisasi Role membership dan pengiriman pengumuman live/video otomatis.',
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {isConnected && (
            <SettingsCard padding="sm" className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {configState?.avatarUrl ? (
                  <img
                    src={configState.avatarUrl}
                    alt={configState.displayTitle || ''}
                    className="w-9 h-9 rounded-full object-cover border border-border shrink-0"
                  />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                    <span>{configState?.displayTitle || configState?.accountName || configState?.channelName}</span>
                    {configState?.verifiedOnline && (
                      <SettingsBadge tone="success">{t('Terverifikasi')}</SettingsBadge>
                    )}
                  </div>
                  <div className="text-2xs text-muted-foreground truncate">
                    {t('{{count}} anggota disinkronkan', { count: configState?.syncedMembersCount ?? 0 })}
                    {isTwitch && typeof configState?.syncedEmotesCount === 'number'
                      ? ` • ${t('{{count}} emote colony', { count: configState.syncedEmotesCount })}`
                      : ''}
                  </div>
                </div>
              </div>
              {sanitizeHref(configState?.channelUrl) && (
                <a
                  href={sanitizeHref(configState?.channelUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-2xs font-semibold text-primary hover:underline shrink-0"
                >
                  {t('Buka Kanal')}
                </a>
              )}
            </SettingsCard>
          )}

          <SettingsField
            label={t(
              isTwitch ? 'Username Twitch / URL Kanal' : 'Handle YouTube (@nama) / URL',
            )}
          >
            <SettingsInput
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              placeholder={t(
                isTwitch
                  ? 'cth. shroud atau https://twitch.tv/shroud'
                  : 'cth. @MrBeast atau https://youtube.com/@handle',
              )}
            />
          </SettingsField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SettingsField label={t('Peran Target Sinkronisasi')}>
              <Select value={roleId} onValueChange={setRoleId}>
                <SettingsSelectTrigger>
                  <SelectValue />
                </SettingsSelectTrigger>
                <SettingsSelectContent>
                  <SelectItem value="__auto__" className="text-xs">
                    {t(isTwitch ? 'Buat / Gunakan "Twitch Subscriber"' : 'Buat / Gunakan "YouTube Member"')}
                  </SelectItem>
                  {roles
                    .filter((r) => r.id !== 'role-owner' && r.id !== 'everyone')
                    .map((r) => (
                      <SelectItem key={r.id} value={r.id} className="text-xs">
                        {r.name}
                      </SelectItem>
                    ))}
                </SettingsSelectContent>
              </Select>
            </SettingsField>

            <SettingsField label={t('Masa Tenggang (Hari)')}>
              <Select value={graceDays} onValueChange={setGraceDays}>
                <SettingsSelectTrigger>
                  <SelectValue />
                </SettingsSelectTrigger>
                <SettingsSelectContent>
                  {['1', '3', '7', '14', '30'].map((d) => (
                    <SelectItem key={d} value={d} className="text-xs">
                      {d} {t('Hari')}
                    </SelectItem>
                  ))}
                </SettingsSelectContent>
              </Select>
            </SettingsField>
          </div>

          {channels.length > 0 && (
            <SettingsField label={t('Saluran Pengumuman Live / Video')}>
              <Select value={notifChannelId} onValueChange={setNotifChannelId}>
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
          )}

          {isTwitch && (
            <div className="space-y-3 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-foreground">{t('Sinkronkan Emote Twitch ke Colony')}</div>
                  <div className="text-2xs text-muted-foreground">
                    {t('Impor emote publik kanal Twitch atau tambahkan emote kustom secara langsung.')}
                  </div>
                </div>
                <Switch checked={syncEmotes} onCheckedChange={setSyncEmotes} />
              </div>

              {syncEmotes && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <SettingsInput
                    value={customEmoteName}
                    onChange={(e) => setCustomEmoteName(e.target.value)}
                    placeholder={t('Nama emote opsional (cth: hype)')}
                    className="h-8 text-xs"
                  />
                  <SettingsInput
                    value={customEmoteUrl}
                    onChange={(e) => setCustomEmoteUrl(e.target.value)}
                    placeholder={t('URL gambar emote (https://...)')}
                    className="h-8 text-xs"
                  />
                </div>
              )}
            </div>
          )}

          {isConnected && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <SettingsButton
                type="button"
                variant="outline"
                size="sm"
                disabled={isSyncing}
                onClick={handleSyncNow}
              >
                <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
                <span>{isSyncing ? t('Menyinkronkan...') : t('Sinkronkan Sekarang')}</span>
              </SettingsButton>

              {channels.length > 0 && (
                <SettingsButton
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isTestingLive}
                  onClick={handleTestLive}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isTestingLive ? t('Mengirim...') : t('Uji Notifikasi Live')}</span>
                </SettingsButton>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          {isConnected && (
            <SettingsButton variant="destructive" onClick={handleDisconnect}>
              {t('Disconnect')}
            </SettingsButton>
          )}
          <SettingsButton variant="primary" disabled={isSaving} onClick={handleSave}>
            {isSaving ? t('Menyimpan...') : isConnected ? t('Simpan Pengaturan') : t(isTwitch ? 'Hubungkan Twitch' : 'Hubungkan YouTube')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TwitchIntegrationModal(
  props: Omit<React.ComponentProps<typeof CreatorIntegrationModal>, 'provider'>,
) {
  return <CreatorIntegrationModal provider="twitch" {...props} />;
}

export function YoutubeIntegrationModal(
  props: Omit<React.ComponentProps<typeof CreatorIntegrationModal>, 'provider'>,
) {
  return <CreatorIntegrationModal provider="youtube" {...props} />;
}

// ── 5. Shared Manage Bot Permissions & Channel Scope Dialog ─────────────────
