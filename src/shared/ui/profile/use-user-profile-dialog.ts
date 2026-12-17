import { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import { useTranslation } from '@/core/i18n/index';
import { formatUsername } from '@/shared/utils/index';
import { resolveProfileThemeSurface } from '@/shared/contracts/profile/profile-constants';
import { profileApi, type UserProfileData } from '@/shared/api/profile/profile-api';
import { useUserBadges } from '@/shared/hooks/use-user-badges';
import type { Colony, ColonyMember } from '@/core/types';
import type { UserPresenceStatus, UserProfileDialogMode } from '@/shared/contracts/profile/profile-constants';
import { deriveUserProfileDialogView } from '@/shared/ui/profile/user-profile-dialog-derived';
import { useUserProfileFriendship } from '@/shared/ui/profile/use-user-profile-friendship';
import { useUserProfilePresence } from '@/shared/ui/profile/use-user-profile-presence';

const PEER_PROFILE_REFRESH_MS = 15_000;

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

  const { presence, setPresence, handleSelectPresence } = useUserProfilePresence({ currentUser });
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
  const noteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isCopiedUsername, setIsCopiedUsername] = useState(false);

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

    const peerRefresh = !isSelfMode
      ? window.setInterval(() => {
          profileApi
            .getProfile(targetUserId)
            .then((data) => {
              if (!active || !data) return;
              setProfileData((prev) =>
                prev
                  ? { ...prev, currentActivity: data.currentActivity, presence: data.presence }
                  : data,
              );
            })
            .catch(() => {});
        }, PEER_PROFILE_REFRESH_MS)
      : undefined;

    const handleProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<UserProfileData>).detail;
      if (detail && active && isSelfMode) {
        setProfileData(detail);
      }
    };
    window.addEventListener('anticeil_profile_updated', handleProfileUpdated);

    return () => {
      active = false;
      if (peerRefresh) window.clearInterval(peerRefresh);
      window.removeEventListener('anticeil_profile_updated', handleProfileUpdated);
      if (noteSaveTimerRef.current) clearTimeout(noteSaveTimerRef.current);
    };
  }, [targetUserId, isSelfMode, currentUser?.id, actualColonies]);

  const { mutateAsync: updateProfileAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof profileApi.updateProfile>[0]) =>
      profileApi.updateProfile(payload),
  });
  const updateProfile = (payload: Parameters<typeof profileApi.updateProfile>[0]) =>
    updateProfileAsync(payload);

  const { mutateAsync: saveNoteAsync } = useMutation({
    mutationFn: (params: { userId: string; note: string }) =>
      api.put(`/v1/users/${encodeURIComponent(params.userId)}/note`, { note: params.note }),
  });

  const handleSaveThought = async () => {
    setIsSavingThought(true);
    try {
      const updated = await updateProfile({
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
      void saveNoteAsync({ userId: targetUserId, note: val }).catch(() => {});
    }, 350);
  };

  const {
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
  } = deriveUserProfileDialogView({
    isSelfMode,
    currentUserName,
    profileData,
    currentUser,
    member,
    presence,
    t,
  });

  const { summary: badgesSummary } = useUserBadges(targetUserId || undefined, isSelfMode);

  const friendship = useUserProfileFriendship({
    friends,
    targetUserId,
    isSelfMode,
    username,
    resolvedDisplayName,
    avatarUrl,
    currentUser,
    t,
  });

  const handleCopyUsername = () => {
    const clean = username.replace(/^@+/, '');
    navigator.clipboard?.writeText(formatUsername(username));
    setIsCopiedUsername(true);
    toast.success(t('Username @{{username}} berhasil disalin!', { username: clean }));
    setTimeout(() => setIsCopiedUsername(false), 2000);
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
    handleSelectPresence,
    handleSaveThought,
    handleToggleFriend: friendship.handleToggleFriend,
    handleToggleBlock: friendship.handleToggleBlock,
    handleSendFriendRequest: friendship.handleSendFriendRequest,
    handleCopyUsername,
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
    isBlocked: friendship.isBlocked,
    isFriend: friendship.isFriend,
    localPendingSent: friendship.localPendingSent,
    surface,
    peerMemberPayload,
  };
}

export type UserProfileDialogModel = ReturnType<typeof useUserProfileDialog>;
