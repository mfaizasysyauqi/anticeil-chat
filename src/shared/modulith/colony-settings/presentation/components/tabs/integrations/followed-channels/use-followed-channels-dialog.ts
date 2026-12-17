import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { webhooksApi } from '@/shared/webhooks';
import type {
  AnnouncementChannelOption,
  FollowedChannelItem,
  UpdateFollowedChannelInput,
} from '@/shared/webhooks';
import type { ColonyChannel } from '@/core/types';
import type { TranslateFn } from '../integrations-shared.ts';

interface UseFollowedChannelsDialogParams {
  isOpen: boolean;
  colonyId?: string;
  channels?: ColonyChannel[];
  defaultTargetChannelId?: string;
  onChanged?: (items: FollowedChannelItem[]) => void;
  t: TranslateFn;
}

export function useFollowedChannelsDialog({
  isOpen,
  colonyId,
  channels = [],
  defaultTargetChannelId,
  onChanged,
  t,
}: UseFollowedChannelsDialogParams) {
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


  return {
    followed,
    sources,
    selectedSourceId,
    setSelectedSourceId,
    selectedTargetId,
    setSelectedTargetId,
    isLoading,
    isFollowing,
    busyRows,
    pendingUnfollow,
    setPendingUnfollow,
    query,
    setQuery,
    sourceGroups,
    filteredFollowed,
    handleFollow,
    handleUpdateFollow,
    handleTestFollow,
    handleUnfollow,
    loadData,
  };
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
