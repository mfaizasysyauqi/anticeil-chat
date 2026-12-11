import { api } from '@/core/network/api';
import { resolveCssVarHex } from '@/shared/utils/color';
import { setUserDisplayNameStyle } from '@/features/profile/data/display-name-styles';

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

export interface FavoriteGameWidget {
  title: string;
  accountName: string;
  region: string;
  bannerUrl?: string;
  stats?: Array<{ label: string; value: string }>;
}

export interface WishlistItem {
  id: string;
  title: string;
  category?: string;
  icon?: string;
  previewUrl?: string;
}

export interface CustomNoteWidget {
  title: string;
  content: string;
  emoji?: string;
}

export interface InterestsWidget {
  title: string;
  tags: string[];
}

export interface SocialLinkItem {
  id: string;
  label: string;
  url: string;
  icon?: string;
}

export interface SocialLinksWidget {
  title: string;
  links: SocialLinkItem[];
}

export interface FeaturedColonyWidget {
  colonyId: string;
  colonyName: string;
  icon?: string;
  role?: string;
}

export interface ActivityData {
  title: string;
  subtitle: string;
  timeAgo?: string;
  icon?: string;
  type?: string;
}

export interface UserProfileWidgets {
  customNote?: CustomNoteWidget | null;
  interests?: InterestsWidget | null;
  socialLinks?: SocialLinksWidget | null;
  featuredColony?: FeaturedColonyWidget | null;
  favoriteGame?: FavoriteGameWidget | null;
  gamesILike?: string[];
  wishlist?: WishlistItem[];
  activity?: ActivityData | null;
  showActivity?: boolean;
  showConnections?: boolean;
  dismissedSuggested?: boolean;
  nameplate?: string;
  profileFrame?: string;
  profileEffect?: string;
  profileTheme?: string;
  avatarDecoration?: string;
  displayNameStyle?: string;
  customCosmeticUrls?: Record<string, string>;
  equippedBannerId?: string;
  equippedAvatarId?: string;
}

export interface UserProfileConnectionItem {
  id?: string | null;
  platformId: string;
  platformName: string;
  icon?: string | null;
  accountName?: string | null;
  displayName?: string | null;
  profileUrl?: string | null;
  verified?: boolean;
  displayOnProfile?: boolean;
}

export interface UserProfileData {
  displayName?: string;
  username?: string;
  bio: string;
  pronouns: string;
  bannerColor: string;
  bannerUrl?: string | null;
  avatarUrl?: string | null;
  avatarDecoration?: string | null;
  statusThought: string;
  phoneNumber?: string;
  theme?: string;
  nameplate?: string;
  profileEffect?: string;
  profileFrame?: string;
  displayNameStyle?: string;
  customStatus?: string;
  presence?: string;
  hideEmail?: boolean;
  restrictedByPrivacy?: boolean;
  connections?: UserProfileConnectionItem[];
  currentActivity?: ActivityData | null;
  createdAt?: string;
  widgets?: UserProfileWidgets;
  recentAvatars?: string[];
  recentBanners?: string[];
}

export interface ColonyUserProfile {
  colonyId: string;
  nickname: string;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string;
  bio?: string;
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
      if (data && (data.bio !== undefined || data.bannerColor || data.statusThought !== undefined || data.displayNameStyle || data.widgets?.displayNameStyle)) {
        const resolvedUid = userId || getCurrentUserIdFromStorage();
        const styleVal = data.displayNameStyle || data.widgets?.displayNameStyle;
        if (resolvedUid && styleVal) setUserDisplayNameStyle(resolvedUid, styleVal);
        if (!userId) localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(data));
        return data;
      }
      // Even if the condition above fails, return the data if it exists (for other users' profiles)
      if (data && userId) {
        const resolvedUid = userId;
        const styleVal = data.displayNameStyle || data.widgets?.displayNameStyle;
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
      const styleVal = updated.displayNameStyle || updated.widgets?.displayNameStyle;
      if (myUid && styleVal) setUserDisplayNameStyle(myUid, styleVal);
    } catch {}

    try {
      const res = await api.put<UserProfileData>('/v1/users/me/profile', updated);
      if (res && (res.bio !== undefined || res.bannerColor)) {
        localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(res));
        const myUid = getCurrentUserIdFromStorage();
        const styleVal = res.displayNameStyle || res.widgets?.displayNameStyle;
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
