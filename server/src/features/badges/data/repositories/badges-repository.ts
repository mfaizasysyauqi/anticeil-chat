import type { BadgesRepository } from '../../domain/repositories/badges-repository';
import { markBadgesSeen, recordBadgeTelemetry, updateBadgePreferences } from './badges.preferences';
import { ensureBadgesSchema } from './badges.schema';
import { getUserBadgesSummary } from './badges.summary';
import { loadStoredStats, saveStoredStats } from './badges.utils';

export const badgesRepository: BadgesRepository = {
  ensureBadgesSchema,
  getUserBadgesSummary,
  updateBadgePreferences,
  markBadgesSeen,
  recordBadgeTelemetry,
  loadStoredStats,
  saveStoredStats,
};
