import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { channelsApi } from '../../../api/channels-api';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type {
  ColonyChannel,
  ChannelPermissionOverwrite,
  CommunityCustomRole,
} from '@/chat/chat-types';
import {
  GENERAL_PERMISSIONS,
  MEMBERSHIP_PERMISSIONS,
  TEXT_PERMISSIONS,
  VOICE_PERMISSIONS,
  APPS_PERMISSIONS,
  type PermissionCategory,
} from './permission-definitions';

interface UseChannelPermissionsParams {
  channel: ColonyChannel;
  roles: CommunityCustomRole[];
  onUpdateChannel?: (channelId: string, updates: Partial<ColonyChannel>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelPermissions({
  channel,
  roles,
  onUpdateChannel,
  t,
}: UseChannelPermissionsParams) {
  const isVoice = channel.type === 'voice' || channel.type === 'stage';
  const isAnnouncement = channel.type === 'announcement' || channel.isAnnouncement;

  const withAnnouncementDefaults = (initialList: ChannelPermissionOverwrite[] = []): ChannelPermissionOverwrite[] => {
    if (!isAnnouncement) return initialList;
    const everyoneIndex = initialList.findIndex((o) => o.id === '@everyone');
    if (everyoneIndex === -1) {
      return [
        ...initialList,
        {
          id: '@everyone',
          type: 'role',
          name: '@everyone',
          allow: Boolean(channel.isPrivate) ? [] : ['VIEW_CHANNEL'],
          deny: Array.from(new Set([...(Boolean(channel.isPrivate) ? ['VIEW_CHANNEL'] : []), 'SEND_MESSAGES'])),
        },
      ];
    }
    const everyone = initialList[everyoneIndex];
    if (!everyone.allow.includes('SEND_MESSAGES') && !everyone.deny.includes('SEND_MESSAGES')) {
      const updated = [...initialList];
      updated[everyoneIndex] = {
        ...everyone,
        deny: Array.from(new Set([...everyone.deny, 'SEND_MESSAGES'])),
      };
      return updated;
    }
    return initialList;
  };

  const [overwrites, setOverwrites] = useState<ChannelPermissionOverwrite[]>(() =>
    withAnnouncementDefaults(channel.permissionOverwrites || [])
  );
  const [savedOverwrites, setSavedOverwrites] = useState<ChannelPermissionOverwrite[]>(() =>
    withAnnouncementDefaults(channel.permissionOverwrites || [])
  );

  const [isPrivate, setIsPrivate] = useState<boolean>(Boolean(channel.isPrivate));
  const [savedIsPrivate, setSavedIsPrivate] = useState<boolean>(Boolean(channel.isPrivate));

  const [selectedTargetId, setSelectedTargetId] = useState<string>('@everyone');
  const [colonyRoles, setColonyRoles] = useState<CommunityCustomRole[]>(roles);
  const [isAddTargetOpen, setIsAddTargetOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      try {
        const perms = await channelsApi.getChannelPermissions(channel.id);
        if (isMounted) {
          const list = Array.isArray(perms) && perms.length > 0
            ? perms
            : (channel.permissionOverwrites || []);
          const normalized = withAnnouncementDefaults(list);
          setOverwrites(normalized);
          setSavedOverwrites(normalized);
        }

        if (channel.colonyId && colonyRoles.length === 0) {
          const fetchedRoles = await colonyApi.getRoles(channel.colonyId);
          if (isMounted && Array.isArray(fetchedRoles)) {
            setColonyRoles(fetchedRoles);
          }
        }
      } catch (err) {
        console.error('Failed to load channel permissions:', err);
      }
    };
    loadData();
    return () => {
      isMounted = false;
    };
  }, [channel.id, channel.colonyId, channel.permissionOverwrites, isAnnouncement]);

  useEffect(() => {
    setIsPrivate(Boolean(channel.isPrivate));
    setSavedIsPrivate(Boolean(channel.isPrivate));
  }, [channel.isPrivate]);

  const hasChanges = useMemo(() => {
    if (isPrivate !== savedIsPrivate) return true;
    return JSON.stringify(overwrites) !== JSON.stringify(savedOverwrites);
  }, [isPrivate, savedIsPrivate, overwrites, savedOverwrites]);

  const activeOverwrite: ChannelPermissionOverwrite = useMemo(() => {
    const existing = overwrites.find((o) => o.id === selectedTargetId);
    if (existing) return existing;
    const defaultDeny = Array.from(
      new Set([
        ...(isPrivate ? ['VIEW_CHANNEL'] : []),
        ...(selectedTargetId === '@everyone' && isAnnouncement ? ['SEND_MESSAGES'] : []),
      ])
    );
    return {
      id: selectedTargetId,
      type: 'role',
      name: selectedTargetId === '@everyone' ? '@everyone' : selectedTargetId,
      allow: selectedTargetId === '@everyone' && !isPrivate ? ['VIEW_CHANNEL'] : [],
      deny: selectedTargetId === '@everyone' ? defaultDeny : [],
    };
  }, [overwrites, selectedTargetId, isPrivate, isAnnouncement]);

  const getPermissionState = (permKey: string): 'allow' | 'deny' | 'inherit' => {
    if (activeOverwrite.allow.includes(permKey)) return 'allow';
    if (activeOverwrite.deny.includes(permKey)) return 'deny';
    return 'inherit';
  };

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
        await channelsApi.updateChannelPermission(channel.id, ow);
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
      await channelsApi.deleteChannelPermission(channel.id, targetId);
    } catch {}
  };

  const categories: PermissionCategory[] = useMemo(() => {
    const textOrVoiceCategory: PermissionCategory = isVoice
      ? {
          title: t('Voice Channel Permissions'),
          permissions: VOICE_PERMISSIONS.filter((p) => {
            if (p.key === 'REQUEST_TO_SPEAK' && channel.type !== 'stage') return false;
            return true;
          }),
        }
      : {
          title: t('Text Channel Permissions'),
          permissions: TEXT_PERMISSIONS.map((perm) => {
            if (perm.key === 'SEND_MESSAGES' && isAnnouncement) {
              return {
                ...perm,
                name: 'Send Messages',
                description:
                  'Allows members to publish their own messages to all colonies following this Announcement Channel.',
              };
            }
            return perm;
          }),
        };

    return [
      {
        title: t('General Channel Permissions'),
        permissions: GENERAL_PERMISSIONS,
      },
      {
        title: t('Membership Permissions'),
        permissions: MEMBERSHIP_PERMISSIONS,
      },
      textOrVoiceCategory,
      {
        title: t('Apps Permissions'),
        permissions: APPS_PERMISSIONS,
      },
    ];
  }, [isVoice, isAnnouncement, channel.type, t]);

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const q = searchQuery.toLowerCase();
    return categories
      .map((cat) => ({
        ...cat,
        permissions: cat.permissions.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.key.toLowerCase().includes(q),
        ),
      }))
      .filter((cat) => cat.permissions.length > 0);
  }, [categories, searchQuery]);

  return {
    isPrivate,
    overwrites,
    colonyRoles,
    selectedTargetId,
    setSelectedTargetId,
    isAddTargetOpen,
    setIsAddTargetOpen,
    isHelpOpen,
    setIsHelpOpen,
    isAdvancedOpen,
    setIsAdvancedOpen,
    searchQuery,
    setSearchQuery,
    isSaving,
    hasChanges,
    activeOverwrite,
    filteredCategories,
    getPermissionState,
    handleSetPermission,
    handleTogglePrivate,
    handleSavePermissions,
    handleResetPermissions,
    handleAddOverwrite,
    handleDeleteOverwrite,
  };
}
