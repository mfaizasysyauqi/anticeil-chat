import type { CopilotPlanTier } from '../entities/copilot-db.types';

export function mapSubscriptionToCopilotTier(planId?: string | null): CopilotPlanTier {
  const clean = String(planId || '').toLowerCase();
  if (clean === 'royal_enterprise' || clean === 'royal') return 'royal';
  if (clean === 'nectar_boost' || clean === 'nectar') return 'nectar';
  if (clean === 'nectar_basic' || clean === 'pollen') return 'pollen';
  return 'free';
}
