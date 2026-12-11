export type CommunityBoostGrant = {
  id: string;
  hubId: string;
  userId: string;
  boostCount: number;
  startedAt: string;
  expiresAt: string;
  status: 'active' | 'expired' | 'revoked';
  source: 'manual' | 'subscription' | 'purchase' | 'gift' | 'legacy';
  expiredAt?: string | null;
};

export type CommunityBoostSource = CommunityBoostGrant['source'];

export interface CommunityBoostRepository {
  computeBoostTier(boostsCount: number): number;
  addCalendarMonthsUTC(from: Date | string, months?: number): Date;
  evaluateBoostReset(records: CommunityBoostGrant[], nowInput?: Date | string): unknown;
  ensureBoostLedgerSchema(): Promise<void>;
  recomputeHubBoostSummary(hubId: string, nowInput?: Date | string): Promise<unknown>;
  recordBoostGrant(input: {
    hubId: string;
    userId: string;
    count?: number;
    startedAt?: Date | string;
    expiresAt?: Date | string;
    source?: CommunityBoostSource;
  }): Promise<unknown>;
  syncExpiredColonyBoosts(options?: {
    hubId?: string;
    now?: Date | string;
    io?: unknown;
    onTierChanged?: (hubId: string, previousTier: number, nextTier: number) => Promise<void> | void;
  }): Promise<unknown>;
  maybeSyncExpiredBoostsThrottled(options?: {
    io?: unknown;
    minIntervalMs?: number;
    onTierChanged?: (hubId: string, previousTier: number, nextTier: number) => Promise<void> | void;
  }): Promise<void>;
  getColonyBoostStatus(hubId: string, options?: { now?: Date | string; io?: unknown }): Promise<unknown>;
}
