import React, { useState, useEffect, useRef } from 'react';
import {
  Webhook,
  Radio,
  Trash2,
  Plus,
  Copy,
  RefreshCw,
  Send,
  BookOpen,
  Shield,
  Terminal,
  Hash,
  Power,
  Upload,
  CheckCircle2,
  Tv,
} from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsCheckbox,
  SettingsField,
  SettingsFormLabel,
  SettingsInput,
  SettingsListCard,
  SettingsListRow,
  SettingsSelectTrigger,
  SettingsSelectContent,
} from '@/components/ui/settings-ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectItem,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { cn, sanitizeHref } from '@/lib/utils';
import type { Colony, ColonyApp, ColonyChannel, ColonyCreatorIntegration } from '@/chat/chat-types';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import {
  webhooksApi,
  type AnnouncementChannelOption,
  type ColonyWebhook,
  type FollowedChannelItem,
} from '@/features/webhooks/api/webhooks-api';

type TranslateFn = (key: string, params?: Record<string, any>) => string;

const AVAILABLE_BOT_PERMISSIONS = [
  { id: 'Send Messages', label: 'Kirim Pesan', desc: 'Izinkan bot mengirim pesan respon otomatis di saluran teks.' },
  { id: 'Embed Links', label: 'Sematkan Tautan', desc: 'Izinkan bot menampilkan kartu informasi kaya, pratinjau, dan embed interaktif.' },
  { id: 'Attach Files', label: 'Lampirkan File', desc: 'Izinkan bot mengunggah gambar render, audio, atau aset file.' },
  { id: 'Use Slash Commands', label: 'Gunakan Perintah Slash', desc: 'Izinkan anggota koloni memicu perintah /slash bot ini di obrolan.' },
  { id: 'Connect & Speak', label: 'Terhubung & Berbicara', desc: 'Izinkan bot bergabung dan menyiarkan audio/musik ke saluran suara.' },
  { id: 'Manage Roles', label: 'Kelola Peran', desc: 'Izinkan bot menetapkan reaction-role otomatis ke anggota.' },
  { id: 'Kick Members', label: 'Keluarkan Anggota', desc: 'Izinkan modul auto-moderasi bot mengeluarkan anggota yang melanggar aturan.' },
];

function copyText(value: string, toastMsg: string) {
  navigator.clipboard.writeText(value);
  toast.success(toastMsg);
}

// ── 1. Interactive Integrations Guide Dialog ────────────────────────────────

export function IntegrationsGuideDialog({
  isOpen,
  onOpenChange,
  sampleWebhookUrl,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  sampleWebhookUrl?: string;
  t: TranslateFn;
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com';
  const endpointUrl = sampleWebhookUrl
    ? sampleWebhookUrl.startsWith('http')
      ? sampleWebhookUrl
      : `${origin}${sampleWebhookUrl}`
    : `${origin}/api/v1/webhooks/<webhookId>/<token>`;

  const curlSnippet = `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "username": "DeployBot",
    "content": "Build produksi selesai tanpa galat.",
    "embeds": [{ "title": "Release v2.4", "description": "Semua unit test lolos." }]
  }'`;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="max-h-[88vh] overflow-y-auto bg-background border border-border text-foreground custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <BookOpen className="w-4 h-4 text-primary" />
            <span>{t('Panduan Mengelola Integrasi Colony')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Referensi resmi arsitektur webhook, cross-post saluran pengumuman, sinkronisasi kreator Twitch/YouTube, dan kontrol izin bot.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <SettingsCard padding="sm" className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-foreground">{t('1. Webhook HTTP Masuk & Rotasi Token')}</span>
              <SettingsButton
                size="xs"
                variant="outline"
                onClick={() => copyText(curlSnippet, t('Contoh cURL webhook berhasil disalin!'))}
              >
                <Copy className="w-3 h-3" />
                <span>{t('Salin cURL')}</span>
              </SettingsButton>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {t('Kirim permintaan POST berformat JSON dengan field content, username, dan opsional embeds. Gunakan tombol Buat Ulang Token bila URL bocor — URL lama langsung ditolak.')}
            </p>
            <pre className="p-2.5 rounded-lg bg-muted/50 border border-border text-[11px] font-mono overflow-x-auto text-foreground">
              {curlSnippet}
            </pre>
          </SettingsCard>

          <SettingsCard padding="sm" className="space-y-1.5">
            <span className="font-bold text-foreground block">{t('2. Saluran yang Diikuti (Penerusan Pengumuman)')}</span>
            <p className="text-muted-foreground leading-relaxed">
              {t('Setiap pesan atau webhook baru yang dikirim pada saluran pengumuman sumber otomatis diteruskan ke seluruh saluran tujuan yang aktif mengikuti, lengkap dengan penanda sumber asal dan pelacakan anti-loop.')}
            </p>
          </SettingsCard>

          <SettingsCard padding="sm" className="space-y-1.5">
            <span className="font-bold text-foreground block">{t('3. Sinkronisasi Peran Kreator Twitch & YouTube')}</span>
            <p className="text-muted-foreground leading-relaxed">
              {t('Hubungkan kanal Twitch atau YouTube Anda lalu pilih Peran Colony target (atau buat otomatis). Sistem memindai akun konektor asli milik anggota di Pengaturan Pengguna -> Konektor dan menetapkan peran serta menyinkronkan emote Twitch yang valid.')}
            </p>
          </SettingsCard>

          <SettingsCard padding="sm" className="space-y-1.5">
            <span className="font-bold text-foreground block">{t('4. Bot, App Directory & Ruang Lingkup Saluran')}</span>
            <p className="text-muted-foreground leading-relaxed">
              {t('Pasang bot melalui App Directory di sidebar, lalu klik Kelola untuk mengaktifkan/menjeda bot, mengatur hak akses granular, dan membatasi perintah slash ke saluran tertentu saja.')}
            </p>
          </SettingsCard>
        </div>

        <DialogFooter>
          <SettingsButton variant="primary" onClick={() => onOpenChange(false)}>
            {t('Mengerti')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 2. Create / Edit Webhook Dialog ─────────────────────────────────────────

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
                  <div className="text-[11px] text-muted-foreground">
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
                    <SettingsInput value={displayUrl} readOnly className="font-mono text-[11px]" />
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

export function FollowedChannelsDialog({
  isOpen,
  onOpenChange,
  colonyId,
  channels = [],
  defaultTargetChannelId,
  onChanged,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonyId?: string;
  channels?: ColonyChannel[];
  defaultTargetChannelId?: string;
  onChanged?: (items: FollowedChannelItem[]) => void;
  t: TranslateFn;
}) {
  const [followed, setFollowed] = useState<FollowedChannelItem[]>([]);
  const [sources, setSources] = useState<AnnouncementChannelOption[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState(
    defaultTargetChannelId || channels[0]?.id || '',
  );
  const [isLoading, setIsLoading] = useState(false);
  const [testingFollowId, setTestingFollowId] = useState<string | null>(null);

  const loadData = async () => {
    if (!colonyId) return;
    setIsLoading(true);
    try {
      const [list, avail] = await Promise.all([
        webhooksApi.getFollowedChannels(colonyId, defaultTargetChannelId),
        webhooksApi.getAnnouncementChannels(),
      ]);
      setFollowed(list);
      setSources(avail.filter((a) => a.colonyId !== colonyId));
      onChanged?.(list);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedTargetId(defaultTargetChannelId || channels[0]?.id || '');
      void loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, colonyId, defaultTargetChannelId]);

  const handleFollow = async () => {
    if (!colonyId || !selectedSourceId || !selectedTargetId) return;
    const src = sources.find((s) => s.id === selectedSourceId);
    const tgt = channels.find((c) => c.id === selectedTargetId);
    const created = await webhooksApi.followChannel({
      sourceChannelId: selectedSourceId,
      sourceColonyId: src?.colonyId,
      sourceChannelName: src?.name,
      sourceColonyName: src?.colonyName,
      targetColonyId: colonyId,
      targetChannelId: selectedTargetId,
      targetChannelName: tgt?.name,
    });
    if (created) {
      toast.success(t('Saluran berhasil diikuti! Pengumuman baru akan diteruskan otomatis. 📡'));
      setSelectedSourceId('');
      await loadData();
    } else {
      toast.error(t('Gagal mengikuti saluran.'));
    }
  };

  const handleUpdateFollow = async (
    followId: string,
    payload: { targetChannelId?: string; targetChannelName?: string; enabled?: boolean },
  ) => {
    if (!colonyId) return;
    const updated = await webhooksApi.updateFollowedChannel(colonyId, followId, payload);
    if (updated) {
      toast.success(t('Pengaturan saluran diikuti diperbarui.'));
      await loadData();
    } else {
      toast.error(t('Gagal memperbarui saluran diikuti.'));
    }
  };

  const handleTestFollow = async (followId: string) => {
    if (!colonyId) return;
    setTestingFollowId(followId);
    try {
      const res = await webhooksApi.testFollowedChannel(colonyId, followId);
      if (res.ok) {
        toast.success(t('Uji penerusan pengumuman berhasil dikirim ke saluran tujuan! 🚀'));
        await loadData();
      } else {
        toast.error(res.error || t('Gagal menguji penerusan pengumuman saluran.'));
      }
    } finally {
      setTestingFollowId(null);
    }
  };

  const handleUnfollow = async (followId: string) => {
    if (!colonyId) return;
    const ok = await webhooksApi.unfollowChannel(colonyId, followId);
    if (ok) {
      toast.info(t('Berhenti mengikuti saluran.'));
      await loadData();
    } else {
      toast.error(t('Gagal berhenti mengikuti saluran.'));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="bg-background border border-border text-foreground max-h-[88vh] overflow-y-auto custom-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Radio className="w-4 h-4 text-primary" />
            <span>{t('Channels Followed')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Receive updates automatically from Announcement channels across colonies into your chosen channel.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {colonyId && channels.length > 0 && (
            <SettingsCard padding="sm" className="space-y-3">
              <div className="text-xs font-bold text-foreground">
                {t('Follow a Channel')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <Select value={selectedSourceId} onValueChange={setSelectedSourceId}>
                  <SettingsSelectTrigger>
                    <SelectValue placeholder={t('Pilih saluran sumber')} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent>
                    {sources.length === 0 ? (
                      <SelectItem value="__none__" disabled className="text-xs text-muted-foreground">
                        {t('Belum ada saluran pengumuman lain')}
                      </SelectItem>
                    ) : (
                      sources.map((s) => (
                        <SelectItem key={s.id} value={s.id} className="text-xs">
                          #{s.name} ({s.colonyName})
                        </SelectItem>
                      ))
                    )}
                  </SettingsSelectContent>
                </Select>

                <Select value={selectedTargetId} onValueChange={setSelectedTargetId}>
                  <SettingsSelectTrigger>
                    <SelectValue placeholder={t('Saluran tujuan')} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent>
                    {channels.map((c) => (
                      <SelectItem key={c.id} value={c.id} className="text-xs">
                        #{c.name}
                      </SelectItem>
                    ))}
                  </SettingsSelectContent>
                </Select>
              </div>
              <div className="flex justify-end">
                <SettingsButton
                  variant="primary"
                  size="sm"
                  disabled={!selectedSourceId || selectedSourceId === '__none__' || !selectedTargetId}
                  onClick={handleFollow}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Follow Channel')}</span>
                </SettingsButton>
              </div>
            </SettingsCard>
          )}

          {isLoading ? (
            <div className="text-xs text-muted-foreground py-4 text-center">
              {t('Memuat daftar saluran...')}
            </div>
          ) : followed.length === 0 ? (
            <SettingsCard padding="sm" className="text-xs text-muted-foreground text-center py-6">
              {t('Belum ada saluran pengumuman yang diikuti.')}
            </SettingsCard>
          ) : (
            <SettingsListCard>
              {followed.map((item) => {
                const isEnabled = item.enabled !== false;
                return (
                  <SettingsListRow key={item.id} className="p-3 gap-3 flex-col sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground truncate">
                          #{item.sourceChannelName}
                        </span>
                        <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                          {isEnabled ? t('Aktif') : t('Dijeda')}
                        </SettingsBadge>
                        {typeof item.deliveryCount === 'number' && (
                          <SettingsBadge tone="default">
                            {t('{{count}} terkirim', { count: item.deliveryCount })}
                          </SettingsBadge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {item.sourceColonyName} → #{item.targetChannelName || item.targetChannelId}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {channels.length > 0 && (
                        <div className="w-36">
                          <Select
                            value={item.targetChannelId}
                            onValueChange={(val) => {
                              const tgt = channels.find((c) => c.id === val);
                              void handleUpdateFollow(item.id, { targetChannelId: val, targetChannelName: tgt?.name });
                            }}
                          >
                            <SettingsSelectTrigger className="h-8 text-[11px]">
                              <SelectValue />
                            </SettingsSelectTrigger>
                            <SettingsSelectContent>
                              {channels.map((c) => (
                                <SelectItem key={c.id} value={c.id} className="text-xs">
                                  #{c.name}
                                </SelectItem>
                              ))}
                            </SettingsSelectContent>
                          </Select>
                        </div>
                      )}

                      <SettingsButton
                        size="xs"
                        variant="outline"
                        disabled={!isEnabled || testingFollowId === item.id}
                        onClick={() => handleTestFollow(item.id)}
                        title={t('Kirim pesan uji penerusan pengumuman sekarang')}
                      >
                        <Send className="w-3 h-3" />
                        <span>{t('Test')}</span>
                      </SettingsButton>

                      <Switch
                        checked={isEnabled}
                        onCheckedChange={(checked) => void handleUpdateFollow(item.id, { enabled: checked })}
                      />

                      <SettingsButton
                        size="icon-sm"
                        variant="ghost"
                        onClick={() => handleUnfollow(item.id)}
                        className="hover:text-destructive hover:border-destructive/40 shrink-0"
                        title={t('Unfollow')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </SettingsButton>
                    </div>
                  </SettingsListRow>
                );
              })}
            </SettingsListCard>
          )}
        </div>

        <DialogFooter>
          <SettingsButton variant="outline" onClick={() => onOpenChange(false)}>
            {t('Tutup')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── 4. Shared Twitch & YouTube Creator Integration Modal ────────────────────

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
                  <div className="text-[11px] text-muted-foreground truncate">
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
                  className="text-[11px] font-semibold text-primary hover:underline shrink-0"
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
                  <div className="text-[11px] text-muted-foreground">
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

export function ManageBotPermissionsDialog({
  managingApp,
  channels = [],
  isSaving = false,
  isRevoking = false,
  onClose,
  onSave,
  onUninstall,
  t,
}: {
  managingApp: ColonyApp | null;
  channels?: ColonyChannel[];
  isSaving?: boolean;
  isRevoking?: boolean;
  onClose: () => void;
  onSave: (
    appId: string,
    updates: { permissions: string[]; allowedChannels: string[]; enabled: boolean },
  ) => Promise<void> | void;
  onUninstall: (appId: string, appName: string) => Promise<void> | void;
  t: TranslateFn;
}) {
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [editAllowedChannels, setEditAllowedChannels] = useState<string[]>([]);
  const [editEnabled, setEditEnabled] = useState<boolean>(true);
  const [allChannelsAllowed, setAllChannelsAllowed] = useState<boolean>(true);

  useEffect(() => {
    if (managingApp) {
      setEditPermissions(
        managingApp.permissions || ['Send Messages', 'Embed Links', 'Use Slash Commands'],
      );
      setEditAllowedChannels(managingApp.allowedChannels || []);
      setAllChannelsAllowed(
        !managingApp.allowedChannels || managingApp.allowedChannels.length === 0,
      );
      setEditEnabled(managingApp.enabled !== false);
    }
  }, [managingApp]);

  return (
    <Dialog open={!!managingApp} onOpenChange={(open) => !open && onClose()}>
      {managingApp && (
        <DialogContent size="md" className="max-h-[88vh] overflow-y-auto p-0 bg-background border-border text-foreground custom-scrollbar">
          <DialogHeader className="p-6 pb-4 border-b border-border">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-transparent border border-border flex items-center justify-center text-2xl shrink-0">
                  {managingApp.icon || '🤖'}
                </div>
                <div>
                    <DialogTitle className="text-base font-bold text-foreground flex items-center gap-1.5">
                    <span>{managingApp.name}</span>
                    {managingApp.verified && (
                      <span className="text-primary text-xs font-bold" title={t('Bot Terverifikasi')}>
                        ✓
                      </span>
                    )}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {t('Konfigurasi hak akses, izin slash command, dan batasan saluran bot.')}
                  </DialogDescription>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-transparent px-3 py-1.5 rounded-lg border border-border shrink-0">
                <Power
                  className={cn(
                    'w-3.5 h-3.5',
                    editEnabled ? 'text-success' : 'text-muted-foreground',
                  )}
                />
                <span className="text-xs font-semibold text-foreground">
                  {editEnabled ? t('Enabled') : t('Disabled')}
                </span>
                <Switch checked={editEnabled} onCheckedChange={setEditEnabled} />
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {managingApp.slashCommands && managingApp.slashCommands.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <SettingsFormLabel className="gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-primary" />
                    <span>{t('Daftar Perintah Slash')}</span>
                  </SettingsFormLabel>
                  <span className="text-[11px] text-muted-foreground">
                    {t('Tersedia di obrolan via "/"')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {managingApp.slashCommands.map((cmd) => (
                    <div
                      key={cmd}
                      onClick={() => copyText(cmd, t('Perintah {{cmd}} disalin ke clipboard!', { cmd }))}
                      className="p-2 rounded-lg bg-transparent border border-border hover:border-primary/60 text-xs font-mono text-primary flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="truncate">{cmd}</span>
                      <Copy className="w-3 h-3 text-muted-foreground/60 shrink-0 ml-1" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <SettingsFormLabel className="gap-1.5">
                <Shield className="w-3.5 h-3.5 text-primary" />
                <span>{t('Izin Bot & Hak Akses Colony')}</span>
              </SettingsFormLabel>

              <SettingsListCard>
                {AVAILABLE_BOT_PERMISSIONS.map((perm) => {
                  const isChecked = editPermissions.includes(perm.id);
                  return (
                    <SettingsListRow key={perm.id} className="p-3 gap-3 hover:bg-foreground/[0.02]">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground block">{t(perm.label)}</span>
                        <span className="text-[11px] text-muted-foreground block">{t(perm.desc)}</span>
                      </div>
                      <Switch
                        checked={isChecked}
                        onCheckedChange={(checked) => {
                          setEditPermissions((prev) =>
                            checked ? [...prev, perm.id] : prev.filter((p) => p !== perm.id),
                          );
                        }}
                      />
                    </SettingsListRow>
                  );
                })}
              </SettingsListCard>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <SettingsFormLabel className="gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-warning" />
                  <span>{t('Batasan Saluran')}</span>
                </SettingsFormLabel>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {allChannelsAllowed ? t('Semua Saluran') : t('Saluran Tertentu')}
                  </span>
                  <Switch
                    checked={allChannelsAllowed}
                    onCheckedChange={(checked) => {
                      setAllChannelsAllowed(checked);
                      if (checked) setEditAllowedChannels([]);
                    }}
                  />
                </div>
              </div>

              {!allChannelsAllowed && (
                <SettingsCard padding="sm" className="max-h-40 overflow-y-auto space-y-1.5 custom-scrollbar">
                  {channels.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-2 text-center">
                      {t('Tidak ada saluran teks yang ditemukan.')}
                    </p>
                  ) : (
                    channels.map((ch) => {
                      const isSelected = editAllowedChannels.includes(ch.id);
                      return (
                        <div
                          key={ch.id}
                          onClick={() =>
                            setEditAllowedChannels((prev) =>
                              isSelected ? prev.filter((id) => id !== ch.id) : [...prev, ch.id],
                            )
                          }
                          className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-foreground/[0.03] cursor-pointer text-xs"
                        >
                          <SettingsCheckbox
                            checked={isSelected}
                            onCheckedChange={(checked) =>
                              setEditAllowedChannels((prev) =>
                                checked ? [...prev, ch.id] : prev.filter((id) => id !== ch.id),
                              )
                            }
                          />
                          <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <span className="text-foreground font-medium">{ch.name}</span>
                        </div>
                      );
                    })
                  )}
                </SettingsCard>
              )}
            </div>
          </div>

          <DialogFooter className="p-4 bg-transparent border-t border-border flex flex-row items-center justify-between">
            <SettingsButton
              variant="destructive"
              size="default"
              disabled={isRevoking}
              onClick={() => onUninstall(managingApp.id, managingApp.name)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isRevoking ? t('Mencabut...') : t('Cabut Bot dari Colony')}</span>
            </SettingsButton>

            <div className="flex items-center gap-2">
              <SettingsButton variant="outline" size="default" onClick={onClose}>
                {t('Batal')}
              </SettingsButton>
              <SettingsButton
                variant="primary"
                size="default"
                disabled={isSaving}
                onClick={() =>
                  onSave(managingApp.id, {
                    permissions: editPermissions,
                    allowedChannels: allChannelsAllowed ? [] : editAllowedChannels,
                    enabled: editEnabled,
                  })
                }
                className="px-4"
              >
                {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
              </SettingsButton>
            </div>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
