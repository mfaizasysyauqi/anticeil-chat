import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';
import { listFamilyLinksForUser } from './family.links';
import { ensureFamilyTables, pushFamilyNotification } from './family.profile';
import { computeActiveRestrictionsForTeen } from './family.screen-time';
import { SETTLED_STATUSES } from './family.shared';
import { FamilySharedReport } from './family.types';
import { nowIsoFallback, parseDurationToSeconds, resolveUserSummaryById } from './family.utils';

export async function createSharedSafetyReport(opts: {
  teenId: string;
  category: string;
  targetSummary: string;
  reason: string;
  shareWithGuardian: boolean;
  io?: any;
}): Promise<FamilySharedReport> {
  const dbReady = await ensureFamilyTables();
  const report: FamilySharedReport = {
    id: `frep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    reporterTeenId: opts.teenId,
    category: String(opts.category || 'other').slice(0, 64),
    targetSummary: String(opts.targetSummary || '').trim().slice(0, 256),
    reason: String(opts.reason || '').trim().slice(0, 1000),
    shareWithGuardian: Boolean(opts.shareWithGuardian),
    status: 'submitted',
    createdAt: new Date().toISOString(),
  };

  if (dbReady) {
    try {
      await dbQuery(
        `INSERT INTO anticeil_family_shared_reports
          (id, reporter_teen_id, category, target_summary, reason, share_with_guardian, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          report.id,
          report.reporterTeenId,
          report.category,
          report.targetSummary,
          report.reason,
          report.shareWithGuardian,
          report.status,
        ],
      );
    } catch {}
  } else {
    const existing = await kvGet<FamilySharedReport[]>(`family_reports_kv_${opts.teenId}`, []);
    await kvSet(`family_reports_kv_${opts.teenId}`, [report, ...(Array.isArray(existing) ? existing : [])]);
  }

  if (report.shareWithGuardian) {
    const teenInfo = await resolveUserSummaryById(opts.teenId);
    const links = (await listFamilyLinksForUser(opts.teenId)).filter(
      (l) => l.status === 'active' && l.teenId === opts.teenId,
    );
    for (const l of links) {
      await pushFamilyNotification(opts.io, {
        userId: l.guardianId,
        actorId: opts.teenId,
        actorName: teenInfo.name,
        actorAvatar: teenInfo.avatarUrl,
        type: 'family_safety_report_shared',
        title: 'Laporan Keamanan Dibagikan Remaja',
        summary: `${teenInfo.name} membagikan laporan (${report.category}): ${report.targetSummary}`,
      });
    }
  }

  return report;
}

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

  let newFriends: any[] = [];
  let colonies: any[] = [];
  const peerMap = new Map<string, any>();
  let totalCallsCount = 0;
  let dmVoiceMinutes = 0;
  let colonyVoiceMinutes = 0;
  let purchases: any[] = [];
  let giftsReceived: any[] = [];
  let sharedReports: FamilySharedReport[] = [];

  // 1. New Friends (last N days)
  try {
    const fRows = await dbQuery<any>(
      `SELECT friend_id, friend_name, friend_username, friend_avatar, created_at
       FROM anticeil_friends
       WHERE user_id = $1 AND created_at >= $2::timestamptz
       ORDER BY created_at DESC LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    newFriends = fRows.map((r) => ({
      id: r.friend_id,
      name: r.friend_name,
      username: r.friend_username || r.friend_id,
      avatarUrl: r.friend_avatar || null,
      addedAt: r.created_at ? new Date(r.created_at).toISOString() : nowIsoFallback(),
    }));
  } catch {
    const kvF = await kvGet<any[]>(`community_friends_${targetMemberId}`, []);
    newFriends = (Array.isArray(kvF) ? kvF : [])
      .filter((f) => !f.createdAt || f.createdAt >= sinceIso)
      .slice(0, 30)
      .map((f) => ({
        id: f.friendId || f.id,
        name: f.friendName || f.name || f.id,
        username: f.friendUsername || f.username || f.friendId || f.id,
        avatarUrl: f.friendAvatar || f.avatar || null,
        addedAt: f.createdAt || sinceIso,
      }));
  }

  // 2. Colonies Joined / Active
  try {
    const cRows = await dbQuery<any>(
      `SELECT h.id, h.name, h.icon_url, h.color, h.initials, m.joined_at,
              (SELECT COUNT(*)::int FROM anticeil_community_members cm WHERE cm.hub_id = h.id) AS members_count,
              (SELECT COUNT(*)::int FROM anticeil_community_messages msg
               INNER JOIN anticeil_community_channels ch ON ch.id = msg.channel_id
               WHERE ch.hub_id = h.id AND msg.sender_id = $1 AND msg.created_at >= $2::timestamptz) AS recent_messages
       FROM anticeil_community_members m
       INNER JOIN anticeil_community_hubs h ON h.id = m.hub_id
       WHERE m.user_id = $1 AND h.id != 'anticeil'
       ORDER BY recent_messages DESC, m.joined_at DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    colonies = cRows.map((r) => ({
      id: r.id,
      name: r.name,
      iconUrl: r.icon_url || null,
      color: r.color || null,
      initials: r.initials || String(r.name || 'C').slice(0, 2).toUpperCase(),
      membersCount: Number(r.members_count || 1),
      recentMessageCount: Number(r.recent_messages || 0),
      joinedAt: r.joined_at ? new Date(r.joined_at).toISOString() : null,
      isRecentJoin: Boolean(r.joined_at && new Date(r.joined_at).toISOString() >= sinceIso),
    }));
  } catch {
    const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
    const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
    colonies = (Array.isArray(kvHubs) ? kvHubs : [])
      .filter((h) => h?.id && h.id !== 'anticeil' && (h.ownerId === targetMemberId || kvMem?.[h.id]?.[targetMemberId]))
      .slice(0, 30)
      .map((h) => ({
        id: h.id,
        name: h.name || h.id,
        iconUrl: h.iconUrl || null,
        color: h.color || null,
        initials: h.initials || String(h.name || 'C').slice(0, 2).toUpperCase(),
        membersCount: Math.max(Object.keys(kvMem?.[h.id] || {}).length, 1),
        recentMessageCount: 0,
        joinedAt: h.createdAt || null,
        isRecentJoin: Boolean(h.createdAt && h.createdAt >= sinceIso),
      }));
  }

  // 3. Users Messaged or Called (STRICTLY metadata: ZERO message content queried!)
  try {
    const msgMetaRows = await dbQuery<any>(
      `SELECT channel_id, COUNT(*)::int AS msg_count, MAX(created_at) AS last_at
       FROM anticeil_community_messages
       WHERE sender_id = $1
         AND channel_id LIKE 'dm-%'
         AND created_at >= $2::timestamptz
       GROUP BY channel_id
       ORDER BY last_at DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );

    const peerIdsToResolve = new Set<string>();
    const channelEntries: Array<{ peerId: string; msgCount: number; lastAt: string }> = [];
    for (const row of msgMetaRows) {
      const chId = String(row.channel_id || '');
      const rest = chId.startsWith('dm-') ? chId.slice(3) : chId;
      // Extract the other participant id from dm-<idA>-<idB> when possible
      let peerId = rest;
      if (rest.includes(`${targetMemberId}-`)) {
        peerId = rest.replace(`${targetMemberId}-`, '');
      } else if (rest.endsWith(`-${targetMemberId}`)) {
        peerId = rest.slice(0, rest.length - targetMemberId.length - 1);
      } else {
        const parts = rest.split('-').filter(Boolean);
        peerId = parts.find((p) => p !== targetMemberId) || parts[0] || chId;
      }
      if (peerId && peerId !== targetMemberId) {
        peerIdsToResolve.add(peerId);
        channelEntries.push({
          peerId,
          msgCount: Number(row.msg_count || 0),
          lastAt: row.last_at ? new Date(row.last_at).toISOString() : sinceIso,
        });
      }
    }

    for (const ce of channelEntries) {
      const prev = peerMap.get(ce.peerId) || {
        peerId: ce.peerId,
        name: ce.peerId,
        username: ce.peerId,
        avatarUrl: null,
        messageCount: 0,
        callCount: 0,
        callMinutes: 0,
        lastInteractionAt: ce.lastAt,
      };
      prev.messageCount += ce.msgCount;
      if (ce.lastAt > prev.lastInteractionAt) prev.lastInteractionAt = ce.lastAt;
      peerMap.set(ce.peerId, prev);
    }

    await Promise.all(
      Array.from(peerIdsToResolve).map(async (pid) => {
        const u = await resolveUserSummaryById(pid);
        const cur = peerMap.get(pid);
        if (cur) {
          cur.name = u.name;
          cur.username = u.username;
          cur.avatarUrl = u.avatarUrl;
        }
      }),
    );
  } catch {}

  // 4. Call Logs + Voice/Video Minutes
  try {
    const callRows = await dbQuery<any>(
      `SELECT id, peer_id, peer_name, peer_avatar, duration, is_dm, is_video, colony_id, hub_name, COALESCE(timestamp, created_at) AS at
       FROM anticeil_call_logs
       WHERE user_id = $1 AND COALESCE(timestamp, created_at) >= $2::timestamptz
       ORDER BY COALESCE(timestamp, created_at) DESC
       LIMIT 100`,
      [targetMemberId, sinceIso],
    );
    totalCallsCount = callRows.length;
    for (const c of callRows) {
      const secs = parseDurationToSeconds(c.duration);
      const mins = secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0;
      if (c.is_dm === false || c.colony_id) {
        colonyVoiceMinutes += mins;
      } else {
        dmVoiceMinutes += mins;
      }
      const pid = String(c.peer_id || c.peer_name || '');
      if (pid && c.is_dm !== false) {
        const atIso = c.at ? new Date(c.at).toISOString() : sinceIso;
        const prev = peerMap.get(pid) || {
          peerId: pid,
          name: c.peer_name || pid,
          username: pid,
          avatarUrl: c.peer_avatar || null,
          messageCount: 0,
          callCount: 0,
          callMinutes: 0,
          lastInteractionAt: atIso,
        };
        prev.callCount += 1;
        prev.callMinutes += mins;
        if (!prev.avatarUrl && c.peer_avatar) prev.avatarUrl = c.peer_avatar;
        if (atIso > prev.lastInteractionAt) prev.lastInteractionAt = atIso;
        peerMap.set(pid, prev);
      }
    }
  } catch {
    const kvCalls = await kvGet<any[]>('colony_call_logs_kv', []);
    for (const c of Array.isArray(kvCalls) ? kvCalls : []) {
      if (c?.userId !== targetMemberId) continue;
      const atIso = c.timestamp || c.createdAt || sinceIso;
      if (atIso < sinceIso) continue;
      totalCallsCount += 1;
      const mins = c.duration ? Math.max(1, Math.round(parseDurationToSeconds(c.duration) / 60)) : 0;
      if (c.isDm === false || c.colonyId) colonyVoiceMinutes += mins;
      else dmVoiceMinutes += mins;
    }
  }

  // 5. Purchases (Billing + Shop Dew items in window)
  try {
    const txRows = await dbQuery<any>(
      `SELECT id, plan_id, description, amount, currency, status, payment_type, created_at
       FROM anticeil_billing_transactions
       WHERE user_id = $1
         AND LOWER(status) = ANY($2::text[])
         AND created_at >= $3::timestamptz
       ORDER BY created_at DESC
       LIMIT 50`,
      [targetMemberId, SETTLED_STATUSES, sinceIso],
    );
    for (const tx of txRows) {
      purchases.push({
        id: tx.id,
        title: tx.description,
        planId: tx.plan_id,
        amount: Number(tx.amount || 0),
        currency: tx.currency || 'IDR',
        isSubscription:
          !String(tx.plan_id || '').toLowerCase().startsWith('shop_') &&
          !String(tx.id || '').includes('-SHP-') &&
          !String(tx.id || '').includes('-GFT-') &&
          String(tx.plan_id || '').toLowerCase() !== 'colony_boost',
        purchasedAt: tx.created_at ? new Date(tx.created_at).toISOString() : sinceIso,
      });
    }
  } catch {}

  try {
    const txKv = await kvGet<any[]>(`billing_transactions_${targetMemberId}`, []);
    for (const tx of Array.isArray(txKv) ? txKv : []) {
      const pAt = tx?.createdAt ? new Date(tx.createdAt).toISOString() : null;
      const status = String(tx?.status || '').toLowerCase();
      if (pAt && pAt >= sinceIso && SETTLED_STATUSES.includes(status) && !purchases.some((p) => p.id === tx.id)) {
        purchases.push({
          id: tx.id,
          title: tx.description || tx.planId,
          planId: tx.planId,
          amount: Number(tx.amount || 0),
          currency: tx.currency || 'IDR',
          isSubscription:
            !String(tx.planId || '').toLowerCase().startsWith('shop_') &&
            !String(tx.id || '').includes('-SHP-') &&
            !String(tx.id || '').includes('-GFT-') &&
            String(tx.planId || '').toLowerCase() !== 'colony_boost',
          purchasedAt: pAt,
        });
      }
    }
  } catch {}

  try {
    const shopInv = await kvGet<any[]>(`community_shop_inventory_${targetMemberId}`, []);
    for (const item of Array.isArray(shopInv) ? shopInv : []) {
      const pAt = item?.purchasedAt ? new Date(item.purchasedAt).toISOString() : null;
      if (pAt && pAt >= sinceIso && !purchases.some((p) => p.id === item.transactionId)) {
        const isDew = Boolean(item.priceDew || item.priceOrbs) && !item.priceIdr;
        purchases.push({
          id: item.transactionId || item.id,
          title: item.name || item.id,
          planId: `shop_${item.id}`,
          amount: isDew ? Number(item.priceDew || item.priceOrbs || 0) : Number(item.priceIdr || 0),
          currency: isDew ? 'DEW' : 'IDR',
          isSubscription: false,
          purchasedAt: pAt,
        });
      }
    }
  } catch {}
  purchases.sort((a, b) => (b.purchasedAt > a.purchasedAt ? 1 : -1));

  // 6. Gifts Received (last N days)
  try {
    const giftRows = await dbQuery<any>(
      `SELECT g.id, g.type, g.title, g.sender_user_id, g.redeemed_at, g.created_at,
              ui."firstName", ui."lastName", u.username
       FROM anticeil_gifts g
       LEFT JOIN "user" u ON u.id = g.sender_user_id
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE g.recipient_user_id = $1
         AND COALESCE(g.redeemed_at, g.created_at) >= $2::timestamptz
       ORDER BY COALESCE(g.redeemed_at, g.created_at) DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    giftsReceived = giftRows.map((g) => ({
      id: g.id,
      title: g.title,
      type: g.type,
      senderName:
        [g.firstName, g.lastName].filter(Boolean).join(' ').trim() ||
        (g.username ? `@${g.username}` : 'Teman Anticeil'),
      receivedAt: (g.redeemed_at || g.created_at)
        ? new Date(g.redeemed_at || g.created_at).toISOString()
        : sinceIso,
    }));
  } catch {
    const kvGifts = await kvGet<any[]>(`billing_gifts_${targetMemberId}`, []);
    giftsReceived = (Array.isArray(kvGifts) ? kvGifts : [])
      .filter((g) => !g.createdAt || g.createdAt >= sinceIso)
      .slice(0, 30)
      .map((g) => ({
        id: g.id,
        title: g.title || g.name || 'Hadiah Anticeil',
        type: g.type || 'shop',
        senderName: g.senderName || 'Teman Anticeil',
        receivedAt: g.receivedAt || g.createdAt || sinceIso,
      }));
  }

  // 7. Shared Safety Reports
  try {
    const repRows = await dbQuery<any>(
      `SELECT * FROM anticeil_family_shared_reports
       WHERE reporter_teen_id = $1 AND share_with_guardian = TRUE AND created_at >= $2::timestamptz
       ORDER BY created_at DESC LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    sharedReports = repRows.map((r) => ({
      id: r.id,
      reporterTeenId: r.reporter_teen_id,
      category: r.category,
      targetSummary: r.target_summary,
      reason: r.reason,
      shareWithGuardian: Boolean(r.share_with_guardian),
      status: r.status || 'submitted',
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : sinceIso,
    }));
  } catch {
    const kvReps = await kvGet<FamilySharedReport[]>(`family_reports_kv_${targetMemberId}`, []);
    sharedReports = (Array.isArray(kvReps) ? kvReps : []).filter(
      (r) => r.shareWithGuardian && r.createdAt >= sinceIso,
    );
  }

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
