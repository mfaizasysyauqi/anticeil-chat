import { badgesApi } from '@/shared/api/badges/badges-api';
import type { BadgesRepository } from '@/shared/contracts/badges/repositories/badges-repository';

export const badgesRepository: BadgesRepository = {
  getCached: (userId) => badgesApi.getCached(userId),
  getMyBadges: () => badgesApi.getMyBadges(),
  getUserBadges: (userId) => badgesApi.getUserBadges(userId),
  updatePreferences: (prefs) => badgesApi.updatePreferences(prefs),
  markSeen: (badgeKeys) => badgesApi.markSeen(badgeKeys),
  sendTelemetry: (payload) => badgesApi.sendTelemetry(payload),
};

