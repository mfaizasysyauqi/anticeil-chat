import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Pencil,
  Copy,
  Check,
  Calendar,
  Award,
  ChevronRight,
  Droplet,
  Smile,
  Settings,
  X,
  Phone,
  Video,
  UserPlus,
  UserMinus,
  ShieldBan,
  Trash2,
  MoreHorizontal,
  MessageSquare,
  Mail,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { ColonyAvatar } from '@/features/colonies/components/colony-icon';
import {
  ProfileCardBanner,
  ProfileCardSurface,
  ProfileNameplateStrip,
  ProfileSectionBox,
} from './profile-card';
import {
  resolveProfileThemeSurface,
  type ProfileDialogAnchor,
  type UserPresenceStatus,
  type UserProfileDialogMode,
} from '../data/profile-constants';

export type {
  UserPresenceStatus,
  UserProfileDialogMode,
  ProfileDialogAnchor,
  OpenUserProfilePopupDetail,
} from '../data/profile-constants';
import { cn, formatUsername, sanitizeHref } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { api } from '@/lib/api';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { profileApi, type UserProfileData } from '../api/profile-api';
import { friendsApi } from '@/features/friends/api/friends-api';
import { UserBadgeStrip, useUserBadges, openBadgesModal } from '@/features/badges';
import type { Colony, ColonyMember } from '@/chat/chat-types';

export interface UserProfileDialogProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: UserProfileDialogMode;
  anchor?: ProfileDialogAnchor;
  userId?: string;
  member?: ColonyMember | any;
  currentUser: any;
  currentUserName?: string;
  onOpenEditProfile?: () => void;
  onOpenSettings?: (section?: string) => void;
  onStartDM?: (member: ColonyMember | any) => void;
  onStartCall?: (type: 'voice' | 'video', targetMember?: any) => void;
  onSelectColony?: (colonyId: string) => void;
  showDmAction?: boolean;
  colonies?: Colony[];
  friends?: any;
  className?: string;
}

const PRESENCE_OPTIONS: Array<{
  id: UserPresenceStatus;
  label: string;
  desc: string;
  dotColor: string;
}> = [
  {
    id: 'online',
    label: 'Online',
    desc: 'Bisa dihubungi dan aktif',
    dotColor: 'bg-status-online',
  },
  {
    id: 'idle',
    label: 'AFK',
    desc: 'Sedang jauh dari perangkat (AFK)',
    dotColor: 'bg-status-idle',
  },
  {
    id: 'dnd',
    label: 'Jangan Ganggu',
    desc: 'Sibuk / Jangan Ganggu (Bungkam semua notifikasi)',
    dotColor: 'bg-status-dnd',
  },
  {
    id: 'offline',
    label: 'Offline',
    desc: 'Tidak terlihat (Tampil offline bagi kawan)',
    dotColor: 'bg-status-offline',
  },
];

const ANCHOR_POSITION_CLASSES: Record<ProfileDialogAnchor, string> = {
  'bottom-left':
    'fixed bottom-[70px] left-2 right-2 sm:right-auto sm:left-3 md:left-4 z-50 w-auto sm:w-[340px] max-w-[calc(100vw-1rem)] max-h-[min(580px,calc(100dvh-158px))] animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-150',
  'top-right':
    'fixed top-[84px] lg:top-[89px] left-2 right-2 sm:left-auto sm:right-4 z-50 w-auto sm:w-[340px] max-w-[calc(100vw-1rem)] max-h-[min(580px,calc(100dvh-156px))] animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150',
  center:
    'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[calc(100vw-1rem)] sm:w-[340px] max-w-[340px] max-h-[min(580px,calc(100dvh-96px))] animate-in fade-in-0 zoom-in-95 duration-150',
};

export function UserProfileDialog(props: UserProfileDialogProps) {
  if (!props.isOpen || typeof document === 'undefined') return null;
  const targetKey = props.userId || props.currentUser?.id || 'self';
  return <UserProfileDialogContent key={targetKey} {...props} />;
}

function UserProfileDialogContent({
  onClose,
  mode,
  anchor = 'bottom-left',
  userId,
  member,
  currentUser,
  currentUserName,
  onOpenEditProfile,
  onOpenSettings,
  onStartDM,
  onStartCall,
  onSelectColony,
  showDmAction = false,
  colonies = [],
  friends,
  className,
}: UserProfileDialogProps) {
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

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

  const topRightActions = (
    <>
      {isSelfMode && onOpenEditProfile && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => {
                onClose();
                onOpenEditProfile();
              }}
              className="h-7 w-7 rounded-full bg-scrim/75 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-xs cursor-pointer shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {t('Edit Profil')}
          </TooltipContent>
        </Tooltip>
      )}
      <Button
        variant="secondary"
        size="icon"
        onClick={onClose}
        className="h-7 w-7 rounded-full bg-scrim/75 hover:bg-scrim text-scrim-foreground border border-scrim-border backdrop-blur-xs cursor-pointer shadow-xs"
        title={t('Tutup')}
      >
        <X className="w-3.5 h-3.5" />
      </Button>
    </>
  );

  const dialogFooter = isSelfMode ? (
    <div className="p-2.5 bg-card/90 border-t border-border/60 flex items-center gap-2">
      {onOpenEditProfile && (
        <Button
          size="sm"
          onClick={() => {
            onClose();
            onOpenEditProfile();
          }}
          className="flex-1 h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{t('Edit Profil')}</span>
        </Button>
      )}

      {onOpenSettings && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            onClose();
            onOpenSettings('account');
          }}
          className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          title={t('Buka Pengaturan Akun')}
        >
          <Settings className="w-3.5 h-3.5" />
        </Button>
      )}

      {targetUserId && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyId}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isCopiedId ? (
                <Check className="w-3.5 h-3.5 text-success-text" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {t('Salin ID Pengguna')}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  ) : showDmAction && onStartDM ? (
    <div className="p-2.5 bg-card/90 border-t border-border/60 flex items-center gap-2">
      <Button
        size="sm"
        onClick={() => {
          onClose();
          onStartDM(peerMemberPayload);
        }}
        className="flex-1 h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>{t('Kirim Pesan')}</span>
      </Button>
      {targetUserId && (
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            <Button
              size="sm"
              variant="outline"
              onClick={handleCopyId}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              {isCopiedId ? (
                <Check className="w-3.5 h-3.5 text-success-text" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {t('Salin ID Pengguna')}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  ) : null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-40 bg-transparent cursor-default select-none"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-hidden="true"
      />

      <ProfileCardSurface
        role="dialog"
        aria-modal="true"
        aria-label={t('Profil Pengguna Anticeil')}
        onClick={(e) => e.stopPropagation()}
        profileFrame={profileFrame}
        profileEffect={profileEffect}
        profileTheme={profileTheme}
        bannerUrl={bannerUrl}
        bannerColor={bannerColor}
        customCosmeticUrls={customUrls}
        surface={surface}
        scrollable
        footer={dialogFooter}
        className={cn(
          ANCHOR_POSITION_CLASSES[anchor],
          'ring-1 ring-border/40 shadow-2xl',
          className,
        )}
      >
        <ProfileCardBanner
          displayName={resolvedDisplayName}
          username={username}
          userId={targetUserId}
          pronouns={pronouns}
          displayNameStyle={displayNameStyle}
          bannerColor={bannerColor}
          bannerUrl={bannerUrl}
          isLightBannerText={surface.isLightBannerText}
          avatarUrl={avatarUrl}
          avatarDecoration={avatarDecoration}
          profileFrame={profileFrame}
          customCosmeticUrls={customUrls}
          avatarRingColor={surface.customPrimaryColor}
          avatarSize={60}
          showStatus
          status={resolvedStatus}
          topRightActions={topRightActions}
          isCopiedUsername={isCopiedUsername}
          onCopyUsername={handleCopyUsername}
          bannerHeightClassName="h-28 sm:h-32"
        />

        <div className="px-3.5 pt-2.5 pb-3 relative space-y-2.5">
          <ProfileNameplateStrip
            nameplate={nameplate}
            displayName={resolvedDisplayName}
            customCosmeticUrls={customUrls}
          />

          {(isSelfMode ||
            (badgesSummary &&
              badgesSummary.badges.some((b) => b.unlocked && b.visibleOnProfile))) && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <UserBadgeStrip
                badges={badgesSummary?.badges || []}
                onBadgeClick={(badgeId) => {
                  onClose();
                  openBadgesModal({
                    ...(isSelfMode ? {} : { userId: targetUserId }),
                    initialBadgeId: badgeId,
                  });
                }}
              />
            </div>
          )}

          {isSelfMode ? (
            <>
              <div className="rounded-xl bg-card/60 border border-border/50 divide-y divide-border/40 overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openBadgesModal();
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Award className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span>{t('Badges')}</span>
                    {Boolean(badgesSummary?.unseenCount) && (
                      <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                    )}
                  </span>
                  <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    {typeof badgesSummary?.unlockedCount === 'number' && (
                      <span>{badgesSummary.unlockedCount}</span>
                    )}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
                  }}
                  className="w-full px-3 py-2 flex items-center justify-between text-xs font-medium text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Droplet className="w-3.5 h-3.5 text-currency-dew-text shrink-0" />
                    <span>{(badgesSummary?.dewBalance ?? 0).toLocaleString()} Dew</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>

              <div>
                {isEditingThought ? (
                  <div className="flex items-center gap-1.5 bg-card/80 p-2 rounded-xl border border-primary/50 shadow-inner">
                    <Smile className="w-4 h-4 text-primary shrink-0" />
                    <Input
                      value={statusThoughtInput}
                      onChange={(e) => setStatusThoughtInput(e.target.value)}
                      placeholder={t('Apa yang sedang Anda pikirkan?')}
                      maxLength={100}
                      className="h-7 text-xs bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-1 text-foreground"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveThought();
                        if (e.key === 'Escape') setIsEditingThought(false);
                      }}
                    />
                    <Button
                      size="sm"
                      onClick={handleSaveThought}
                      disabled={isSavingThought}
                      className="h-6 px-2 text-[10px] bg-primary text-primary-foreground font-semibold shrink-0 cursor-pointer"
                    >
                      {isSavingThought ? '...' : t('Simpan')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setIsEditingThought(false)}
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                ) : currentThought ? (
                  <div
                    onClick={() => setIsEditingThought(true)}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-card/60 hover:bg-card/90 border border-border/50 text-xs text-foreground cursor-pointer transition-colors group/thought"
                    title={t('Klik untuk mengubah status')}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Smile className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="truncate italic">"{currentThought}"</span>
                    </div>
                    <Pencil className="w-3 h-3 text-muted-foreground opacity-0 group-hover/thought:opacity-100 transition-opacity shrink-0" />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditingThought(true)}
                    className="w-full flex items-center gap-2 p-2 rounded-xl border border-dashed border-border/60 hover:border-primary/50 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors text-left"
                  >
                    <Smile className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>+ {t('Pasang status kustom...')}</span>
                  </button>
                )}
              </div>

              <ProfileSectionBox title={t('Status Kehadiran')}>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESENCE_OPTIONS.map((opt) => {
                    const isSelected = presence === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectPresence(opt.id)}
                        title={t(opt.desc)}
                        className={cn(
                          'flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-left',
                          isSelected
                            ? 'bg-card border-primary/60 text-foreground shadow-xs ring-1 ring-primary/40'
                            : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground hover:bg-card/70',
                        )}
                      >
                        <span className={cn('w-2 h-2 rounded-full shrink-0', opt.dotColor)} />
                        <span className="truncate">{t(opt.label)}</span>
                      </button>
                    );
                  })}
                </div>
              </ProfileSectionBox>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {onStartCall && (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onStartCall('voice', peerMemberPayload);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-card/60 hover:bg-accent gap-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Phone className="w-3.5 h-3.5 text-success-text" />
                        <span>{t('Suara')}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onStartCall('video', peerMemberPayload);
                        }}
                        className="h-8 px-2.5 rounded-lg bg-card/60 hover:bg-accent gap-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5 text-accent-cyan-text" />
                        <span>{t('Video')}</span>
                      </Button>
                    </>
                  )}

                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant={isFriend ? 'secondary' : 'default'}
                        size="icon"
                        disabled={!isFriend && localPendingSent}
                        onClick={handleToggleFriend}
                        className="h-8 w-8 rounded-lg cursor-pointer"
                      >
                        {isFriend ? (
                          <UserMinus className="w-3.5 h-3.5" />
                        ) : (
                          <UserPlus className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs font-semibold">
                      {isFriend ? t('Remove Friend') : localPendingSent ? t('Menunggu') : t('Add Friend')}
                    </TooltipContent>
                  </Tooltip>
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 rounded-lg bg-card/60 hover:bg-accent cursor-pointer shrink-0"
                      title={t('Menu Aksi')}
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48 z-[150]">
                    <DropdownMenuItem onClick={handleCopyId} className="gap-2 text-xs cursor-pointer">
                      {isCopiedId ? (
                        <Check className="w-3.5 h-3.5 text-success-text" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{isCopiedId ? t('ID Pengguna Tersalin!') : t('Salin ID Pengguna')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleToggleBlock} className="gap-2 text-xs cursor-pointer">
                      <ShieldBan className="w-3.5 h-3.5" />
                      <span>{isBlocked ? t('Unblock') : t('Block')}</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        onClose();
                        window.dispatchEvent(new Event('anticeil_open_clear_dm_dialog'));
                      }}
                      className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Hapus Riwayat DM')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {currentThought && (
                <div className="bg-card/45 border border-border/50 rounded-xl px-3 py-2 text-xs text-foreground/85 flex items-center gap-2 shadow-2xs">
                  <span className="text-sm shrink-0">💬</span>
                  <span className="truncate italic">"{currentThought}"</span>
                </div>
              )}
            </>
          )}

          <ProfileSectionBox title={t('Tentang Saya')}>
            {profileData?.restrictedByPrivacy ? (
              <p className="text-xs text-muted-foreground/75 italic">
                {t('Detail profil dibatasi oleh pengaturan privasi pengguna ini.')}
              </p>
            ) : bio ? (
              <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">
                {bio}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground/65 italic">
                {t('Belum ada bio yang ditulis.')}
              </p>
            )}
            {peerEmail && !profileData?.hideEmail && !profileData?.restrictedByPrivacy && (
              <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
                <Mail className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                <span className="truncate">{peerEmail}</span>
              </div>
            )}
          </ProfileSectionBox>

          {!isSelfMode && profileData?.currentActivity && (
            <ProfileSectionBox title={t('Aktivitas Saat Ini')}>
              <div className="flex items-center gap-2.5 text-xs">
                <span className="text-base shrink-0">{profileData.currentActivity.icon || '🎮'}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">
                    {profileData.currentActivity.title}
                  </div>
                  {profileData.currentActivity.subtitle && (
                    <div className="text-[11px] text-muted-foreground truncate">
                      {profileData.currentActivity.subtitle}
                    </div>
                  )}
                </div>
              </div>
            </ProfileSectionBox>
          )}

          {!isSelfMode && Array.isArray(profileData?.connections) && profileData.connections.length > 0 && (
            <ProfileSectionBox title={t('Akun Terhubung')}>
              <div className="flex flex-wrap gap-1.5">
                {profileData.connections.map((conn, idx) => (
                  <a
                    key={conn.id || `${conn.platformId}-${idx}`}
                    href={sanitizeHref(conn.profileUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-card/70 border border-border/50 text-[11px] font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <span className="uppercase text-[10px] font-bold text-primary">
                      {conn.platformName || conn.platformId}
                    </span>
                    <span className="truncate max-w-[140px]">
                      {conn.displayName || conn.accountName}
                    </span>
                  </a>
                ))}
              </div>
            </ProfileSectionBox>
          )}

          <ProfileSectionBox title={t('Anggota Sejak')}>
            <div className="flex items-center gap-2 text-xs text-foreground/90">
              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{memberSinceFormatted}</span>
            </div>
          </ProfileSectionBox>

          {isSelfMode ? (
            actualColonies.length > 0 && (
              <ProfileSectionBox title={`${t('Colony Anda')} (${actualColonies.length})`}>
                <div className="flex flex-wrap gap-1.5">
                  {actualColonies.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (onSelectColony) {
                          onSelectColony(c.id);
                          onClose();
                        }
                      }}
                      className={cn(
                        'flex items-center gap-1.5 px-2 py-1 rounded-md bg-card/60 border border-border/40 text-[11px] text-foreground font-medium truncate max-w-[150px]',
                        onSelectColony && 'hover:bg-accent cursor-pointer transition-colors',
                      )}
                      title={c.name}
                    >
                      <ColonyAvatar hub={c} size="xs" />
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                  {actualColonies.length > 6 && (
                    <span className="text-[11px] text-muted-foreground self-center px-1">
                      +{actualColonies.length - 6} {t('lainnya')}
                    </span>
                  )}
                </div>
              </ProfileSectionBox>
            )
          ) : (
            <>
              <ProfileSectionBox
                title={t('Colony Bersama')}
                right={<span>{mutualHubs.length}</span>}
              >
                {mutualHubs.length === 0 ? (
                  <div className="py-1.5 text-center text-xs text-muted-foreground/65">
                    {t('Belum ada colony bersama')}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {mutualHubs.map((hub) => (
                      <button
                        key={hub.id}
                        type="button"
                        onClick={() => {
                          onSelectColony?.(hub.id);
                          onClose();
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-accent/70 transition-colors cursor-pointer"
                      >
                        <ColonyAvatar hub={hub} size="sm" />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">
                            {hub.name}
                          </div>
                          <div className="text-[10px] text-muted-foreground">
                            {hub.membersCount || 1} {t('anggota')}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ProfileSectionBox>

              <ProfileSectionBox title={t('Catatan Pribadi')}>
                <textarea
                  value={userNote}
                  onChange={(e) => handleSaveNote(e.target.value)}
                  placeholder={t('Klik untuk menambahkan catatan pribadi...')}
                  rows={2}
                  className="w-full resize-none bg-background/50 border border-border/40 rounded-lg p-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-hidden focus:border-primary transition-colors"
                />
                <p className="text-[10px] text-muted-foreground/65">
                  {t('Hanya Anda yang dapat melihat catatan ini.')}
                </p>
              </ProfileSectionBox>
            </>
          )}
        </div>
      </ProfileCardSurface>
    </>,
    document.body,
  );
}
