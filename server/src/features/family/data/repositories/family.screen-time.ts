import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { listFamilyLinksForUser } from './family.links';
import { SETTLED_STATUSES } from './family.shared';
import { ActiveTeenRestrictions, DEFAULT_SAFEGUARDS, FamilySafeguardsConfig } from '../../domain/entities/family.types';
import { getDatePartsInTimezone, resolveUserSummaryById } from './family.utils';
import { isTimeInBedtimeWindow } from '../../domain/usecases/is-time-in-bedtime-window';

export async function getTeenMonthlySpendIdr(teenId: string): Promise<number> {
  let dbSum = 0;
  try {
    const rows = await dbQuery<{ total: string | number }>(
      `SELECT COALESCE(SUM(amount), 0)::bigint AS total
       FROM anticeil_billing_transactions
       WHERE user_id = $1
         AND LOWER(status) = ANY($2::text[])
         AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())
         AND (
           LOWER(plan_id) LIKE 'shop_%'
           OR id LIKE 'AC-SHP-%'
           OR id LIKE 'AC-GFT-%'
           OR LOWER(plan_id) = 'colony_boost'
           OR id LIKE 'AC-BST-%'
         )`,
      [teenId, SETTLED_STATUSES],
    );
    dbSum = Number(rows?.[0]?.total || 0);
  } catch {}

  if (dbSum > 0) return dbSum;

  try {
    const txKv = await kvGet<any[]>(`billing_transactions_${teenId}`, []);
    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const kvSum = (Array.isArray(txKv) ? txKv : []).reduce((acc, tx) => {
      const created = String(tx?.createdAt || tx?.created_at || '');
      const status = String(tx?.status || '').toLowerCase();
      const pid = String(tx?.planId || tx?.plan_id || '').toLowerCase();
      const tid = String(tx?.id || '');
      const isNonSub =
        pid.startsWith('shop_') || tid.includes('-SHP-') || tid.includes('-GFT-') || pid === 'colony_boost' || tid.includes('-BST-');
      if (created.startsWith(ym) && SETTLED_STATUSES.includes(status) && isNonSub) {
        return acc + Number(tx?.amount || 0);
      }
      return acc;
    }, 0);
    return Math.max(dbSum, kvSum);
  } catch {
    return dbSum;
  }
}

export async function getTodayScreenTimeMinutes(teenId: string, timezone = 'Asia/Jakarta'): Promise<number> {
  const { dayKey } = getDatePartsInTimezone(new Date(), timezone);
  const val = await kvGet<number>(`family_screentime_usage_${teenId}_${dayKey}`, 0);
  return Math.max(0, Number(val || 0));
}

export async function incrementTodayScreenTimeMinutes(teenId: string, deltaMinutes = 1): Promise<ActiveTeenRestrictions> {
  const restrictions = await computeActiveRestrictionsForTeen(teenId);
  const links = (await listFamilyLinksForUser(teenId)).filter((l) => l.status === 'active' && l.teenId === teenId);
  const tz = links[0]?.screenTime?.timezone || 'Asia/Jakarta';
  const { dayKey } = getDatePartsInTimezone(new Date(), tz);
  const key = `family_screentime_usage_${teenId}_${dayKey}`;
  const current = await kvGet<number>(key, 0);
  if (!restrictions.isScreenTimeBlocked && deltaMinutes > 0 && deltaMinutes <= 10) {
    await kvSet(key, Math.min(1440, Number(current || 0) + deltaMinutes));
  }
  return computeActiveRestrictionsForTeen(teenId);
}

export async function computeActiveRestrictionsForTeen(teenId: string): Promise<ActiveTeenRestrictions> {
  const links = (await listFamilyLinksForUser(teenId)).filter(
    (l) => l.status === 'active' && l.teenId === teenId,
  );

  const mergedSafeguards: FamilySafeguardsConfig = { ...DEFAULT_SAFEGUARDS };
  let isScreenTimeBlocked = false;
  let screenTimeReason: string | null = null;
  let screenTimeUnlockLabel: string | null = null;
  let strictestDailyLimit: number | null = null;
  let strictestBedtime: { start: string; end: string } | null = null;
  let blockedByGuardianId: string | null = null;
  let usedMinutesToday = 0;

  let hasSpendingCap = false;
  let minMonthlyCap: number | null = null;

  for (const link of links) {
    const sg = link.safeguards;
    if (sg.lockSensitiveFilters) mergedSafeguards.lockSensitiveFilters = true;
    if (sg.blockMatureMedia) mergedSafeguards.blockMatureMedia = true;
    if (sg.blockGraphicMedia) mergedSafeguards.blockGraphicMedia = true;
    if (sg.restrictDmsToFriendsOnly) mergedSafeguards.restrictDmsToFriendsOnly = true;
    if (sg.restrictFriendRequests) mergedSafeguards.restrictFriendRequests = true;
    if (sg.blockAgeRestrictedCommands) mergedSafeguards.blockAgeRestrictedCommands = true;
    if (sg.blockNsfwColonies) mergedSafeguards.blockNsfwColonies = true;

    if (link.spendingCap.enabled) {
      hasSpendingCap = true;
      minMonthlyCap = minMonthlyCap === null
        ? link.spendingCap.monthlyCapIdr
        : Math.min(minMonthlyCap, link.spendingCap.monthlyCapIdr);
    }

    if (link.screenTime.enabled) {
      const st = link.screenTime;
      const nowParts = getDatePartsInTimezone(new Date(), st.timezone);
      const minsUsed = await getTodayScreenTimeMinutes(teenId, st.timezone);
      usedMinutesToday = Math.max(usedMinutesToday, minsUsed);
      strictestDailyLimit = strictestDailyLimit === null ? st.dailyLimitMinutes : Math.min(strictestDailyLimit, st.dailyLimitMinutes);

      if (st.allowedDays.length > 0 && !st.allowedDays.includes(nowParts.weekday)) {
        isScreenTimeBlocked = true;
        screenTimeReason = 'Akses Anticeil dinonaktifkan pada hari ini sesuai jadwal Family Center Wali.';
        screenTimeUnlockLabel = 'Hari aktif berikutnya sesuai jadwal';
        blockedByGuardianId = link.guardianId;
      } else if (st.bedtimeEnabled && isTimeInBedtimeWindow(nowParts.hhmm, st.bedtimeStart, st.bedtimeEnd)) {
        isScreenTimeBlocked = true;
        strictestBedtime = { start: st.bedtimeStart, end: st.bedtimeEnd };
        screenTimeReason = `Waktu istirahat aktif (${st.bedtimeStart} – ${st.bedtimeEnd}).`;
        screenTimeUnlockLabel = `Dibuka kembali pukul ${st.bedtimeEnd}`;
        blockedByGuardianId = link.guardianId;
      } else if (minsUsed >= st.dailyLimitMinutes) {
        isScreenTimeBlocked = true;
        screenTimeReason = `Batas waktu layar harian (${st.dailyLimitMinutes} menit/hari) telah tercapai.`;
        screenTimeUnlockLabel = 'Di-reset besok pukul 00:00';
        blockedByGuardianId = link.guardianId;
      }
    }
  }

  const monthlySpentIdr = await getTeenMonthlySpendIdr(teenId);
  const remainingCapIdr =
    hasSpendingCap && minMonthlyCap !== null ? Math.max(0, minMonthlyCap - monthlySpentIdr) : null;
  const blockedByGuardianName = blockedByGuardianId
    ? (await resolveUserSummaryById(blockedByGuardianId)).name
    : null;

  return {
    isSupervised: links.length > 0,
    guardianCount: links.length,
    isScreenTimeBlocked,
    screenTimeReason,
    screenTimeUnlockLabel,
    usedMinutesToday,
    dailyLimitMinutes: strictestDailyLimit,
    bedtimeRange: strictestBedtime,
    blockedByGuardianName,
    spendingCap: {
      enabled: hasSpendingCap,
      monthlyCapIdr: minMonthlyCap,
      monthlySpentIdr,
      remainingCapIdr,
    },
    enforcedSafeguards: mergedSafeguards,
  };
}
