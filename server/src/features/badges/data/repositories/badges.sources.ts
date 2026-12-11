import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureBillingTables, getSubscriptionPlanMeta, loadUserDewBalance } from '../../../billing/data/repositories/order.service';
import { diffMonthsAndParts } from './badges.utils';

export async function fetchUserAccountMeta(userId: string): Promise<{
  createdAt: string | null;
  username: string | null;
  email: string | null;
  platformRole: string | null;
  verified: boolean;
}> {
  try {
    const rows = await dbQuery<any>(
      `SELECT u.created, u."platformRole", ui.email, ui.username, ui.verified
       FROM "user" u
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE u.id = $1 OR ui.id = $1
       ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [userId]
    );
    if (rows[0]) {
      return {
        createdAt: rows[0].created ? new Date(rows[0].created).toISOString() : null,
        username: typeof rows[0].username === 'string' && rows[0].username.trim() ? rows[0].username.trim() : null,
        email: rows[0].email || null,
        platformRole: rows[0].platformRole || null,
        verified: Boolean(rows[0].verified),
      };
    }
  } catch (err: any) {
    if (err?.code === '42703') {
      try {
        const rows = await dbQuery<any>(
          `SELECT u.created, u."platformRole", ui.email, ui.verified
           FROM "user" u
           LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE u.id = $1 OR ui.id = $1
           ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
           LIMIT 1`,
          [userId]
        );
        if (rows[0]) {
          return {
            createdAt: rows[0].created ? new Date(rows[0].created).toISOString() : null,
            username: null,
            email: rows[0].email || null,
            platformRole: rows[0].platformRole || null,
            verified: Boolean(rows[0].verified),
          };
        }
      } catch {}
    }
  }

  try {
    const pRows = await dbQuery<any>(
      'SELECT created_at FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    if (pRows[0]?.created_at) {
      return {
        createdAt: new Date(pRows[0].created_at).toISOString(),
        username: null,
        email: null,
        platformRole: null,
        verified: false,
      };
    }
  } catch {}

  return {
    createdAt: null,
    username: null,
    email: null,
    platformRole: null,
    verified: false,
  };
}

export async function fetchSubscriptionSummary(userId: string): Promise<{
  isEntitled: boolean;
  planId: string;
  months: number;
  firstSubscribedAt: string | null;
}> {
  await ensureBillingTables();
  let subRow: any = null;
  let settledCountMonths = 0;
  let earliestAt: string | null = null;

  try {
    const subRows = await dbQuery<any>(
      'SELECT plan_id, status, billing_cycle, renews_at, created_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1',
      [userId]
    );
    subRow = subRows[0] || null;
  } catch {
    subRow = await kvGet<any>(`user_subscription_${userId}`, null);
  }

  try {
    const txRows = await dbQuery<any>(
      `SELECT plan_id, description, created_at
       FROM anticeil_billing_transactions
       WHERE user_id = $1 AND status = 'settlement'
       ORDER BY created_at ASC`,
      [userId]
    );
    for (const tx of txRows) {
      const pid = String(tx.plan_id || '').toLowerCase();
      if (
        pid.includes('nectar') ||
        pid.includes('pollen') ||
        pid.includes('royal')
      ) {
        const isYear = pid.includes('1y') || String(tx.description || '').toLowerCase().includes('tahun');
        settledCountMonths += isYear ? 12 : 1;
        if (!earliestAt && tx.created_at) {
          earliestAt = new Date(tx.created_at).toISOString();
        }
      }
    }
  } catch {}

  const status = String(subRow?.status || '').toLowerCase();
  const renewsAt = subRow?.renews_at ?? subRow?.renewsAt;
  const renewMs = renewsAt ? new Date(renewsAt).getTime() : NaN;
  const planMeta = getSubscriptionPlanMeta(subRow?.plan_id ?? subRow?.planId);
  const entitled =
    planMeta.planId !== 'free' &&
    (status === 'active' || (status === 'canceled' && !Number.isNaN(renewMs) && renewMs > Date.now()));

  if (!earliestAt && entitled && (subRow?.created_at || subRow?.createdAt)) {
    earliestAt = new Date(subRow.created_at || subRow.createdAt).toISOString();
  }

  const elapsedMonths = earliestAt ? diffMonthsAndParts(earliestAt).totalMonths : 0;
  const months = entitled ? elapsedMonths : 0;

  return {
    isEntitled: entitled,
    planId: entitled ? planMeta.planId : 'free',
    months,
    firstSubscribedAt: earliestAt,
  };
}

export async function fetchBoostSummary(userId: string): Promise<{
  activeCount: number;
  months: number;
  firstBoostAt: string | null;
}> {
  let activeCount = 0;
  let totalBoostDays = 0;
  let earliestAt: string | null = null;

  try {
    const rows = await dbQuery<any>(
      `SELECT boost_count, started_at, expires_at, expired_at, status
       FROM anticeil_community_boosters
       WHERE user_id = $1
       ORDER BY started_at ASC`,
      [userId]
    );
    const nowMs = Date.now();
    for (const r of rows) {
      const startMs = r.started_at ? new Date(r.started_at).getTime() : nowMs;
      if (!earliestAt && r.started_at) {
        earliestAt = new Date(r.started_at).toISOString();
      }
      const isActive =
        String(r.status || 'active') === 'active' &&
        (!r.expires_at || new Date(r.expires_at).getTime() > nowMs);
      const count = Math.max(1, Number(r.boost_count) || 1);
      if (isActive) {
        activeCount += count;
      }
      const endMs = isActive
        ? nowMs
        : r.expired_at
        ? new Date(r.expired_at).getTime()
        : r.expires_at
        ? Math.min(nowMs, new Date(r.expires_at).getTime())
        : nowMs;
      const elapsedDays = Math.max(0, (endMs - startMs) / (1000 * 60 * 60 * 24));
      totalBoostDays += elapsedDays;
    }
  } catch {}

  const computedMonths = Math.floor(totalBoostDays / 30);
  const effectiveMonths = activeCount > 0 ? Math.max(1, computedMonths) : computedMonths;

  return {
    activeCount,
    months: effectiveMonths,
    firstBoostAt: earliestAt,
  };
}

export async function fetchGiftsSummary(userId: string): Promise<{
  sentCount: number;
  firstGiftAt: string | null;
}> {
  try {
    const rows = await dbQuery<any>(
      `SELECT created_at FROM anticeil_gifts WHERE sender_user_id = $1 ORDER BY created_at ASC`,
      [userId]
    );
    return {
      sentCount: rows.length,
      firstGiftAt: rows[0]?.created_at ? new Date(rows[0].created_at).toISOString() : null,
    };
  } catch {
    return { sentCount: 0, firstGiftAt: null };
  }
}
