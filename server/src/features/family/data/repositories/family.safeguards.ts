import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { listFamilyLinksForUser } from './family.links';
import { ensureFamilyTables, pushFamilyNotification } from './family.profile';
import { computeActiveRestrictionsForTeen } from './family.screen-time';
import { resolveUserSummaryById } from './family.utils';

export async function clampUserSettingsWithFamilySafeguards(userId: string, settings: any): Promise<any> {
  if (!userId || userId === 'default-user' || userId === 'me') return settings;
  const restrictions = await computeActiveRestrictionsForTeen(userId);
  if (!restrictions.isSupervised) return settings;

  const sg = restrictions.enforcedSafeguards;
  const out = settings && typeof settings === 'object' ? { ...settings } : {};
  const perms = out.permissions && typeof out.permissions === 'object' ? { ...out.permissions } : {};
  const filters = perms.contentFilterSettings && typeof perms.contentFilterSettings === 'object'
    ? { ...perms.contentFilterSettings }
    : {};

  if (sg.lockSensitiveFilters || sg.blockMatureMedia) {
    const targetMode = sg.blockMatureMedia ? 'block' : 'blur';
    const cur = filters.mature || {};
    filters.mature = {
      friends: cur.friends === 'show' || sg.blockMatureMedia ? targetMode : cur.friends || targetMode,
      others: cur.others === 'show' || sg.blockMatureMedia ? targetMode : cur.others || targetMode,
      server: cur.server === 'show' || sg.blockMatureMedia ? targetMode : cur.server || targetMode,
    };
  }
  if (sg.lockSensitiveFilters || sg.blockGraphicMedia) {
    const targetMode = sg.blockGraphicMedia ? 'block' : 'blur';
    const cur = filters.graphic || {};
    filters.graphic = {
      friends: cur.friends === 'show' || sg.blockGraphicMedia ? targetMode : cur.friends || targetMode,
      others: cur.others === 'show' || sg.blockGraphicMedia ? targetMode : cur.others || targetMode,
      server: cur.server === 'show' || sg.blockGraphicMedia ? targetMode : cur.server || targetMode,
    };
  }

  if (sg.restrictDmsToFriendsOnly) {
    perms.allowDmsFromServerMembers = false;
    perms.spamFilterOption = 'non-friends';
    if (perms.colonyDmOverrides && typeof perms.colonyDmOverrides === 'object') {
      const clampedOverrides: Record<string, boolean> = {};
      for (const hubId of Object.keys(perms.colonyDmOverrides)) {
        clampedOverrides[hubId] = false;
      }
      perms.colonyDmOverrides = clampedOverrides;
    }
    if (out.privacy && typeof out.privacy === 'object') {
      out.privacy = { ...out.privacy, allowDmsFromServerMembers: false };
    }
  }

  if (sg.restrictFriendRequests) {
    perms.allowFriendRequestsFrom = {
      ...(perms.allowFriendRequestsFrom || {}),
      everyone: false,
    };
    if (out.privacy && typeof out.privacy === 'object') {
      out.privacy = {
        ...out.privacy,
        allowFriendRequestsFrom: {
          ...(out.privacy.allowFriendRequestsFrom || {}),
          everyone: false,
        },
      };
    }
  }

  if (sg.blockAgeRestrictedCommands) {
    perms.allowAgeRestrictedCommands = false;
    perms.allowAgeRestrictedIos = false;
  }

  perms.contentFilterSettings = filters;
  out.permissions = perms;
  return out;
}

export async function syncGuardianSafeguardsToTeenSettings(teenId: string): Promise<void> {
  const restrictions = await computeActiveRestrictionsForTeen(teenId);
  if (!restrictions.isSupervised) return;

  const dbReady = await ensureFamilyTables();
  let existing: any = {};
  if (dbReady) {
    try {
      const rows = await dbQuery<any>('SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1', [teenId]);
      if (rows?.[0]?.settings) {
        existing = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
      }
      const next = await clampUserSettingsWithFamilySafeguards(teenId, existing);
      await dbQuery(
        `INSERT INTO anticeil_user_settings (user_id, settings, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET settings = $2::jsonb, updated_at = NOW()`,
        [teenId, JSON.stringify(next)],
      );
      return;
    } catch {}
  }

  const kvExisting = await kvGet<any>(`user_settings_kv_${teenId}`, {});
  const nextKv = await clampUserSettingsWithFamilySafeguards(teenId, kvExisting);
  await kvSet(`user_settings_kv_${teenId}`, nextKv);
}

export async function checkFamilySpendingCap(
  userId: string,
  amountIdr: number,
  options?: { isSubscription?: boolean },
): Promise<{
  allowed: boolean;
  capIdr?: number;
  spentIdr?: number;
  remainingIdr?: number;
  message?: string;
}> {
  if (!userId || userId === 'default-user' || options?.isSubscription) {
    return { allowed: true };
  }

  const restrictions = await computeActiveRestrictionsForTeen(userId);
  const cap = restrictions.spendingCap;
  if (!cap.enabled || cap.monthlyCapIdr === null) {
    return { allowed: true };
  }

  const nextTotal = cap.monthlySpentIdr + Math.max(0, Number(amountIdr || 0));
  if (nextTotal > cap.monthlyCapIdr) {
    const remaining = Math.max(0, cap.monthlyCapIdr - cap.monthlySpentIdr);
    return {
      allowed: false,
      capIdr: cap.monthlyCapIdr,
      spentIdr: cap.monthlySpentIdr,
      remainingIdr: remaining,
      message: `Pembelian melebihi Batas Pengeluaran Bulanan Family Center (Rp ${cap.monthlyCapIdr.toLocaleString('id-ID')}). Sisa kuota bulan ini: Rp ${remaining.toLocaleString('id-ID')}.`,
    };
  }

  return {
    allowed: true,
    capIdr: cap.monthlyCapIdr,
    spentIdr: cap.monthlySpentIdr,
    remainingIdr: cap.remainingCapIdr ?? undefined,
  };
}

export async function notifyGuardiansOfTeenPurchase(
  io: any,
  teenId: string,
  itemName: string,
  amountLabel: string,
): Promise<void> {
  if (!teenId || teenId === 'default-user') return;
  const links = (await listFamilyLinksForUser(teenId)).filter(
    (l) => l.status === 'active' && l.teenId === teenId && l.spendingCap.alertGuardianOnPurchase,
  );
  if (links.length === 0) return;

  const teenProfile = await resolveUserSummaryById(teenId);
  for (const link of links) {
    await pushFamilyNotification(io, {
      userId: link.guardianId,
      actorId: teenId,
      actorName: teenProfile.name,
      actorAvatar: teenProfile.avatarUrl,
      type: 'family_purchase_alert',
      title: 'Notifikasi Pembelian Remaja',
      summary: `${teenProfile.name} melakukan pembelian "${itemName}" (${amountLabel}).`,
    });
  }
}
