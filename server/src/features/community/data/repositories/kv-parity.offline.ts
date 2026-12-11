import { kvGet, sharedMemoryKv } from '../../../../core/infrastructure/db';

export async function buildOfflineUserRecord(userId: string): Promise<any> {
  const prof = await kvGet<any>(`user_profile_kv_${userId}`, null);
  const idMeta = await kvGet<any>(`identity_meta_kv_${userId}`, null);
  const name = idMeta?.displayName || prof?.displayName || prof?.name || userId;
  const username = idMeta?.username || prof?.username || String(userId).slice(0, 12);
  return {
    id: userId,
    name,
    username,
    email: prof?.email || '',
    avatar: prof?.avatarUrl || null,
    imageUrl: prof?.avatarUrl || null,
    accountCreatedAt: prof?.createdAt || null,
  };
}

export async function listOfflineUsers(query?: string, limit = 50): Promise<any[]> {
  const q = String(query || '').trim().toLowerCase().replace(/^@/, '');
  const seen = new Set<string>();
  const out: any[] = [];
  for (const [k] of sharedMemoryKv.entries()) {
    const uid = k.startsWith('user_profile_kv_')
      ? k.replace('user_profile_kv_', '')
      : k.startsWith('identity_meta_kv_')
      ? k.replace('identity_meta_kv_', '')
      : null;
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    const rec = await buildOfflineUserRecord(uid);
    if (
      !q ||
      String(rec.name).toLowerCase().includes(q) ||
      String(rec.username).toLowerCase().includes(q) ||
      String(rec.email).toLowerCase().includes(q) ||
      String(rec.id).toLowerCase().includes(q)
    ) {
      out.push(rec);
    }
    if (out.length >= limit) break;
  }
  return out;
}

export async function buildOfflineColonyMembers(params: {
  hubId: string;
  memoryHubs: any[];
  memoryHubMembers: Record<string, Record<string, string>>;
}): Promise<any[]> {
  const { hubId, memoryHubs, memoryHubMembers } = params;
  const memberRoles: Record<string, string> = { ...(memoryHubMembers[hubId] || {}) };
  const hub = memoryHubs.find((h) => h?.id === hubId);
  if (hub?.ownerId && !memberRoles[hub.ownerId]) {
    memberRoles[hub.ownerId] = 'owner';
  }
  const results: any[] = [];
  for (const [uid, role] of Object.entries(memberRoles)) {
    const u = await buildOfflineUserRecord(uid);
    const colProf = await kvGet<any>(`colony_member_profile_${hubId}_${uid}`, {});
    results.push({
      id: uid,
      name: u.name,
      nickname: colProf?.nickname || null,
      username: u.username,
      email: u.email,
      avatar: colProf?.avatar || u.avatar,
      role: role || 'member',
      roleLabel: role === 'owner' ? 'Pemilik' : role === 'admin' ? 'Admin' : 'Anggota',
      status: 'online',
      joinedAt: colProf?.joinedAt || hub?.createdAt || new Date().toISOString(),
      accountCreatedAt: u.accountCreatedAt || colProf?.joinedAt || null,
      joinMethod: colProf?.joinMethod || (role === 'owner' ? 'Pembuat Colony' : 'Tautan Undangan'),
    });
  }
  return results;
}

export function buildRealOfflineStatsAndInsights(params: {
  hubId: string;
  days?: number;
  memoryChannels: any[];
  memoryMessages: Record<string, any[]>;
  memoryHubMembers: Record<string, Record<string, string>>;
  memoryHubs: any[];
}) {
  const { hubId, days = 14, memoryChannels, memoryMessages, memoryHubMembers, memoryHubs } = params;
  const hub = memoryHubs.find((h) => h?.id === hubId);
  const hubChannels = memoryChannels.filter(
    (c) => (c?.hubId === hubId || c?.colonyId === hubId) && !c?.isDirectMessage
  );
  const membersMap = memoryHubMembers[hubId] || {};
  const totalMembers = Math.max(Object.keys(membersMap).length, hub?.ownerId ? 1 : 0);

  const now = new Date();
  const dailyActivityMap: Record<string, { date: string; label: string; messages: number; activeMembers: number; voiceMinutes: number }> = {};
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    dailyActivityMap[dateStr] = {
      date: dateStr,
      label: d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }),
      messages: 0,
      activeMembers: 0,
      voiceMinutes: 0,
    };
  }

  const hourlyBuckets = Array.from({ length: 24 }, () => 0);
  const communicatorsSet = new Set<string>();
  const dailyUsersMap: Record<string, Set<string>> = {};
  let totalMessages = 0;

  const channelBreakdown = hubChannels.map((ch) => {
    const msgs = memoryMessages[ch.id] || [];
    totalMessages += msgs.length;
    for (const m of msgs) {
      if (m?.senderId) communicatorsSet.add(String(m.senderId));
      if (m?.createdAt) {
        const dt = new Date(m.createdAt);
        const dayKey = dt.toISOString().split('T')[0];
        if (dailyActivityMap[dayKey]) {
          dailyActivityMap[dayKey].messages += 1;
          if (!dailyUsersMap[dayKey]) dailyUsersMap[dayKey] = new Set();
          if (m?.senderId) dailyUsersMap[dayKey].add(String(m.senderId));
        }
        const hr = dt.getHours();
        if (hr >= 0 && hr < 24) hourlyBuckets[hr] += 1;
      }
    }
    return {
      channelId: ch.id,
      channelName: ch.name || 'general',
      channelType: ch.type || 'text',
      messageCount: msgs.length,
      percent: 0,
    };
  });

  for (const dayKey of Object.keys(dailyUsersMap)) {
    if (dailyActivityMap[dayKey]) {
      dailyActivityMap[dayKey].activeMembers = dailyUsersMap[dayKey].size;
    }
  }
  const totalChMsg = channelBreakdown.reduce((s, c) => s + c.messageCount, 0);
  channelBreakdown.forEach((c) => {
    c.percent = totalChMsg > 0 ? Math.round((c.messageCount / totalChMsg) * 100) : 0;
  });
  channelBreakdown.sort((a, b) => b.messageCount - a.messageCount);

  const maxHourVal = Math.max(...hourlyBuckets);
  const maxHourIdx = maxHourVal > 0 ? hourlyBuckets.indexOf(maxHourVal) : null;
  const peakSummary =
    maxHourIdx !== null
      ? `${String(maxHourIdx).padStart(2, '0')}:00 - ${String((maxHourIdx + 3) % 24).padStart(2, '0')}:00`
      : 'Belum ada aktivitas';

  const installedAppsCount = Array.isArray(hub?.installedApps) ? hub.installedApps.length : 0;

  return {
    stats: {
      totalMessages,
      totalChannels: hubChannels.length,
      totalMembers,
      totalBots: installedAppsCount,
      botMessages: 0,
      avgEngagement: totalMembers > 0 ? Number((totalMessages / totalMembers).toFixed(1)) : 0,
    },
    insights: {
      hubId,
      timeRangeDays: days,
      overview: {
        totalMembers,
        communicators: communicatorsSet.size,
        communicatorsTrend: '0%',
        memberRetention: totalMembers > 0 ? '100%' : '0%',
        memberRetentionTrend: '0%',
        welcomeCompletion: '0%',
        welcomeCompletionTrend: '0%',
        announcementViews: totalMessages,
        announcementViewsTrend: '0%',
        engagementScore: totalMembers > 0 ? Math.min(100, Math.round((communicatorsSet.size / totalMembers) * 100)) : 0,
      },
      dailyActivity: Object.values(dailyActivityMap),
      hourlyDistribution: hourlyBuckets.map((count, hour) => ({
        hour,
        hourLabel: `${hour}:00`,
        count,
      })),
      peakSummary,
      channelBreakdown,
    },
  };
}
