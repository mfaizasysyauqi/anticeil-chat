export type BadgeId =
  | 'account_age'
  | 'game_hours'
  | 'stream_hours'
  | 'legacy_account'
  | 'quest_champion'
  | 'nectar_subscriber'
  | 'colony_boosting'
  | 'dew_apprentice'
  | 'gifting'
  | 'game_variety'
  | 'anticeil_staff';

export type BadgeRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'legacy' | 'staff';

export interface BadgeTierMeta {
  id: string;
  name: string;
  threshold: number;
  requirementLabel: string;
  color: string;
  tierIndex: number;
}

export interface BadgeDefinitionMeta {
  id: BadgeId;
  category: string;
  name: string;
  defaultTitle: string;
  description: string;
  lockedDescription: string;
  actionType?: 'nectar' | 'boost' | 'shop' | 'gifts' | 'quests' | 'games';
  actionLabel?: string;
  unitSingular: string;
  unitPlural: string;
  rarity?: BadgeRarity;
  staffOnly?: boolean;
  tiers: BadgeTierMeta[];
}

export interface StoredBadgeStats {
  userId: string;
  playtimeSeconds: number;
  streamSeconds: number;
  gamesPlayed: string[];
  hiddenBadges: string[];
  badgeOrder: string[];
  seenBadges: string[];
  unlockedAtMap: Record<string, string>;
}

export interface EvaluatedBadgeProgress {
  currentValue: number;
  nextThreshold: number | null;
  remaining: number;
  percent: number;
  remainingLabel: string | null;
}

export interface EvaluatedUserBadge {
  id: BadgeId;
  category: string;
  name: string;
  title: string;
  subtitle: string;
  unlocked: boolean;
  visibleOnProfile: boolean;
  isUnseen: boolean;
  rarity: BadgeRarity | null;
  unlockedAt: string | null;
  currentTierId: string | null;
  currentTierIndex: number;
  currentTierColor: string;
  nextTierId: string | null;
  nextTierName: string | null;
  nextTierColor: string | null;
  description: string;
  lockedDescription: string;
  actionType?: BadgeDefinitionMeta['actionType'];
  actionLabel?: string;
  progress: EvaluatedBadgeProgress;
  tiers: Array<BadgeTierMeta & { unlocked: boolean }>;
}

export interface UserBadgesSummary {
  userId: string;
  badges: EvaluatedUserBadge[];
  unlockedCount: number;
  unseenCount: number;
  dewBalance: number;
  stats: {
    accountCreatedAt: string | null;
    accountAgeMonths: number;
    playtimeSeconds: number;
    streamSeconds: number;
    uniqueGamesCount: number;
    giftsSentCount: number;
    questsClaimedCount: number;
    activeBoostsCount: number;
    boostMonths: number;
    subscriptionMonths: number;
    hasDewApprenticeItem: boolean;
    hiddenBadges: string[];
    badgeOrder: string[];
  };
}
