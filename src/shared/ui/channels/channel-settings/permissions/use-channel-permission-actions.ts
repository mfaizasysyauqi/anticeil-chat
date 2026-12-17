import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';
import { channelsApi } from '@/shared/api/channels/channels-api';
import type { ColonyChannel, ChannelPermissionOverwrite } from '@/core/types';

interface UseChannelPermissionActionsOptions {
  channel: ColonyChannel;
  onUpdateChannel?: (channelId: string, updates: Partial<ColonyChannel>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
  overwrites: ChannelPermissionOverwrite[];
  setOverwrites: React.Dispatch<React.SetStateAction<ChannelPermissionOverwrite[]>>;
  isPrivate: boolean;
  setIsPrivate: (value: boolean) => void;
  savedOverwrites: ChannelPermissionOverwrite[];
  setSavedOverwrites: React.Dispatch<React.SetStateAction<ChannelPermissionOverwrite[]>>;
  savedIsPrivate: boolean;
  setSavedIsPrivate: (value: boolean) => void;
  isAnnouncement: boolean | undefined;
  activeOverwrite: ChannelPermissionOverwrite;
  selectedTargetId: string;
  setSelectedTargetId: (id: string) => void;
  setIsAddTargetOpen: (open: boolean) => void;
  setIsSaving: (saving: boolean) => void;
}

export function useChannelPermissionActions({
  channel,
  onUpdateChannel,
  t,
  overwrites,
  setOverwrites,
  isPrivate,
  setIsPrivate,
  savedOverwrites,
  setSavedOverwrites,
  savedIsPrivate,
  setSavedIsPrivate,
  isAnnouncement,
  activeOverwrite,
  selectedTargetId,
  setSelectedTargetId,
  setIsAddTargetOpen,
  setIsSaving,
}: UseChannelPermissionActionsOptions) {
  const updatePermissionMutation = useMutation({
    mutationFn: (params: Parameters<typeof channelsApi.updateChannelPermission>) =>
      channelsApi.updateChannelPermission(...params),
  });
  const updateChannelPermission = (
    ...args: Parameters<typeof channelsApi.updateChannelPermission>
  ) => updatePermissionMutation.mutateAsync(args);

  const deletePermissionMutation = useMutation({
    mutationFn: (params: Parameters<typeof channelsApi.deleteChannelPermission>) =>
      channelsApi.deleteChannelPermission(...params),
  });
  const deleteChannelPermission = (
    ...args: Parameters<typeof channelsApi.deleteChannelPermission>
  ) => deletePermissionMutation.mutateAsync(args);
  const handleSetPermission = (permKey: string, nextState: 'allow' | 'deny' | 'inherit') => {
    const nextAllow = activeOverwrite.allow.filter((k) => k !== permKey);
    const nextDeny = activeOverwrite.deny.filter((k) => k !== permKey);

    if (nextState === 'allow') nextAllow.push(permKey);
    if (nextState === 'deny') nextDeny.push(permKey);

    const updatedOverwrite: ChannelPermissionOverwrite = {
      ...activeOverwrite,
      allow: nextAllow,
      deny: nextDeny,
    };

    const nextOverwrites = [
      ...overwrites.filter((o) => o.id !== selectedTargetId),
      updatedOverwrite,
    ];

    setOverwrites(nextOverwrites);

    if (selectedTargetId === '@everyone' && permKey === 'VIEW_CHANNEL') {
      if (nextState === 'deny') {
        setIsPrivate(true);
      } else if (nextState === 'allow') {
        setIsPrivate(false);
      }
    }
  };

  const handleTogglePrivate = (checked: boolean) => {
    setIsPrivate(checked);

    const everyoneOw = overwrites.find((o) => o.id === '@everyone') || {
      id: '@everyone',
      type: 'role' as const,
      name: '@everyone',
      allow: [],
      deny: isAnnouncement ? ['SEND_MESSAGES'] : [],
    };

    let updatedEveryone: ChannelPermissionOverwrite;
    if (checked) {
      updatedEveryone = {
        ...everyoneOw,
        allow: everyoneOw.allow.filter((k) => k !== 'VIEW_CHANNEL'),
        deny: Array.from(new Set([...everyoneOw.deny, 'VIEW_CHANNEL', ...(isAnnouncement ? ['SEND_MESSAGES'] : [])])),
      };
    } else {
      updatedEveryone = {
        ...everyoneOw,
        allow: Array.from(new Set([...everyoneOw.allow, 'VIEW_CHANNEL'])),
        deny: Array.from(
          new Set([
            ...everyoneOw.deny.filter((k) => k !== 'VIEW_CHANNEL'),
            ...(isAnnouncement && !everyoneOw.allow.includes('SEND_MESSAGES') ? ['SEND_MESSAGES'] : []),
          ]),
        ),
      };
    }

    setOverwrites([
      ...overwrites.filter((o) => o.id !== '@everyone'),
      updatedEveryone,
    ]);
  };

  const handleSavePermissions = async () => {
    setIsSaving(true);
    try {
      for (const ow of overwrites) {
        await updateChannelPermission(channel.id, ow);
      }

      await onUpdateChannel?.(channel.id, {
        permissionOverwrites: overwrites,
        isPrivate,
      });

      setSavedOverwrites(overwrites);
      setSavedIsPrivate(isPrivate);
      toast.success(t('Pengaturan izin channel berhasil disimpan!'));
    } catch (err) {
      console.error(err);
      toast.error(t('Gagal menyimpan izin channel.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetPermissions = () => {
    setOverwrites(savedOverwrites);
    setIsPrivate(savedIsPrivate);
    toast.info(t('Perubahan izin dibatalkan.'));
  };

  const handleAddOverwrite = (targetId: string, type: 'role' | 'member', name: string) => {
    if (overwrites.some((o) => o.id === targetId)) {
      setSelectedTargetId(targetId);
      setIsAddTargetOpen(false);
      return;
    }

    const newOverwrite: ChannelPermissionOverwrite = {
      id: targetId,
      type,
      name,
      allow: ['VIEW_CHANNEL'],
      deny: [],
    };

    const nextOverwrites = [...overwrites, newOverwrite];
    setOverwrites(nextOverwrites);
    setSelectedTargetId(targetId);
    setIsAddTargetOpen(false);
  };

  const handleDeleteOverwrite = async (targetId: string) => {
    if (targetId === '@everyone') {
      const resetOverwrite: ChannelPermissionOverwrite = {
        id: '@everyone',
        type: 'role',
        name: '@everyone',
        allow: isPrivate ? [] : ['VIEW_CHANNEL'],
        deny: Array.from(
          new Set([
            ...(isPrivate ? ['VIEW_CHANNEL'] : []),
            ...(isAnnouncement ? ['SEND_MESSAGES'] : []),
          ]),
        ),
      };
      const nextOverwrites = [
        ...overwrites.filter((o) => o.id !== '@everyone'),
        resetOverwrite,
      ];
      setOverwrites(nextOverwrites);
      return;
    }

    const nextOverwrites = overwrites.filter((o) => o.id !== targetId);
    setOverwrites(nextOverwrites);
    setSelectedTargetId('@everyone');

    try {
      await deleteChannelPermission(channel.id, targetId);
    } catch {}
  };

  return {
    handleSetPermission,
    handleTogglePrivate,
    handleSavePermissions,
    handleResetPermissions,
    handleAddOverwrite,
    handleDeleteOverwrite,
  };
}
