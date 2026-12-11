import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  type ColonyChannel,
  type ColonyChannelType,
  resolveChannelType,
} from '@/features/chat/domain/entities/chat-types';
import type { ColonyCategory } from '@/features/channels/data/datasources/categories-api';

interface UseChannelSettingsFormOptions {
  channel: ColonyChannel | null;
  isOpen: boolean;
  categories: ColonyCategory[];
  onUpdateChannel: (channelId: string, updates: Partial<ColonyChannel>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelSettingsForm({
  channel,
  isOpen,
  categories,
  onUpdateChannel,
  t,
}: UseChannelSettingsFormOptions) {
  const isGroupDm = Boolean(channel?.isGroupDm || channel?.id?.startsWith('gdm-'));

  // Form State
  const [name, setName] = useState('');
  const [groupAvatar, setGroupAvatar] = useState('');
  const [channelType, setChannelType] = useState<ColonyChannelType>('text');
  const [categoryId, setCategoryId] = useState('');
  const [topic, setTopic] = useState('');
  const [slowmode, setSlowmode] = useState(0);
  const [contentVisibility, setContentVisibility] = useState<'default' | 'spoiler' | 'nsfw'>('default');
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [defaultAutoArchiveDuration, setDefaultAutoArchiveDuration] = useState(4320); // 3 Days
  const [userLimit, setUserLimit] = useState(0);
  const [bitrate, setBitrate] = useState(64000);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [_hasCopiedInvite, _setHasCopiedInvite] = useState(false);

  // Baseline state representing saved values to accurately detect changes
  const [baseline, setBaseline] = useState(() => ({
    name: channel ? (channel.name || '') : '',
    groupAvatar: channel ? (channel.avatar || (channel as any).iconUrl || '') : '',
    channelType: channel ? resolveChannelType(channel) : ('text' as ColonyChannelType),
    categoryId: channel ? (channel.categoryId || '') : '',
    topic: channel ? (channel.description || '') : '',
    slowmode: channel ? (channel.slowmode || 0) : 0,
    contentVisibility: channel ? (channel.contentVisibility || 'default') : ('default' as 'default' | 'spoiler' | 'nsfw'),
    isAnnouncement: channel ? Boolean(channel.isAnnouncement) : false,
    defaultAutoArchiveDuration: channel?.defaultAutoArchiveDuration ?? 4320,
    userLimit: channel?.userLimit ?? 0,
    bitrate: channel?.bitrate ?? 64000,
  }));

  // Sync state when channel changes or dialog opens
  useEffect(() => {
    if (channel && isOpen) {
      const initialType = resolveChannelType(channel);
      const initial = {
        name: channel.name || '',
        groupAvatar: channel.avatar || (channel as any).iconUrl || '',
        channelType: initialType,
        categoryId: channel.categoryId || '',
        topic: channel.description || '',
        slowmode: channel.slowmode || 0,
        contentVisibility: channel.contentVisibility || 'default',
        isAnnouncement: Boolean(channel.isAnnouncement),
        defaultAutoArchiveDuration: channel.defaultAutoArchiveDuration ?? 4320,
        userLimit: channel.userLimit ?? 0,
        bitrate: channel.bitrate ?? 64000,
      };
      setName(initial.name);
      setGroupAvatar(initial.groupAvatar);
      setChannelType(initial.channelType);
      setCategoryId(initial.categoryId);
      setTopic(initial.topic);
      setSlowmode(initial.slowmode);
      setContentVisibility(initial.contentVisibility);
      setIsAnnouncement(initial.isAnnouncement);
      setDefaultAutoArchiveDuration(initial.defaultAutoArchiveDuration);
      setUserLimit(initial.userLimit);
      setBitrate(initial.bitrate);
      setBaseline(initial);
    }
  }, [channel?.id, isOpen]);

  const hasChanges =
    name !== baseline.name ||
    groupAvatar !== baseline.groupAvatar ||
    channelType !== baseline.channelType ||
    categoryId !== baseline.categoryId ||
    topic !== baseline.topic ||
    slowmode !== baseline.slowmode ||
    contentVisibility !== baseline.contentVisibility ||
    isAnnouncement !== baseline.isAnnouncement ||
    defaultAutoArchiveDuration !== baseline.defaultAutoArchiveDuration ||
    userLimit !== baseline.userLimit ||
    bitrate !== baseline.bitrate;

  const handleReset = () => {
    setName(baseline.name);
    setGroupAvatar(baseline.groupAvatar);
    setChannelType(baseline.channelType);
    setCategoryId(baseline.categoryId);
    setTopic(baseline.topic);
    setSlowmode(baseline.slowmode);
    setContentVisibility(baseline.contentVisibility);
    setIsAnnouncement(baseline.isAnnouncement);
    setDefaultAutoArchiveDuration(baseline.defaultAutoArchiveDuration);
    setUserLimit(baseline.userLimit);
    setBitrate(baseline.bitrate);
  };

  const handleSave = async () => {
    if (!channel) return;
    if (!name.trim()) {
      toast.error(t('Nama channel tidak boleh kosong.'));
      return;
    }
    setIsSubmitting(true);
    try {
      const selectedCat = categories.find((c) => c.id === categoryId);
      const finalName =
        isGroupDm || channelType === 'voice'
          ? name.trim()
          : name.trim().toLowerCase().replace(/\s+/g, '-');
      const cleanTopic = topic.trim();
      const newSaved = {
        name: finalName,
        groupAvatar,
        channelType,
        categoryId,
        topic: cleanTopic,
        slowmode,
        contentVisibility,
        isAnnouncement,
        defaultAutoArchiveDuration,
        userLimit,
        bitrate,
      };

      await onUpdateChannel(channel.id, {
        name: newSaved.name,
        description: newSaved.topic,
        ...(isGroupDm
          ? {
              avatar: groupAvatar || '',
              iconUrl: groupAvatar || '',
            }
          : {}),
        type: newSaved.channelType,
        slowmode: newSaved.slowmode,
        contentVisibility: newSaved.contentVisibility,
        categoryId: newSaved.categoryId || undefined,
        categoryName: selectedCat ? selectedCat.name : undefined,
        isAnnouncement: newSaved.isAnnouncement,
        defaultAutoArchiveDuration: newSaved.defaultAutoArchiveDuration,
        userLimit: newSaved.userLimit,
        bitrate: newSaved.bitrate,
      });

      setName(finalName);
      setTopic(cleanTopic);
      setBaseline(newSaved);
    } catch {
      toast.error(t('Gagal menyimpan pengaturan channel.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    name,
    setName,
    groupAvatar,
    setGroupAvatar,
    channelType,
    setChannelType,
    categoryId,
    setCategoryId,
    topic,
    setTopic,
    slowmode,
    setSlowmode,
    contentVisibility,
    setContentVisibility,
    isAnnouncement,
    setIsAnnouncement,
    defaultAutoArchiveDuration,
    setDefaultAutoArchiveDuration,
    userLimit,
    setUserLimit,
    bitrate,
    setBitrate,
    isSubmitting,
    hasChanges,
    handleReset,
    handleSave,
  };
}
