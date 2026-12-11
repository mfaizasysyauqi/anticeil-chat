import { listFamilyLinksForUser } from './family.links';
import { ensureFamilyTables } from './family.profile';
import { computeActiveRestrictionsForTeen } from './family.screen-time';
import { resolveUserSummaryById } from './family.utils';
import { loadCallStats, loadColonies, loadMessagedPeers, loadNewFriends } from './family.reports.activity.social';
import { loadGiftsReceived, loadPurchases, loadSharedReports } from './family.reports.activity.records';

export async function getFamilyMemberActivity(opts: {
  callerId: string;
  targetMemberId: string;
  days?: number;
}) {
  const { callerId, targetMemberId } = opts;
  const days = Math.min(30, Math.max(1, Number(opts.days || 7)));

  if (callerId !== targetMemberId) {
    const links = await listFamilyLinksForUser(callerId);
    const allowed = links.some(
      (l) => l.status === 'active' && l.guardianId === callerId && l.teenId === targetMemberId,
    );
    if (!allowed) {
      return { ok: false as const, status: 403, error: 'Anda tidak memiliki izin melihat ringkasan aktivitas akun ini.' };
    }
  }

  await ensureFamilyTables();
  const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();
  const targetUser = await resolveUserSummaryById(targetMemberId);
  const targetLinks = await listFamilyLinksForUser(targetMemberId);
  const isGuardianViewing = callerId !== targetMemberId;
  const matchedLink = isGuardianViewing
    ? targetLinks.find((l) => l.status === 'active' && l.guardianId === callerId && l.teenId === targetMemberId)
    : targetLinks.find((l) => l.status === 'active' && l.teenId === targetMemberId);

  const newFriends = await loadNewFriends(targetMemberId, sinceIso);
  const colonies = await loadColonies(targetMemberId, sinceIso);
  const peerMap = await loadMessagedPeers(targetMemberId, sinceIso);
  const { totalCallsCount, dmVoiceMinutes, colonyVoiceMinutes } = await loadCallStats(targetMemberId, sinceIso, peerMap);
  const purchases = await loadPurchases(targetMemberId, sinceIso);
  const giftsReceived = await loadGiftsReceived(targetMemberId, sinceIso);
  const sharedReports = await loadSharedReports(targetMemberId, sinceIso);

  const messagedOrCalled = Array.from(peerMap.values()).sort((a, b) =>
    b.lastInteractionAt > a.lastInteractionAt ? 1 : -1,
  );
  const restrictions = await computeActiveRestrictionsForTeen(targetMemberId);
  const totalSpentIdr = purchases
    .filter((p) => p.currency === 'IDR')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return {
    ok: true as const,
    member: targetUser,
    days,
    sinceIso,
    isGuardianView: isGuardianViewing,
    transparentNotice:
      'Ringkasan aktivitas ini ditampilkan identik antara Wali dan Remaja. Isi pesan teks, rekaman suara, dan panggilan tidak pernah ditampilkan.',
    controls: matchedLink
      ? {
          linkId: matchedLink.id,
          screenTime: matchedLink.screenTime,
          spendingCap: matchedLink.spendingCap,
          safeguards: matchedLink.safeguards,
        }
      : null,
    activeRestrictions: restrictions,
    totals: {
      newFriendsCount: newFriends.length,
      activeColoniesCount: colonies.length,
      messagedOrCalledCount: messagedOrCalled.length,
      voiceVideoMinutes: dmVoiceMinutes + colonyVoiceMinutes,
      dmVoiceMinutes,
      colonyVoiceMinutes,
      totalCallsCount,
      totalPurchasesCount: purchases.length,
      totalSpentIdr,
      monthlySpentIdr: restrictions.spendingCap.monthlySpentIdr,
      giftsReceivedCount: giftsReceived.length,
      sharedReportsCount: sharedReports.length,
    },
    newFriends,
    colonies,
    messagedOrCalled,
    purchases,
    giftsReceived,
    sharedReports,
  };
}
