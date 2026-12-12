import type { UserBadgesSummary } from '@/shared/contracts/badges/index';

export interface BadgePreferences {
  hiddenBadges: string[];
  badgeOrder: string[];
}

export interface BadgeTelemetryPayload {
  kind: 'game' | 'stream';
  deltaSeconds?: number;
  gameName?: string;
  appId?: string;
}

export interface BadgesRepository {
  getCached: (userId?: string) => UserBadgesSummary | null;
  getMyBadges: () => Promise<UserBadgesSummary | null>;
  getUserBadges: (userId: string) => Promise<UserBadgesSummary | null>;
  updatePreferences: (prefs: BadgePreferences) => Promise<UserBadgesSummary | null>;
  markSeen: (badgeKeys: string[]) => Promise<UserBadgesSummary | null>;
  sendTelemetry: (payload: BadgeTelemetryPayload) => Promise<UserBadgesSummary | null>;
}
