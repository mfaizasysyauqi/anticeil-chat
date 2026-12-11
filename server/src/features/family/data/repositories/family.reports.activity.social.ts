import { dbQuery, kvGet } from '../../../../core/infrastructure/db';
import { nowIsoFallback, resolveUserSummaryById } from './family.utils';
import { parseDurationToSeconds } from '../../domain/usecases/parse-duration-to-seconds';

export async function loadNewFriends(targetMemberId: string, sinceIso: string) {
  let newFriends: any[] = [];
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
  return newFriends;
}

export async function loadColonies(targetMemberId: string, sinceIso: string) {
  let colonies: any[] = [];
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
  return colonies;
}

export async function loadMessagedPeers(targetMemberId: string, sinceIso: string): Promise<Map<string, any>> {
  const peerMap = new Map<string, any>();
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
  return peerMap;
}

export async function loadCallStats(targetMemberId: string, sinceIso: string, peerMap: Map<string, any>) {
  let totalCallsCount = 0;
  let dmVoiceMinutes = 0;
  let colonyVoiceMinutes = 0;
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
  return { totalCallsCount, dmVoiceMinutes, colonyVoiceMinutes };
}
