import { useState, useEffect, useMemo, useRef } from 'react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { useTranslation } from '@/core/i18n';
import { formatUsername } from '@/shared/utils';
import { resolveProfileThemeSurface } from '../data/profile-constants';
import { profileApi, type UserProfileData } from '../api/profile-api';
import { friendsApi } from '@/features/friends/api/friends-api';
import { useUserBadges } from '@/features/badges';
import type { Colony, ColonyMember } from '@/chat/chat-types';
import type { UserPresenceStatus, UserProfileDialogMode } from '../data/profile-constants';

interface UseUserProfileDialogParams {
  mode?: UserProfileDialogMode;
  userId?: string;
  member?: ColonyMember | any;
  currentUser: any;
  currentUserName?: string;
  colonies?: Colony[];
  friends?: any;
}

export function useUserProfileDialog({
  mode,
  userId,
  member,
  currentUser,
  currentUserName,
  colonies,
  friends,
}: UseUserProfileDialogParams) {
  const { t } = useTranslation();

  const targetUserId = userId || currentUser?.id || '';
  const isSelfUser = Boolean(
    mode === 'self' ||
      (!userId && Boolean(currentUser?.id)) ||
      (currentUser?.id && targetUserId && String(targetUserId) === String(currentUser.id)),
  );
  const isSelfMode = mode === 'peer' && !isSelfUser ? false : isSelfUser;

  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [mutualHubs, setMutualHubs] = useState<Colony[]>([]);

  const actualColonies = useMemo(() => {
    return (colonies || []).filter(
      (c) =>
        c &&
        c.id !== 'anticeil' &&
        c.id !== '@me' &&
        c.name?.toLowerCase().trim() !== 'pesan langsung' &&
        c.name?.toLowerCase().trim() !== 'direct messages',
    );
  }, [colonies]);

  const [presence, setPresence] = useState<UserPresenceStatus>(() => {
    try {
      return (localStorage.getItem('anticeil_user_presence') as UserPresenceStatus) || 'online';
    } catch {
      return 'online';
    }
  });
  const [isEditingThought, setIsEditingThought] = useState(false);
  const [statusThoughtInput, setStatusThoughtInput] = useState('');
  const [isSavingThought, setIsSavingThought] = useState(false);

  const [userNote, setUserNote] = useState(() => {
    if (isSelfMode || !targetUserId) return '';
    try {
      return localStorage.getItem(`anticeil_user_note_${targetUserId}`) || '';
    } catch {
      return '';
    }
  });
  const [localRemoved, setLocalRemoved] = useState(false);
  const [localBlocked, setLocalBlocked] = useState<boolean | null>(null);
  const [localPendingSent, setLocalPendingSent] = useState(false);
  const noteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isCopiedUsername, setIsCopiedUsername] = useState(false);
  const [isCopiedId, setIsCopiedId] = useState(false);

  useEffect(() => {
    if (!targetUserId) return;
    let active = true;

    if (!isSelfMode) {
      api
        .get<{ note?: string }>(`/v1/users/${encodeURIComponent(targetUserId)}/note`)
        .then((res) => {
          if (!active || typeof res?.note !== 'string') return;
          setUserNote(res.note);
          try {
            localStorage.setItem(`anticeil_user_note_${targetUserId}`, res.note);
          } catch {}
        })
        .catch(() => {});
    }

    Promise.all([
      profileApi.getProfile(isSelfMode ? currentUser?.id : targetUserId).catch(() => null),
      !isSelfMode && currentUser?.id
        ? api
            .get<Colony[]>(
              `/v1/community/users/${encodeURIComponent(targetUserId)}/mutual-colonies?userId=${encodeURIComponent(currentUser.id)}`,
            )
            .catch(() => [])
        : Promise.resolve([]),
    ]).then(([data, mutualData]) => {
      if (!active) return;
      if (data) {
        setProfileData(data);
        setStatusThoughtInput(data.statusThought || '');
        if (
          isSelfMode &&
          data.customStatus &&
          ['online', 'idle', 'dnd', 'offline'].includes(data.customStatus)
        ) {
          setPresence(data.customStatus as UserPresenceStatus);
          try {
            localStorage.setItem('anticeil_user_presence', data.customStatus);
          } catch {}
        }
      }
      const list = Array.isArray(mutualData) ? mutualData : [];
      const filteredMutual =
        actualColonies.length > 0
          ? list.filter((h) => actualColonies.some((c) => c.id === h.id))
          : list;
      setMutualHubs(filteredMutual);
    });

    const handleProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<UserProfileData>).detail;
      if (detail && active && isSelfMode) {
        setProfileData(detail);
      }
    };
    window.addEventListener('anticeil_profile_updated', handleProfileUpdated);

    return () => {
      active = false;
      window.removeEventListener('anticeil_profile_updated', handleProfileUpdated);
      if (noteSaveTimerRef.current) clearTimeout(noteSaveTimerRef.current);
    };
  }, [targetUserId, isSelfMode, currentUser?.id, actualColonies]);

  const handleSelectPresence = (newPresence: UserPresenceStatus) => {
    setPresence(newPresence);
    try {
      localStorage.setItem('anticeil_user_presence', newPresence);
      window.dispatchEvent(new CustomEvent('anticeil_presence_change', { detail: newPresence }));
      window.dispatchEvent(
        new CustomEvent('anticeil_presence_socket_emit', {
          detail: { userId: currentUser?.id, status: newPresence },
        }),
      );
    } catch {}

    profileApi.updateProfile({ customStatus: newPresence }).catch(() => {});
    api.put('/v1/users/me/presence', { status: newPresence }).catch(() => {});

    if (newPresence === 'online') {
      import('@/features/user-settings/api/user-settings-api')
        .then(({ userSettingsApi }) => {
          const ap = userSettingsApi.getCachedSettings()?.activityPrivacy;
          if (ap?.shareMyActivity === false || ap?.shareWhenOnline === false) {
            return;
          }
          return import('@/features/notifications/api/notifications-api').then(({ notificationsApi }) =>
            notificationsApi.emitActivityNotification({ activityType: 'friend_online' }),
          );
        })
        .catch(() => {});
    }

    toast.success(
      t('Status diubah menjadi: {{status}}', {
        status:
          newPresence === 'online'
            ? t('Online')
            : newPresence === 'idle'
              ? t('AFK')
              : newPresence === 'dnd'
                ? t('Jangan Ganggu')
                : t('Offline'),
      }),
    );
  };

  const handleSaveThought = async () => {
    setIsSavingThought(true);
    try {
      const updated = await profileApi.updateProfile({
        statusThought: statusThoughtInput.trim(),
      });
      setProfileData(updated);
      setIsEditingThought(false);
      toast.success(t('Status kustom diperbarui'));
    } catch {
      toast.error(t('Gagal menyimpan status kustom'));
    } finally {
      setIsSavingThought(false);
    }
  };

  const handleSaveNote = (val: string) => {
    setUserNote(val);
    try {
      localStorage.setItem(`anticeil_user_note_${targetUserId}`, val);
    } catch {}
    if (noteSaveTimerRef.current) clearTimeout(noteSaveTimerRef.current);
    noteSaveTimerRef.current = setTimeout(() => {
      api.put(`/v1/users/${encodeURIComponent(targetUserId)}/note`, { note: val }).catch(() => {});
    }, 350);
  };

  const resolvedDisplayName = isSelfMode
    ? currentUserName ||
      profileData?.displayName ||
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      'Pengguna Anticeil'
    : profileData?.displayName || member?.name || member?.username || 'Pengguna Anticeil';

  const username = isSelfMode
    ? currentUser?.username ||
      profileData?.username ||
      (currentUser?.email
        ? currentUser.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
        : 'pengguna')
    : profileData?.username ||
      member?.username ||
      (member?.email
        ? member.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
        : 'user');

  const bannerColor = profileData?.bannerColor || 'var(--profile-default-banner)';
  const bannerUrl = profileData?.bannerUrl || null;
  const avatarUrl = isSelfMode
    ? profileData?.avatarUrl || currentUser?.imageUrl || currentUser?.avatar || null
    : profileData?.avatarUrl || member?.avatar || member?.imageUrl || null;
  const avatarDecoration =
    profileData?.avatarDecoration ||
    profileData?.widgets?.avatarDecoration ||
    member?.avatarDecoration ||
    'none';
  const profileFrame =
    profileData?.profileFrame ||
    profileData?.widgets?.profileFrame ||
    member?.profileFrame ||
    'none';
  const profileEffect =
    profileData?.profileEffect ||
    profileData?.widgets?.profileEffect ||
    member?.profileEffect ||
    'none';
  const profileTheme =
    profileData?.widgets?.profileTheme || profileData?.theme || member?.profileTheme || 'teal';
  const nameplate =
    profileData?.nameplate || profileData?.widgets?.nameplate || member?.nameplate || 'none';
  const displayNameStyle =
    profileData?.displayNameStyle ||
    profileData?.widgets?.displayNameStyle ||
    member?.displayNameStyle ||
    'default';
  const customUrls = profileData?.widgets?.customCosmeticUrls || member?.customCosmeticUrls;

  const bio = profileData?.bio || member?.bio || '';
  const pronouns = profileData?.pronouns || member?.pronouns || '';
  const currentThought =
    profileData?.statusThought || (!isSelfMode ? member?.customStatus || member?.activity : '') || '';
  const peerEmail = !isSelfMode ? member?.email || null : null;

  const resolvedStatus: UserPresenceStatus = isSelfMode
    ? presence
    : ((['online', 'idle', 'dnd', 'offline'].includes(String(member?.status || ''))
        ? member.status
        : ['online', 'idle', 'dnd', 'offline'].includes(String(profileData?.customStatus || ''))
          ? profileData?.customStatus
          : 'online') as UserPresenceStatus);

  const memberSinceRaw = isSelfMode
    ? currentUser?.created || currentUser?.createdAt || profileData?.createdAt
    : profileData?.createdAt || member?.joinedAt || member?.accountCreatedAt;
  const memberSinceFormatted = memberSinceRaw
    ? dayjs(memberSinceRaw).locale('id').format('D MMMM YYYY')
    : isSelfMode
      ? t('Anggota Aktif')
      : '-';

  const { summary: badgesSummary } = useUserBadges(targetUserId || undefined, isSelfMode);

  const friendsList = Array.isArray(friends) ? friends : friends?.allFriends || [];
  const blockedList = !Array.isArray(friends) ? friends?.blockedUsers || [] : [];
  const isBlocked =
    localBlocked !== null ? localBlocked : blockedList.some((b: any) => b.id === targetUserId);
  const isFriend =
    !isBlocked && !localRemoved && friendsList.some((f: any) => f.id === targetUserId);

  const handleToggleFriend = async () => {
    if (!targetUserId || isSelfMode) return;
    if (isFriend) {
      setLocalRemoved(true);
      try {
        if (!Array.isArray(friends) && friends?.onDeleteFriend) {
          await friends.onDeleteFriend(targetUserId);
        } else {
          await friendsApi.deleteFriend(targetUserId, currentUser?.id);
          toast.success(t('Teman dihapus'));
        }
      } catch {
        setLocalRemoved(false);
        toast.error(t('Gagal menghapus teman'));
      }
    } else {
      setLocalPendingSent(true);
      try {
        if (!Array.isArray(friends) && friends?.onAddFriend) {
          await friends.onAddFriend(username || resolvedDisplayName, targetUserId);
        } else {
          await friendsApi.sendFriendRequest(username || resolvedDisplayName, targetUserId);
          toast.success(t('Permintaan pertemanan terkirim!'));
        }
      } catch {
        setLocalPendingSent(false);
        toast.error(t('Gagal mengirim permintaan pertemanan'));
      }
    }
  };

  const handleToggleBlock = async () => {
    if (!targetUserId || isSelfMode) return;
    if (isBlocked) {
      setLocalBlocked(false);
      try {
        if (!Array.isArray(friends) && friends?.onUnblockUser) {
          await friends.onUnblockUser(targetUserId);
        } else {
          await friendsApi.unblockUser(targetUserId, currentUser?.id);
          toast.success(t('Pengguna telah dibuka blokirnya'));
        }
      } catch {
        setLocalBlocked(true);
        toast.error(t('Gagal membuka blokir pengguna'));
      }
    } else {
      setLocalBlocked(true);
      setLocalRemoved(true);
      try {
        if (!Array.isArray(friends) && friends?.onBlockUser) {
          await friends.onBlockUser({
            id: targetUserId,
            name: resolvedDisplayName,
            username,
            avatar: avatarUrl,
          });
        } else {
          await friendsApi.blockUser(targetUserId, currentUser?.id);
          toast.success(t('Pengguna berhasil diblokir'));
        }
      } catch {
        setLocalBlocked(false);
        toast.error(t('Gagal memblokir pengguna'));
      }
    }
  };

  const handleCopyUsername = () => {
    const clean = username.replace(/^@+/, '');
    navigator.clipboard?.writeText(formatUsername(username));
    setIsCopiedUsername(true);
    toast.success(t('Username @{{username}} berhasil disalin!', { username: clean }));
    setTimeout(() => setIsCopiedUsername(false), 2000);
  };

  const handleCopyId = () => {
    if (!targetUserId) return;
    navigator.clipboard?.writeText(targetUserId);
    setIsCopiedId(true);
    toast.success(t('ID Pengguna berhasil disalin!'));
    setTimeout(() => setIsCopiedId(false), 2000);
  };

  const surface = resolveProfileThemeSurface(profileTheme, bannerUrl, bannerColor);
  const peerMemberPayload = useMemo(
    () =>
      member || {
        id: targetUserId,
        name: resolvedDisplayName,
        username,
        avatar: avatarUrl,
        bio,
        displayNameStyle,
      },
    [member, targetUserId, resolvedDisplayName, username, avatarUrl, bio, displayNameStyle],
  );

  return {
    isSelfMode,
    targetUserId,
    profileData,
    mutualHubs,
    actualColonies,
    presence,
    isEditingThought,
    setIsEditingThought,
    statusThoughtInput,
    setStatusThoughtInput,
    isSavingThought,
    userNote,
    handleSaveNote,
    isCopiedUsername,
    isCopiedId,
    handleSelectPresence,
    handleSaveThought,
    handleToggleFriend,
    handleToggleBlock,
    handleCopyUsername,
    handleCopyId,
    resolvedDisplayName,
    username,
    bannerColor,
    bannerUrl,
    avatarUrl,
    avatarDecoration,
    profileFrame,
    profileEffect,
    profileTheme,
    nameplate,
    displayNameStyle,
    customUrls,
    bio,
    pronouns,
    currentThought,
    peerEmail,
    resolvedStatus,
    memberSinceFormatted,
    badgesSummary,
    isBlocked,
    isFriend,
    localPendingSent,
    surface,
    peerMemberPayload,
  };
}

export type UserProfileDialogModel = ReturnType<typeof useUserProfileDialog>;
