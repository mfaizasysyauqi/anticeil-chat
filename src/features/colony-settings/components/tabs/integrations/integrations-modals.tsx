import React, { useState, useEffect } from 'react';
import { Webhook, Radio, Trash2, Plus } from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsField,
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
import { toast } from 'sonner';
import type { ColonyChannel } from '@/chat/chat-types';
import {
  webhooksApi,
  type AnnouncementChannelOption,
  type ColonyWebhook,
  type FollowedChannelItem,
} from '@/features/webhooks/api/webhooks-api';

export interface CreateWebhookDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  channels: ColonyChannel[];
  onCreateWebhook: (name: string, channelId: string, avatarUrl?: string) => void;
  initialWebhook?: ColonyWebhook | null;
  onUpdateWebhook?: (webhookId: string, updates: { name: string; channelId: string; avatarUrl?: string }) => void;
  t: (key: string) => string;
}

export function CreateWebhookDialog({
  isOpen,
  onOpenChange,
  channels,
  onCreateWebhook,
  initialWebhook,
  onUpdateWebhook,
  t,
}: CreateWebhookDialogProps) {
  const [name, setName] = useState(initialWebhook?.name || 'Captain Hook');
  const [channelId, setChannelId] = useState(initialWebhook?.channelId || channels[0]?.id || 'general');
  const [avatarUrl, setAvatarUrl] = useState(initialWebhook?.avatarUrl || '');

  useEffect(() => {
    if (isOpen) {
      setName(initialWebhook?.name || 'Captain Hook');
      setChannelId(initialWebhook?.channelId || channels[0]?.id || 'general');
      setAvatarUrl(initialWebhook?.avatarUrl || '');
    }
  }, [isOpen, initialWebhook, channels]);

  const handleSubmit = () => {
    const cleanName = name.trim() || 'Captain Hook';
    const cleanAvatar = avatarUrl.trim() || undefined;
    if (initialWebhook && onUpdateWebhook) {
      onUpdateWebhook(initialWebhook.id, { name: cleanName, channelId, avatarUrl: cleanAvatar });
    } else {
      onCreateWebhook(cleanName, channelId, cleanAvatar);
    }
    onOpenChange(false);
  };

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
              placeholder="e.g. TradingBot / DeployBot"
            />
          </SettingsField>

          <SettingsField label={t('Bot Avatar URL (Opsional)')}>
            <SettingsInput
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://example.com/avatar.png"
            />
          </SettingsField>

          <SettingsField label={t('Target Channel')}>
            <Select value={channelId} onValueChange={setChannelId}>
              <SettingsSelectTrigger>
                <SelectValue placeholder={t('Pilih Channel')} />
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
        </div>

        <DialogFooter className="gap-2">
          <SettingsButton
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            onClick={handleSubmit}
          >
            {initialWebhook ? t('Simpan Perubahan') : t('Simpan Webhook')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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
  t: (key: string) => string;
}) {
  const [followed, setFollowed] = useState<FollowedChannelItem[]>([]);
  const [sources, setSources] = useState<AnnouncementChannelOption[]>([]);
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [selectedTargetId, setSelectedTargetId] = useState(
    defaultTargetChannelId || channels[0]?.id || '',
  );
  const [isLoading, setIsLoading] = useState(false);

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
      toast.success(t('Channel berhasil diikuti! 📡'));
      setSelectedSourceId('');
      await loadData();
    } else {
      toast.error(t('Gagal mengikuti channel.'));
    }
  };

  const handleChangeTarget = async (followId: string, nextTargetId: string) => {
    if (!colonyId) return;
    const tgt = channels.find((c) => c.id === nextTargetId);
    const updated = await webhooksApi.updateFollowedChannel(colonyId, followId, {
      targetChannelId: nextTargetId,
      targetChannelName: tgt?.name,
    });
    if (updated) {
      toast.success(t('Channel tujuan diperbarui.'));
      await loadData();
    } else {
      toast.error(t('Gagal memperbarui channel tujuan.'));
    }
  };

  const handleUnfollow = async (followId: string) => {
    if (!colonyId) return;
    const ok = await webhooksApi.unfollowChannel(colonyId, followId);
    if (ok) {
      toast.info(t('Berhenti mengikuti channel.'));
      await loadData();
    } else {
      toast.error(t('Gagal menghapus langganan channel.'));
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="lg" className="bg-background border border-border text-foreground">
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
                    <SelectValue placeholder={t('Pilih sumber announcement')} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent>
                    {sources.length === 0 ? (
                      <SelectItem value="__none__" disabled className="text-xs text-muted-foreground">
                        {t('Belum ada channel pengumuman lain')}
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
                    <SelectValue placeholder={t('Channel tujuan')} />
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
              {t('Memuat daftar channel...')}
            </div>
          ) : followed.length === 0 ? (
            <SettingsCard padding="sm" className="text-xs text-muted-foreground text-center py-6">
              {t('Belum ada channel pengumuman yang diikuti.')}
            </SettingsCard>
          ) : (
            <SettingsListCard>
              {followed.map((item) => (
                <SettingsListRow key={item.id} className="p-3 gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-foreground truncate">
                      #{item.sourceChannelName}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {item.sourceColonyName} → #{item.targetChannelName || item.targetChannelId}
                    </div>
                  </div>
                  {channels.length > 0 && (
                    <div className="w-36 shrink-0">
                      <Select
                        value={item.targetChannelId}
                        onValueChange={(val) => handleChangeTarget(item.id, val)}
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
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => handleUnfollow(item.id)}
                    className="hover:text-destructive hover:border-destructive/40 shrink-0"
                    title={t('Unfollow')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </SettingsListRow>
              ))}
            </SettingsListCard>
          )}
        </div>

        <DialogFooter>
          <SettingsButton
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t('Tutup')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function TwitchIntegrationModal({
  isOpen,
  onOpenChange,
  isConnected,
  initialAccount = '',
  onConnect,
  onDisconnect,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isConnected: boolean;
  initialAccount?: string;
  onConnect: (account: string) => void;
  onDisconnect: () => void;
  t: (key: string) => string;
}) {
  const [account, setAccount] = useState(initialAccount);

  useEffect(() => {
    if (isOpen) {
      setAccount(initialAccount || '');
    }
  }, [isOpen, initialAccount]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background border border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <span>Twitch Creator Integration</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Hubungkan akun Twitch Anda untuk menyinkronkan subscriber ke peran otomatis dan menggunakan emotikon channel.')}
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <SettingsField label="Twitch Username / Channel URL">
            <SettingsInput
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder="e.g. shroud"
            />
          </SettingsField>
        </div>
        <DialogFooter className="gap-2">
          {isConnected ? (
            <SettingsButton
              variant="destructive"
              onClick={() => {
                onDisconnect();
                setAccount('');
                onOpenChange(false);
              }}
            >
              {t('Disconnect')}
            </SettingsButton>
          ) : null}
          <SettingsButton
            variant="primary"
            onClick={() => {
              if (!account.trim()) {
                toast.error(t('Masukkan username Twitch terlebih dahulu.'));
                return;
              }
              onConnect(account.trim());
              onOpenChange(false);
            }}
          >
            {t('Hubungkan Twitch')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function YoutubeIntegrationModal({
  isOpen,
  onOpenChange,
  isConnected,
  initialChannel = '',
  onConnect,
  onDisconnect,
  t,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isConnected: boolean;
  initialChannel?: string;
  onConnect: (channel: string) => void;
  onDisconnect: () => void;
  t: (key: string) => string;
}) {
  const [channel, setChannel] = useState(initialChannel);

  useEffect(() => {
    if (isOpen) {
      setChannel(initialChannel || '');
    }
  }, [isOpen, initialChannel]);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background border border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <span>YouTube Creator Integration</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Hubungkan channel YouTube Anda untuk memberikan peran khusus kepada member channel dan subscriber.')}
          </DialogDescription>
        </DialogHeader>
        <div className="py-2">
          <SettingsField label="YouTube Channel Handle or URL">
            <SettingsInput
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              placeholder="e.g. @MrBeast"
            />
          </SettingsField>
        </div>
        <DialogFooter className="gap-2">
          {isConnected ? (
            <SettingsButton
              variant="destructive"
              onClick={() => {
                onDisconnect();
                setChannel('');
                onOpenChange(false);
              }}
            >
              {t('Disconnect')}
            </SettingsButton>
          ) : null}
          <SettingsButton
            variant="destructive"
            onClick={() => {
              if (!channel.trim()) {
                toast.error(t('Masukkan handle YouTube terlebih dahulu.'));
                return;
              }
              onConnect(channel.trim());
              onOpenChange(false);
            }}
          >
            {t('Hubungkan YouTube')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
