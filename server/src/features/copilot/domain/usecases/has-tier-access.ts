import { TIER_RANK } from '../entities/copilot-entitlement.types';
import type { CopilotPlanTier } from '../entities/copilot-db.types';

export function hasTierAccess(userTier: CopilotPlanTier, requiredTier: CopilotPlanTier): boolean {
  return TIER_RANK[userTier] >= TIER_RANK[requiredTier];
}
