import { useState, useEffect } from 'react';
import { Link2, RefreshCw, Send, Tv } from 'lucide-react';
import { SettingsBadge, SettingsButton } from '@/shared/ui/settings-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/shared/ui/dialog';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { Colony, ColonyChannel, ColonyCreatorIntegration } from '@/core/types';
import { coloniesApi } from '@/shared/api/colonies/colonies-api';
import {
  connectCreatorWithOAuth,
  disconnectCreatorPlatform,
  getCreatorConnectorStatus,
  type CreatorConnectorStatus,
} from '@/shared/api/auth/creator-oauth';
import type { TranslateFn } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-shared.ts';
import {
  CreatorIntegrationConnectedCard,
  CreatorIntegrationFormFields,
} from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/creator-integration/creator-integration-body.tsx';
import type { CreatorRoleOption } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/creator-integration/creator-integration-body.tsx';

const PROVIDER = 'youtube';
const PLATFORM_LABEL = 'YouTube';

export function YoutubeIntegrationModal({
  isOpen,
  onOpenChange,
  colonyId,
  channels = [],
  roles = [],
  initialConfig,
  onUpdated,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonyId: string;
  channels?: ColonyChannel[];
  roles?: CreatorRoleOption[];
  initialConfig?: ColonyCreatorIntegration;
  onUpdated?: (integrations: Colony['integrations']) => void;
  t: TranslateFn;
}) {
  const [channelInput, setChannelInput] = useState('');
  const [roleId, setRoleId] = useState('__auto__');
  const [graceDays, setGraceDays] = useState('7');
  const [notifChannelId, setNotifChannelId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTestingLive, setIsTestingLive] = useState(false);
  const [configState, setConfigState] = useState<ColonyCreatorIntegration | undefined>(initialConfig);
  const [oauthStatus, setOauthStatus] = useState<CreatorConnectorStatus | null>(null);
  const [isOauthBusy, setIsOauthBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setConfigState(initialConfig);
      setChannelInput(initialConfig?.channelName || initialConfig?.channelUrl || '');
      setRoleId(initialConfig?.roleId || '__auto__');
      setGraceDays(String(initialConfig?.gracePeriodDays || 7));
      setNotifChannelId(initialConfig?.notificationChannelId || channels[0]?.id || '');
    }
  }, [isOpen, initialConfig, channels]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    getCreatorConnectorStatus(PROVIDER)
      .then((status) => {
        if (!active) return;
        setOauthStatus(status);
        if (status.connected && status.accountName) {
          setChannelInput(status.accountName);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleOAuthConnect = async () => {
    setIsOauthBusy(true);
    try {
      const status = await connectCreatorWithOAuth(PROVIDER);
      setOauthStatus(status);
      if (status.accountName) setChannelInput(status.accountName);
      toast.success(
        t('Akun {{platform}} (@{{login}}) terverifikasi & terhubung via OAuth!', {
          platform: PLATFORM_LABEL,
          login: status.accountName || PLATFORM_LABEL,
        }),
      );
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : t('Gagal menghubungkan {{platform}} via OAuth.', { platform: PLATFORM_LABEL }),
      );
    } finally {
      setIsOauthBusy(false);
    }
  };

  const handleOAuthDisconnect = async () => {
    setIsOauthBusy(true);
    try {
      await disconnectCreatorPlatform(PROVIDER);
      setOauthStatus((prev) =>
        prev
          ? {
              ...prev,
              connected: false,
              accountName: null,
              displayName: null,
              avatarUrl: null,
              profileUrl: null,
            }
          : prev,
      );
      setChannelInput('');
      toast.info(t('Akun {{platform}} diputuskan.', { platform: PLATFORM_LABEL }));
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : t('Gagal memutuskan akun {{platform}}.', { platform: PLATFORM_LABEL }),
      );
    } finally {
      setIsOauthBusy(false);
    }
  };

  const handleSave = async () => {
    if (!channelInput.trim() && !oauthStatus?.connected) {
      toast.error(t('Masukkan handle atau URL YouTube terlebih dahulu.'));
      return;
    }
    setIsSaving(true);
    try {
      const selectedRole = roles.find((r) => r.id === roleId);
      const res = await coloniesApi.saveCreatorIntegration(colonyId, PROVIDER, {
        channelName: channelInput.trim(),
        channelUrl: channelInput.trim(),
        roleId: roleId === '__auto__' ? undefined : roleId,
        roleName: selectedRole?.name,
        gracePeriodDays: Number(graceDays),
        notificationChannelId: notifChannelId || undefined,
      });
      if (res?.integration) {
        setConfigState(res.integration);
        onUpdated?.(res.integrations);
        toast.success(
          t('Channel YouTube {{name}} berhasil disimpan!', { name: res.integration.channelName }),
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
      const res = await coloniesApi.syncCreatorIntegration(colonyId, PROVIDER, {
        ...(channelInput.trim()
          ? { channelName: channelInput.trim(), channelUrl: channelInput.trim() }
          : {}),
        roleId: roleId === '__auto__' ? undefined : roleId,
        roleName: selectedRole?.name,
        gracePeriodDays: Number(graceDays),
        notificationChannelId: notifChannelId || undefined,
      });
      if (res?.integration) {
        setConfigState(res.integration);
        if (res.integration.roleId) setRoleId(res.integration.roleId);
        onUpdated?.(res.integrations);
        toast.success(
          `${t('Sinkronisasi selesai: {{count}} anggota cocok ({{role}})', {
            count: res.syncedMembersCount || 0,
            role: res.role?.name || t('Peran'),
          })}.`,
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
      await coloniesApi.testCreatorAnnouncement(colonyId, PROVIDER, {
        channelId: notifChannelId || channels[0]?.id,
      });
      toast.success(t('Notifikasi pengumuman live berhasil dikirim ke saluran pilihan!'));
    } catch (e: any) {
      toast.error(e?.message || t('Gagal mengirim uji notifikasi live.'));
    } finally {
      setIsTestingLive(false);
    }
  };

  const handleDisconnect = async () => {
    const res = await coloniesApi.disconnectCreatorIntegration(colonyId, PROVIDER);
    onUpdated?.(res?.integrations);
    setConfigState(undefined);
    toast.info(t('Integrasi YouTube diputuskan.'));
    onOpenChange(false);
  };

  const isConnected = Boolean(configState?.connected);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="max-h-[88vh] overflow-y-auto bg-background border border-border text-foreground custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Tv className="size-4 text-destructive" />
            <span>{t('Integrasi Kreator YouTube')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t(
              'Hubungkan kanal YouTube untuk sinkronisasi Role membership dan pengiriman pengumuman live/video otomatis.',
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <CreatorIntegrationConnectedCard
            isConnected={isConnected}
            configState={configState}
            t={t}
          />

          <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {oauthStatus?.connected && oauthStatus.avatarUrl ? (
                <img
                  src={oauthStatus.avatarUrl}
                  alt={oauthStatus.displayName || PLATFORM_LABEL}
                  className="size-8 rounded-full object-cover border border-border shrink-0"
                />
              ) : (
                <div className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0">
                  <Link2 className="size-4 text-muted-foreground" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                  <span className="truncate">
                    {oauthStatus?.connected
                      ? oauthStatus.displayName || oauthStatus.accountName
                      : t('Hubungkan akun {{platform}} via OAuth', { platform: PLATFORM_LABEL })}
                  </span>
                  {oauthStatus?.connected && (
                    <SettingsBadge tone="success">{t('Terverifikasi')}</SettingsBadge>
                  )}
                </div>
                <div className="text-2xs text-muted-foreground truncate">
                  {oauthStatus?.connected
                    ? t('Akun platform asli terverifikasi kepemilikannya.')
                    : oauthStatus?.configured === false
                      ? t('OAuth belum dikonfigurasi di server.')
                      : t('Verifikasi channel dengan login resmi, tanpa mengetik manual.')}
                </div>
              </div>
            </div>
            {oauthStatus?.connected ? (
              <SettingsButton
                type="button"
                variant="outline"
                size="sm"
                disabled={isOauthBusy}
                onClick={handleOAuthDisconnect}
              >
                {t('Putuskan')}
              </SettingsButton>
            ) : (
              <SettingsButton
                type="button"
                variant="outline"
                size="sm"
                disabled={isOauthBusy || oauthStatus?.configured === false}
                onClick={handleOAuthConnect}
              >
                {isOauthBusy ? t('Menyambung...') : t('Hubungkan')}
              </SettingsButton>
            )}
          </div>

          <CreatorIntegrationFormFields
            channelLocked={Boolean(oauthStatus?.connected)}
            channelInput={channelInput}
            setChannelInput={setChannelInput}
            roleId={roleId}
            setRoleId={setRoleId}
            roles={roles}
            graceDays={graceDays}
            setGraceDays={setGraceDays}
            channels={channels}
            notifChannelId={notifChannelId}
            setNotifChannelId={setNotifChannelId}
            t={t}
          />

          {isConnected && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <SettingsButton
                type="button"
                variant="outline"
                size="sm"
                disabled={isSyncing}
                onClick={handleSyncNow}
              >
                <RefreshCw className={cn('size-3.5', isSyncing && 'animate-spin')} />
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
                  <Send className="size-3.5" />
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
            {isSaving ? t('Menyimpan...') : isConnected ? t('Simpan Pengaturan') : t('Hubungkan YouTube')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
