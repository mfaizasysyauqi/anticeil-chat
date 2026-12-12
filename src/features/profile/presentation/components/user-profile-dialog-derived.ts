import dayjs from 'dayjs';
import 'dayjs/locale/id';
import type { UserProfileData } from '@/features/profile/data/datasources/profile-api';
import type { UserPresenceStatus } from '@/shared/contracts/profile/profile-constants';

interface DeriveUserProfileDialogViewParams {
  isSelfMode: boolean;
  currentUserName?: string;
  profileData: UserProfileData | null;
  currentUser: any;
  member: any;
  presence: UserPresenceStatus;
  t: (key: string, params?: Record<string, any>) => string;
}

export function deriveUserProfileDialogView({
  isSelfMode,
  currentUserName,
  profileData,
  currentUser,
  member,
  presence,
  t,
}: DeriveUserProfileDialogViewParams) {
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

  return {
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
  };
}
