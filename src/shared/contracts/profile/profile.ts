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
  appId?: string | null;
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
  theme?: string;
  avatarDecoration?: string;
  displayNameStyle?: string;
  customCosmeticUrls?: Record<string, string>;
  equippedBannerId?: string;
  equippedAvatarId?: string;
}

export interface UserProfileEquipPatch {
  widgets?: UserProfileWidgets;
  avatarDecoration?: string | null;
  nameplate?: string | null;
  profileEffect?: string | null;
  profileFrame?: string | null;
  bannerUrl?: string | null;
  avatarUrl?: string | null;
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
