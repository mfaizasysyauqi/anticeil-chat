import { api } from '@/core/network/api';
import { resolveCssVarHex } from '@/shared/utils/color';
import { setUserDisplayNameStyle } from '@/shared/utils/display-name-styles';
import type { ColonyUserProfile, UserProfileData } from '@/shared/contracts/profile/profile';
import { hasProfileContent } from '@/shared/contracts/profile/has-profile-content';
import { resolveProfileDisplayNameStyle } from '@/shared/contracts/profile/resolve-profile-display-name-style';

export type {
  ActivityData,
  ColonyUserProfile,
  CustomNoteWidget,
  FavoriteGameWidget,
  FeaturedColonyWidget,
  InterestsWidget,
  SocialLinkItem,
  SocialLinksWidget,
  UserProfileConnectionItem,
  UserProfileData,
  UserProfileWidgets,
  WishlistItem,
} from '@/shared/contracts/profile/profile';

function getCurrentUserIdFromStorage(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return (
      JSON.parse(localStorage.getItem('anticeil_current_user') || '{}')?.id ||
      JSON.parse(localStorage.getItem('user') || '{}')?.id ||
      JSON.parse(localStorage.getItem('currentUser') || '{}')?.id
    );
  } catch {
    return undefined;
  }
}

const PROFILE_STORAGE_KEY = 'anticeil_user_profile';
const COLONY_PROFILE_PREFIX = 'anticeil_colony_profile_';

const getDefaultProfile = (): UserProfileData => ({
  bio: '',
  pronouns: '',
  bannerColor: resolveCssVarHex('--profile-default-banner', '#5c4d44'),
  statusThought: '',
  theme: 'teal',
  nameplate: 'none',
  profileEffect: 'none',
  profileFrame: 'none',
  avatarDecoration: 'none',
  displayNameStyle: 'default',
  widgets: {
    favoriteGame: null,
    gamesILike: [],
    wishlist: [],
    activity: null,
    showActivity: true,
    showConnections: true,
    dismissedSuggested: false,
    nameplate: 'none',
    profileFrame: 'none',
    profileEffect: 'none',
    profileTheme: 'teal',
    avatarDecoration: 'none',
    displayNameStyle: 'default',
  },
});

export const profileApi = {
  getProfile: async (userId?: string): Promise<UserProfileData> => {
    try {
      const endpoint = userId ? `/v1/users/${userId}/profile` : '/v1/users/me/profile';
      const data = await api.get<UserProfileData>(endpoint);
      // Process response if it has any meaningful data (including displayNameStyle)
      if (data && hasProfileContent(data)) {
        const resolvedUid = userId || getCurrentUserIdFromStorage();
        const styleVal = resolveProfileDisplayNameStyle(data);
        if (resolvedUid && styleVal) setUserDisplayNameStyle(resolvedUid, styleVal);
        if (!userId) localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(data));
        return data;
      }
      // Even if the condition above fails, return the data if it exists (for other users' profiles)
      if (data && userId) {
        const resolvedUid = userId;
        const styleVal = resolveProfileDisplayNameStyle(data);
        if (resolvedUid && styleVal) setUserDisplayNameStyle(resolvedUid, styleVal);
        return data;
      }
    } catch {}

    const defaultProfile = getDefaultProfile();
    const myUid = getCurrentUserIdFromStorage();
    if (!userId || userId === myUid) {
      try {
        const stored = localStorage.getItem(PROFILE_STORAGE_KEY);
        if (stored) {
          return { ...defaultProfile, ...JSON.parse(stored) };
        }
      } catch {}
    }

    return defaultProfile;
  },

  updateProfile: async (updates: Partial<UserProfileData>): Promise<UserProfileData> => {
    const current = await profileApi.getProfile();
    const updated = { ...current, ...updates };

    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(updated));
      const myUid = getCurrentUserIdFromStorage();
      const styleVal = resolveProfileDisplayNameStyle(updated);
      if (myUid && styleVal) setUserDisplayNameStyle(myUid, styleVal);
    } catch {}

    try {
      const res = await api.put<UserProfileData>('/v1/users/me/profile', updated);
      if (res && (res.bio !== undefined || res.bannerColor)) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(res));
        const myUid = getCurrentUserIdFromStorage();
        const styleVal = resolveProfileDisplayNameStyle(res);
        if (myUid && styleVal) setUserDisplayNameStyle(myUid, styleVal);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('anticeil_profile_updated', { detail: res }));
        }
        return res;
      }
    } catch {}

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_profile_updated', { detail: updated }));
    }
    return updated;
  },

  getColonyProfile: async (colonyId: string): Promise<ColonyUserProfile> => {
    try {
      const res = await api.get<ColonyUserProfile>(`/v1/colony/colonies/${colonyId}/members/me/profile`);
      if (res && res.colonyId) {
        localStorage.setItem(`${COLONY_PROFILE_PREFIX}${colonyId}`, JSON.stringify(res));
        return res;
      }
    } catch {}

    try {
      const stored = localStorage.getItem(`${COLONY_PROFILE_PREFIX}${colonyId}`);
      if (stored) return JSON.parse(stored);
    } catch {}

    return {
      colonyId,
      nickname: '',
      avatarUrl: null,
      bannerUrl: null,
      bannerColor: resolveCssVarHex('--profile-default-banner', '#5c4d44'),
      bio: '',
    };
  },

  updateColonyProfile: async (
    colonyId: string,
    updates: Partial<ColonyUserProfile>,
  ): Promise<ColonyUserProfile> => {
    const current = await profileApi.getColonyProfile(colonyId);
    const updated = { ...current, ...updates, colonyId };

    try {
      localStorage.setItem(`${COLONY_PROFILE_PREFIX}${colonyId}`, JSON.stringify(updated));
    } catch {}

    try {
      await api.put(`/v1/colony/colonies/${colonyId}/members/me/profile`, updated);
    } catch {}

    return updated;
  },
};
