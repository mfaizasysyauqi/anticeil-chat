import type { BadgeRarity } from '../entities/badges.types';

export function computeRarityForTier(tierIndex: number, totalTiers: number): BadgeRarity {
  if (totalTiers <= 0) return 'common';
  const ratio = tierIndex / Math.max(1, totalTiers - 1);
  if (ratio >= 0.85) return 'legendary';
  if (ratio >= 0.6) return 'epic';
  if (ratio >= 0.35) return 'rare';
  if (ratio >= 0.15) return 'uncommon';
  return 'common';
}
