import { listFamilyLinksForUser } from './family.links';
import { ensureFamilyProfile } from './family.profile';
import { computeActiveRestrictionsForTeen, getTeenMonthlySpendIdr, getTodayScreenTimeMinutes } from './family.screen-time';
import { ResolvedUserSummary } from '../../domain/entities/family.types';
import { resolveUserSummaryById } from './family.utils';

export async function formatFamilyStateForUser(userId: string) {
  const profile = await ensureFamilyProfile(userId);
  const rawLinks = await listFamilyLinksForUser(userId);
  const restrictions = await computeActiveRestrictionsForTeen(userId);

  const partnerIds = Array.from(
    new Set(rawLinks.map((l) => (l.guardianId === userId ? l.teenId : l.guardianId))),
  );
  const partnerMap = new Map<string, ResolvedUserSummary>();
  await Promise.all(
    partnerIds.map(async (pid) => {
      partnerMap.set(pid, await resolveUserSummaryById(pid));
    }),
  );

  const teens: any[] = [];
  const guardians: any[] = [];
  const pendingIncoming: any[] = [];
  const pendingOutgoing: any[] = [];
  const connections: any[] = [];

  for (const link of rawLinks) {
    const amGuardian = link.guardianId === userId;
    const partnerId = amGuardian ? link.teenId : link.guardianId;
    const partner = partnerMap.get(partnerId) || {
      id: partnerId,
      name: partnerId,
      username: partnerId,
      avatarUrl: null,
      email: null,
    };
    const pairedDateLabel = link.pairedAt
      ? new Date(link.pairedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : new Date(link.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

    if (link.status === 'active') {
      const monthlySpentIdr = amGuardian ? await getTeenMonthlySpendIdr(link.teenId) : restrictions.spendingCap.monthlySpentIdr;
      const usedMinutesToday = amGuardian
        ? await getTodayScreenTimeMinutes(link.teenId, link.screenTime.timezone)
        : restrictions.usedMinutesToday;

      const entry = {
        id: link.id,
        targetUserId: partner.id,
        name: partner.name,
        username: partner.username,
        avatarUrl: partner.avatarUrl,
        role: amGuardian ? ('teen' as const) : ('guardian' as const),
        pairedAt: pairedDateLabel,
        pairedAtIso: link.pairedAt || link.createdAt,
        screenTime: link.screenTime,
        spendingCap: link.spendingCap,
        safeguards: link.safeguards,
        monthlySpentIdr,
        usedMinutesToday,
      };
      connections.push(entry);
      if (amGuardian) {
        teens.push(entry);
      } else {
        guardians.push(entry);
      }
    } else if (link.status === 'pending') {
      const pendingEntry = {
        id: link.id,
        partnerId: partner.id,
        name: partner.name,
        username: partner.username,
        avatarUrl: partner.avatarUrl,
        requestedRole: amGuardian ? ('teen' as const) : ('guardian' as const),
        initiatedByMe: link.initiatedBy === userId,
        createdAt: link.createdAt,
      };
      if (link.initiatedBy === userId) {
        pendingOutgoing.push(pendingEntry);
      } else {
        pendingIncoming.push(pendingEntry);
      }
    }
  }

  return {
    myInviteCode: profile.inviteCode,
    familyTabEnabled: profile.familyTabEnabled,
    familyEmailsEnabled: profile.familyEmailsEnabled,
    lastDigestSentAt: profile.lastDigestSentAt,
    teens,
    guardians,
    connections,
    pendingIncoming,
    pendingOutgoing,
    activeRestrictions: restrictions,
  };
}
