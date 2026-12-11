import type { CommunityBoostRepository } from '../../domain/repositories/community-boost-repository';
import * as boost from './boost-reset.service';

export const communityBoostRepository: CommunityBoostRepository = {
  computeBoostTier: (boostsCount) => boost.computeBoostTier(boostsCount),
  addCalendarMonthsUTC: (from, months) => boost.addCalendarMonthsUTC(from, months),
  evaluateBoostReset: (records, nowInput) => boost.evaluateBoostReset(records, nowInput),
  ensureBoostLedgerSchema: () => boost.ensureBoostLedgerSchema(),
  recomputeHubBoostSummary: (hubId, nowInput) =>
    boost.recomputeHubBoostSummary(hubId, nowInput),
  recordBoostGrant: (input) => boost.recordBoostGrant(input),
  syncExpiredColonyBoosts: (options) => boost.syncExpiredColonyBoosts(options),
  maybeSyncExpiredBoostsThrottled: (options) =>
    boost.maybeSyncExpiredBoostsThrottled(options),
  getColonyBoostStatus: (hubId, options) => boost.getColonyBoostStatus(hubId, options),
};
