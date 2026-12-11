import type { StoredBadgeStats, UserBadgesSummary } from '../entities/badges.types';

export interface BadgesRepository {
  ensureBadgesSchema(): Promise<void>;
  getUserBadgesSummary(userId: string): Promise<UserBadgesSummary>;
  updateBadgePreferences(userId: string, prefs: BadgePreferences): Promise<UserBadgesSummary>;
  markBadgesSeen(userId: string, badgeKeys: string[]): Promise<UserBadgesSummary>;
  recordBadgeTelemetry(userId: string, payload: BadgeTelemetryPayload): Promise<UserBadgesSummary>;
  loadStoredStats(userId: string): Promise<StoredBadgeStats>;
  saveStoredStats(stats: StoredBadgeStats): Promise<void>;
}

export interface BadgePreferences {
  hiddenBadges?: string[];
  badgeOrder?: string[];
}

export interface BadgeTelemetryPayload {
  kind: 'game' | 'stream';
  deltaSeconds?: number;
  gameName?: string;
  appId?: string;
}
