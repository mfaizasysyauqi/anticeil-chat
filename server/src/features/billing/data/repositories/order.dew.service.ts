import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { PLAN_DEW_REWARDS } from './order.plans.service';

export interface DewSeasonInfo {
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
}

export interface UserDewBalance {
  dew: number;
  orbs: number;
  paidDew: number;
  seasonalDew: number;
  seasonKey: string;
  seasonLabel: string;
  seasonEndsAt: string;
  currencyCode: string;
}

const dewBalanceLocks = new Map<string, Promise<unknown>>();

function withDewBalanceLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = dewBalanceLocks.get(userId) || Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  const cleanup = next.finally(() => {
    if (dewBalanceLocks.get(userId) === cleanup) dewBalanceLocks.delete(userId);
  });
  dewBalanceLocks.set(userId, cleanup);
  return next;
}

function roundDew(val: number): number {
  const safe = Number.isFinite(val) ? Math.max(0, val) : 0;
  return Math.round(safe * 100) / 100;
}

/**
 * Computes the active calendar quarter season in WIB (UTC+7): Q1..Q4.
 * Seasonal Dew earned from Quests resets at the end of each quarter.
 */
export function getCurrentDewSeason(nowMs = Date.now()): DewSeasonInfo {
  const wib = new Date(nowMs + 7 * 3600_000);
  const year = wib.getUTCFullYear();
  const quarter = Math.floor(wib.getUTCMonth() / 3) + 1;
  const nextQuarterStartUtcMs =
    quarter === 4
      ? Date.UTC(year + 1, 0, 1) - 7 * 3600_000
      : Date.UTC(year, quarter * 3, 1) - 7 * 3600_000;
  return {
    seasonKey: `${year}-Q${quarter}`,
    seasonLabel: `Q${quarter} ${year}`,
    seasonEndsAt: new Date(nextQuarterStartUtcMs - 1).toISOString(),
  };
}

function buildDewBalanceDto(
  paidDewRaw: number,
  seasonalDewRaw: number,
  season: DewSeasonInfo,
  currencyCode = 'IDR',
): UserDewBalance {
  const paidDew = roundDew(paidDewRaw);
  const seasonalDew = roundDew(seasonalDewRaw);
  const totalDew = roundDew(paidDew + seasonalDew);
  return {
    dew: totalDew,
    orbs: Math.floor(totalDew),
    paidDew,
    seasonalDew,
    seasonKey: season.seasonKey,
    seasonLabel: season.seasonLabel,
    seasonEndsAt: season.seasonEndsAt,
    currencyCode,
  };
}

async function syncPaidDewToCopilotWallet(userId: string, paidDew: number): Promise<void> {
  const nextSeconds = Math.max(0, Math.round(paidDew * 60));
  await dbQuery(
    `UPDATE user_copilot_wallets SET dew_balance_seconds = $2, updated_at = NOW() WHERE user_id = $1`,
    [userId, nextSeconds],
  ).catch(() => {});
  const kvWallet = await kvGet<Record<string, any> | null>(`copilot_wallet_${userId}`, null);
  if (kvWallet) {
    await kvSet(`copilot_wallet_${userId}`, {
      ...kvWallet,
      dewBalanceSeconds: nextSeconds,
      updatedAt: new Date().toISOString(),
    });
  }
}

async function persistDewBalanceUnlocked(
  userId: string,
  paidDew: number,
  seasonalDew: number,
  season: DewSeasonInfo,
  currencyCode = 'IDR',
  syncWallet = true,
): Promise<UserDewBalance> {
  const dto = buildDewBalanceDto(paidDew, seasonalDew, season, currencyCode);
  await kvSet(`community_shop_balance_${userId}`, dto);
  if (syncWallet) {
    await syncPaidDewToCopilotWallet(userId, dto.paidDew);
  }
  return dto;
}

async function readOrMigrateDewBalanceUnlocked(userId: string): Promise<UserDewBalance> {
  const season = getCurrentDewSeason();
  const balanceKey = `community_shop_balance_${userId}`;
  const raw = await kvGet<any>(balanceKey, null);
  const currencyCode = raw?.currencyCode || 'IDR';

  if (raw && (typeof raw.paidDew === 'number' || typeof raw.seasonalDew === 'number')) {
    const paidDew = roundDew(Number(raw.paidDew || 0));
    const storedSeason = typeof raw.seasonKey === 'string' ? raw.seasonKey : season.seasonKey;
    const seasonalDew = storedSeason === season.seasonKey ? roundDew(Number(raw.seasonalDew || 0)) : 0;
    if (
      storedSeason !== season.seasonKey ||
      typeof raw.paidDew !== 'number' ||
      typeof raw.seasonalDew !== 'number' ||
      raw.seasonLabel !== season.seasonLabel ||
      raw.seasonEndsAt !== season.seasonEndsAt
    ) {
      return persistDewBalanceUnlocked(userId, paidDew, seasonalDew, season, currencyCode, false);
    }
    return buildDewBalanceDto(paidDew, seasonalDew, season, currencyCode);
  }

  let legacyDew = roundDew(
    typeof raw?.dew === 'number' ? raw.dew : typeof raw?.orbs === 'number' ? raw.orbs : 0,
  );
  if (legacyDew === 1500) {
    const claimed = await kvGet<any[]>(`community_quests_claimed_${userId}`, []);
    if (!Array.isArray(claimed) || claimed.length === 0) {
      legacyDew = 0;
    }
  }
  if (raw !== null || legacyDew > 0) {
    return persistDewBalanceUnlocked(userId, legacyDew, 0, season, currencyCode, false);
  }
  return buildDewBalanceDto(0, 0, season, currencyCode);
}

export function loadUserDewBalance(userId: string): Promise<UserDewBalance> {
  return withDewBalanceLock(userId, () => readOrMigrateDewBalanceUnlocked(userId));
}

export function creditPaidDew(userId: string, amount: number): Promise<UserDewBalance> {
  const safeAdd = Math.max(0, Number(amount || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeAdd <= 0) return cur;
    return persistDewBalanceUnlocked(userId, cur.paidDew + safeAdd, cur.seasonalDew, season, cur.currencyCode, true);
  });
}

export function creditSeasonalDew(userId: string, amount: number): Promise<UserDewBalance> {
  const safeAdd = Math.max(0, Number(amount || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeAdd <= 0) return cur;
    return persistDewBalanceUnlocked(userId, cur.paidDew, cur.seasonalDew + safeAdd, season, cur.currencyCode, false);
  });
}

export function spendShopDew(
  userId: string,
  cost: number,
): Promise<{ ok: boolean; balance: UserDewBalance; seasonalUsed: number; paidUsed: number }> {
  const safeCost = roundDew(Number(cost || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeCost <= 0 || cur.dew < safeCost) {
      return { ok: false, balance: cur, seasonalUsed: 0, paidUsed: 0 };
    }
    const seasonalUsed = roundDew(Math.min(cur.seasonalDew, safeCost));
    const paidUsed = roundDew(safeCost - seasonalUsed);
    const nextBalance = await persistDewBalanceUnlocked(
      userId,
      cur.paidDew - paidUsed,
      cur.seasonalDew - seasonalUsed,
      season,
      cur.currencyCode,
      paidUsed > 0,
    );
    return { ok: true, balance: nextBalance, seasonalUsed, paidUsed };
  });
}

export function spendPaidDew(
  userId: string,
  cost: number,
): Promise<{ ok: boolean; balance: UserDewBalance; seasonalDewOnly: boolean }> {
  const safeCost = roundDew(Number(cost || 0));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    if (safeCost <= 0 || cur.paidDew < safeCost) {
      return { ok: false, balance: cur, seasonalDewOnly: cur.seasonalDew > 0 && cur.paidDew < safeCost };
    }
    const nextBalance = await persistDewBalanceUnlocked(
      userId,
      cur.paidDew - safeCost,
      cur.seasonalDew,
      season,
      cur.currencyCode,
      true,
    );
    return { ok: true, balance: nextBalance, seasonalDewOnly: false };
  });
}

export function setPaidDewFromWalletSeconds(
  userId: string,
  dewBalanceSeconds: number,
): Promise<UserDewBalance> {
  const nextPaid = roundDew(Math.max(0, Number(dewBalanceSeconds || 0) / 60));
  return withDewBalanceLock(userId, async () => {
    const season = getCurrentDewSeason();
    const cur = await readOrMigrateDewBalanceUnlocked(userId);
    return persistDewBalanceUnlocked(userId, nextPaid, cur.seasonalDew, season, cur.currencyCode, false);
  });
}

export async function creditSubscriptionDewBonus(
  targetUserId: string,
  planId: string,
  orderId: string
): Promise<{ dewGranted: number; newBalance?: UserDewBalance }> {
  const bonus = PLAN_DEW_REWARDS[planId] || 0;
  if (!bonus || !targetUserId || targetUserId === 'me' || targetUserId === 'default-user') {
    return { dewGranted: 0 };
  }

  const idempKey = `mayar_dew_credited_${orderId}`;
  const alreadyCredited = await kvGet<{ dewGranted?: number } | null>(idempKey, null);
  if (alreadyCredited) {
    const existingBal = await loadUserDewBalance(targetUserId);
    return {
      dewGranted: alreadyCredited.dewGranted || 0,
      newBalance: existingBal,
    };
  }

  const newBalance = await creditPaidDew(targetUserId, bonus);
  await kvSet(idempKey, { dewGranted: bonus, planId, creditedAt: new Date().toISOString() });
  return { dewGranted: bonus, newBalance };
}
