import { useState, useEffect } from 'react';
import { Radio, Trash2, Plus, Send } from 'lucide-react';
import { SettingsBadge, SettingsButton, SettingsCard, SettingsListCard, SettingsListRow, SettingsSelectTrigger, SettingsSelectContent } from '@/shared/ui/settings-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/shared/ui/dialog';
import { Select, SelectItem, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { webhooksApi } from '@/features/webhooks/index';
import type { AnnouncementChannelOption, FollowedChannelItem } from '@/features/webhooks/index';
import type { TranslateFn } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-shared';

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
                      <div className="text-2xs text-muted-foreground truncate">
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
                            <SettingsSelectTrigger className="h-8 text-2xs">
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
