import { useState, useEffect, useMemo } from 'react';
import { channelsApi } from '@/features/channels/data/datasources/channels-api';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type {
  ColonyChannel,
  ChannelPermissionOverwrite,
  CommunityCustomRole,
} from '@/features/chat/domain/entities/chat-types';
import {
  GENERAL_PERMISSIONS,
  MEMBERSHIP_PERMISSIONS,
  TEXT_PERMISSIONS,
  VOICE_PERMISSIONS,
  APPS_PERMISSIONS,
  type PermissionCategory,
} from '@/features/channels/presentation/components/channel-settings/permissions/permission-definitions';
import { useChannelPermissionActions } from '@/features/channels/presentation/components/channel-settings/permissions/use-channel-permission-actions';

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

  const actions = useChannelPermissionActions({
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
  });

  return {
    ...actions,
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
  };
}
