import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Info,
  Loader2,
  Megaphone,
  Plus,
  Radio,
  RefreshCw,
  Send,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import {
  SettingsBadge,
  SettingsBanner,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsField,
  SettingsListCard,
  SettingsListRow,
  SettingsSearchInput,
  SettingsSectionTitle,
  SettingsSelectContent,
  SettingsSelectTrigger,
} from '@/shared/ui/settings-ui';
import { ConfirmDialog, MediumDialog } from '@/shared/ui/dialog';
import { Select, SelectGroup, SelectItem, SelectLabel, SelectValue } from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils';
import { toast } from 'sonner';
import type { ColonyChannel } from '@/core/types';
import { webhooksApi } from '@/shared/webhooks';
import type {
  AnnouncementChannelOption,
  FollowedChannelItem,
  UpdateFollowedChannelInput,
} from '@/shared/webhooks';
import type { TranslateFn } from '@/shared/modulith/colony-settings/presentation/components/tabs/integrations/integrations-shared.ts';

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
  const [isFollowing, setIsFollowing] = useState(false);
  const [busyRows, setBusyRows] = useState<Record<string, 'update' | 'test' | 'delete'>>({});
  const [pendingUnfollow, setPendingUnfollow] = useState<FollowedChannelItem | null>(null);
  const [query, setQuery] = useState('');

  const loadData = useCallback(async () => {
    if (!colonyId) {
      setFollowed([]);
      setSources([]);
      onChanged?.([]);
      return;
    }

    setIsLoading(true);
    try {
      const [list, available] = await Promise.all([
        webhooksApi.getFollowedChannels(colonyId, defaultTargetChannelId),
        webhooksApi.getAnnouncementChannels(),
      ]);
      setFollowed(list);
      setSources(available.filter((a) => a.colonyId !== colonyId));
      onChanged?.(list);
    } finally {
      setIsLoading(false);
    }
  }, [colonyId, defaultTargetChannelId, onChanged]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setPendingUnfollow(null);
    loadData().catch(() => undefined);
  }, [isOpen, loadData]);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedTargetId((prev) => {
      if (prev && channels.some((c) => c.id === prev)) return prev;
      if (defaultTargetChannelId && channels.some((c) => c.id === defaultTargetChannelId)) {
        return defaultTargetChannelId;
      }
      return channels[0]?.id || '';
    });
  }, [channels, defaultTargetChannelId, isOpen]);

  useEffect(() => {
    if (selectedSourceId && !sources.some((s) => s.id === selectedSourceId)) {
      setSelectedSourceId('');
    }
  }, [sources, selectedSourceId]);

  const followableSources = useMemo(
    () =>
      sources.filter(
        (src) =>
          !followed.some(
            (item) =>
              item.sourceChannelId === src.id && item.targetChannelId === selectedTargetId,
          ),
      ),
    [sources, followed, selectedTargetId],
  );

  const sourceGroups = useMemo(() => groupSourcesByColony(followableSources), [followableSources]);

  const filteredFollowed = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return followed;
    return followed.filter((item) =>
      [item.sourceChannelName, item.sourceColonyName, item.targetChannelName, item.targetChannelId]
        .map((value) => String(value || '').toLowerCase())
        .some((value) => value.includes(q)),
    );
  }, [followed, query]);

  const markRowBusy = (followId: string, action: 'update' | 'test' | 'delete') =>
    setBusyRows((prev) => ({ ...prev, [followId]: action }));

  const clearRowBusy = (followId: string) =>
    setBusyRows((prev) => {
      const next = { ...prev };
      delete next[followId];
      return next;
    });

  const handleFollow = async () => {
    if (!colonyId || !selectedSourceId || !selectedTargetId || isFollowing) return;
    const src = sources.find((s) => s.id === selectedSourceId);
    const tgt = channels.find((c) => c.id === selectedTargetId);
    setIsFollowing(true);
    try {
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
        toast.success(t('Saluran berhasil diikuti! Pengumuman baru akan diteruskan otomatis.'));
        setSelectedSourceId('');
        await loadData();
      } else {
        toast.error(t('Gagal mengikuti saluran.'));
      }
    } finally {
      setIsFollowing(false);
    }
  };

  const handleUpdateFollow = async (
    item: FollowedChannelItem,
    payload: UpdateFollowedChannelInput,
  ) => {
    if (!colonyId || busyRows[item.id]) return;
    markRowBusy(item.id, 'update');
    try {
      const updated = await webhooksApi.updateFollowedChannel(colonyId, item.id, payload);
      if (updated) {
        toast.success(t('Pengaturan saluran diikuti diperbarui.'));
        await loadData();
      } else {
        toast.error(t('Gagal memperbarui saluran diikuti.'));
      }
    } finally {
      clearRowBusy(item.id);
    }
  };

  const handleTestFollow = async (item: FollowedChannelItem) => {
    if (!colonyId || busyRows[item.id]) return;
    markRowBusy(item.id, 'test');
    try {
      const res = await webhooksApi.testFollowedChannel(colonyId, item.id);
      if (res.ok) {
        toast.success(t('Uji penerusan pengumuman berhasil dikirim ke saluran tujuan!'));
        await loadData();
      } else {
        toast.error(res.error || t('Gagal menguji penerusan pengumuman saluran.'));
      }
    } finally {
      clearRowBusy(item.id);
    }
  };

  const handleUnfollow = async (item: FollowedChannelItem) => {
    if (!colonyId || busyRows[item.id]) return;
    markRowBusy(item.id, 'delete');
    try {
      const ok = await webhooksApi.unfollowChannel(colonyId, item.id);
      if (ok) {
        toast.info(t('Berhenti mengikuti saluran.'));
        await loadData();
      } else {
        toast.error(t('Gagal berhenti mengikuti saluran.'));
      }
    } finally {
      clearRowBusy(item.id);
      setPendingUnfollow(null);
    }
  };

  return (
    <>
      <MediumDialog
        open={isOpen}
        onOpenChange={onOpenChange}
        icon={
          <span className="size-7 rounded-lg border border-border flex items-center justify-center text-primary shrink-0">
            <Radio className="size-4" />
          </span>
        }
        title={t('Channels Followed')}
        description={t(
          'Receive updates automatically from Announcement channels across colonies into your chosen channel.',
        )}
        bodyClassName="space-y-4"
        footer={
          <div className="w-full flex items-center justify-between gap-2">
            <span className="text-2xs text-muted-foreground">
              {t('{{count}} saluran', { count: followed.length })}
              {' • '}
              {t('{{count}} aktif meneruskan', {
                count: followed.filter((f) => f.enabled !== false).length,
              })}
            </span>
            <SettingsButton variant="outline" onClick={() => onOpenChange(false)}>
              {t('Tutup')}
            </SettingsButton>
          </div>
        }
      >
        {!colonyId && (
          <SettingsBanner tone="warning" icon={<TriangleAlert className="size-4" />}>
            {t('Data Colony tidak tersedia. Buka dialog ini dari pengaturan Colony atau Saluran.')}
          </SettingsBanner>
        )}

        {colonyId && channels.length === 0 && (
          <SettingsBanner tone="info" icon={<Info className="size-4" />}>
            {t(
              'Colony ini belum memiliki saluran. Buat saluran terlebih dahulu untuk menerima pengumuman yang diikuti.',
            )}
          </SettingsBanner>
        )}

        {colonyId && channels.length > 0 && (
          <SettingsCard padding="sm" className="space-y-3">
            <SettingsSectionTitle
              title={t('Follow a Channel')}
              description={t('Pilih saluran pengumuman sumber dan saluran tujuan penerusan.')}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <SettingsField label={t('Saluran Sumber')}>
                <Select
                  value={selectedSourceId}
                  onValueChange={setSelectedSourceId}
                  disabled={isFollowing}
                >
                  <SettingsSelectTrigger>
                    <SelectValue placeholder={t('Pilih saluran sumber')} />
                  </SettingsSelectTrigger>
                  <SettingsSelectContent className="max-h-72">
                    {sourceGroups.length === 0 ? (
                      <SelectItem value="__none__" disabled className="text-xs text-muted-foreground">
                        {sources.length === 0
                          ? t('Belum ada saluran pengumuman lain')
                          : t('Semua saluran pengumuman sudah diikuti ke saluran tujuan ini.')}
                      </SelectItem>
                    ) : (
                      sourceGroups.map((group) => (
                        <SelectGroup key={group.colonyId}>
                          <SelectLabel className="text-2xs font-bold text-muted-foreground">
                            {group.colonyName}
                          </SelectLabel>
                          {group.items.map((src) => (
                            <SelectItem key={src.id} value={src.id} className="text-xs">
                              #{src.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))
                    )}
                  </SettingsSelectContent>
                </Select>
              </SettingsField>

              <SettingsField label={t('Saluran Tujuan')}>
                <Select
                  value={selectedTargetId}
                  onValueChange={setSelectedTargetId}
                  disabled={isFollowing}
                >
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
              </SettingsField>
            </div>

            <div className="flex justify-end">
              <SettingsButton
                variant="primary"
                size="sm"
                disabled={
                  isFollowing ||
                  !selectedSourceId ||
                  selectedSourceId === '__none__' ||
                  !selectedTargetId
                }
                onClick={handleFollow}
              >
                {isFollowing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                <span>{isFollowing ? t('Mengikuti...') : t('Follow Channel')}</span>
              </SettingsButton>
            </div>
          </SettingsCard>
        )}

        <div className="space-y-2">
          <SettingsSectionTitle
            title={t('Daftar Saluran Diikuti')}
            badge={<SettingsBadge tone="default">{followed.length}</SettingsBadge>}
            action={
              <SettingsButton
                size="icon-sm"
                variant="ghost"
                onClick={() => {
                  loadData().catch(() => undefined);
                }}
                disabled={isLoading || !colonyId}
                aria-label={t('Muat ulang daftar saluran diikuti')}
                title={t('Muat ulang')}
              >
                <RefreshCw className={cn('size-3.5', isLoading && 'animate-spin')} />
              </SettingsButton>
            }
          />

          {followed.length > 4 && (
            <SettingsSearchInput
              value={query}
              onValueChange={setQuery}
              placeholder={t('Cari saluran diikuti...')}
            />
          )}

          {isLoading && followed.length === 0 ? (
            <SettingsCard
              padding="sm"
              className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground"
            >
              <Loader2 className="size-3.5 animate-spin" />
              <span>{t('Memuat daftar saluran...')}</span>
            </SettingsCard>
          ) : followed.length === 0 ? (
            <SettingsEmptyState
              icon={<Radio className="size-4" />}
              title={t('Belum ada saluran pengumuman yang diikuti.')}
              description={t(
                'Ikuti saluran pengumuman dari Colony lain untuk menerima pembaruan otomatis di saluran ini.',
              )}
            />
          ) : filteredFollowed.length === 0 ? (
            <SettingsCard
              padding="sm"
              className="text-xs text-muted-foreground text-center py-6"
            >
              {t('Tidak ada saluran yang cocok dengan pencarian.')}
            </SettingsCard>
          ) : (
            <SettingsListCard>
              {filteredFollowed.map((item) => {
                const isEnabled = item.enabled !== false;
                const rowAction = busyRows[item.id];
                const isRowBusy = Boolean(rowAction);
                const lastDeliveredAt = formatFollowTimestamp(item.lastDeliveredAt);

                return (
                  <SettingsListRow
                    key={item.id}
                    className="p-3 gap-3 flex-col sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Megaphone className="size-3.5 text-muted-foreground shrink-0" />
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
                        {lastDeliveredAt ? ` • ${lastDeliveredAt}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      {channels.length > 0 && (
                        <div className="w-36">
                          <Select
                            value={item.targetChannelId}
                            onValueChange={(value) => {
                              const target = channels.find((c) => c.id === value);
                              handleUpdateFollow(item, {
                                targetChannelId: value,
                                targetChannelName: target?.name,
                              });
                            }}
                            disabled={isRowBusy}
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
                        disabled={!isEnabled || isRowBusy}
                        onClick={() => handleTestFollow(item)}
                        title={t('Kirim pesan uji penerusan pengumuman sekarang')}
                      >
                        {rowAction === 'test' ? (
                          <Loader2 className="size-3 animate-spin" />
                        ) : (
                          <Send className="size-3" />
                        )}
                        <span>{t('Test')}</span>
                      </SettingsButton>

                      <Switch
                        checked={isEnabled}
                        disabled={isRowBusy}
                        onCheckedChange={(checked) =>
                          handleUpdateFollow(item, { enabled: checked })
                        }
                        aria-label={t('Aktifkan penerusan saluran')}
                      />

                      <SettingsButton
                        size="icon-sm"
                        variant="ghost"
                        disabled={isRowBusy}
                        onClick={() => setPendingUnfollow(item)}
                        className="hover:text-destructive hover:border-destructive/40 shrink-0"
                        aria-label={t('Unfollow')}
                        title={t('Unfollow')}
                      >
                        {rowAction === 'delete' ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="size-3.5" />
                        )}
                      </SettingsButton>
                    </div>
                  </SettingsListRow>
                );
              })}
            </SettingsListCard>
          )}
        </div>
      </MediumDialog>

      <ConfirmDialog
        open={Boolean(pendingUnfollow)}
        onOpenChange={(open) => {
          if (!open) setPendingUnfollow(null);
        }}
        title={t('Berhenti Mengikuti Saluran')}
        description={t(
          'Pengumuman dari #{{channel}} tidak akan diteruskan lagi ke Colony ini.',
          { channel: pendingUnfollow?.sourceChannelName || '' },
        )}
        icon={<Trash2 className="size-4 text-destructive" />}
        confirmLabel={t('Unfollow')}
        cancelLabel={t('Batal')}
        isLoading={pendingUnfollow ? busyRows[pendingUnfollow.id] === 'delete' : false}
        onConfirm={() => {
          if (pendingUnfollow) handleUnfollow(pendingUnfollow);
        }}
        onClose={() => setPendingUnfollow(null)}
      />
    </>
  );
}

function formatFollowTimestamp(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function groupSourcesByColony(items: AnnouncementChannelOption[]) {
  const groups = new Map<
    string,
    { colonyId: string; colonyName: string; items: AnnouncementChannelOption[] }
  >();

  for (const item of items) {
    const key = item.colonyId || 'unknown';
    const group = groups.get(key);
    if (group) {
      group.items.push(item);
    } else {
      groups.set(key, {
        colonyId: key,
        colonyName: item.colonyName || key,
        items: [item],
      });
    }
  }

  return Array.from(groups.values());
}
