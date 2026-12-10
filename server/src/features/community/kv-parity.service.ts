import { kvGet, kvSet, sharedMemoryKv } from '../../infrastructure/db';

const hydratedFlags = new Set<string>();

/**
 * Hydrates in-memory community stores once from persistent KV storage so
 * restarts do not lose offline-mode state.
 */
export async function hydrateCommunityMemoryFromKv(stores: {
  memoryHubs: any[];
  memoryChannels: any[];
  memoryMessages: Record<string, any[]>;
  memoryRoles: Record<string, any[]>;
  memoryInvites: Record<string, any[]>;
  memoryBans: Record<string, any[]>;
  memoryHubMembers: Record<string, Record<string, string>>;
  memorySounds: Record<string, any[]>;
  memoryStickers: Record<string, any[]>;
  memoryChannelReads: Record<string, Record<string, string>>;
}): Promise<void> {
  if (hydratedFlags.has('core')) return;
  hydratedFlags.add('core');

  const [hubs, channels, messages, roles, invites, bans, members, sounds, stickers, reads] =
    await Promise.all([
      kvGet<any[]>('colony_hubs_kv', []),
      kvGet<any[]>('colony_channels_kv', []),
      kvGet<Record<string, any[]>>('colony_messages_kv', {}),
      kvGet<Record<string, any[]>>('colony_roles_kv', {}),
      kvGet<Record<string, any[]>>('colony_invites_kv', {}),
      kvGet<Record<string, any[]>>('colony_bans_kv', {}),
      kvGet<Record<string, Record<string, string>>>('colony_members_kv', {}),
      kvGet<Record<string, any[]>>('colony_sounds_kv', {}),
      kvGet<Record<string, any[]>>('colony_stickers_kv', {}),
      kvGet<Record<string, Record<string, string>>>('colony_channel_reads_kv', {}),
    ]);

  if (Array.isArray(hubs) && hubs.length > 0 && stores.memoryHubs.length === 0) {
    stores.memoryHubs.push(...hubs);
  }
  if (Array.isArray(channels) && channels.length > 0 && stores.memoryChannels.length === 0) {
    stores.memoryChannels.push(...channels);
  }
  if (messages && typeof messages === 'object') Object.assign(stores.memoryMessages, messages);
  if (roles && typeof roles === 'object') Object.assign(stores.memoryRoles, roles);
  if (invites && typeof invites === 'object') Object.assign(stores.memoryInvites, invites);
  if (bans && typeof bans === 'object') Object.assign(stores.memoryBans, bans);
  if (members && typeof members === 'object') Object.assign(stores.memoryHubMembers, members);
  if (sounds && typeof sounds === 'object') Object.assign(stores.memorySounds, sounds);
  if (stickers && typeof stickers === 'object') Object.assign(stores.memoryStickers, stickers);
  if (reads && typeof reads === 'object') Object.assign(stores.memoryChannelReads, reads);
}

export async function persistCoreStoreKv(name: string, data: any): Promise<void> {
  await kvSet(`colony_${name}_kv`, data);
}

export async function listThreadsKv(channelId: string, search?: string): Promise<any[]> {
  const list = await kvGet<any[]>(`colony_threads_${channelId}`, []);
  const items = Array.isArray(list) ? list : [];
  if (!search) return items;
  const q = String(search).toLowerCase();
  return items.filter((t) => String(t?.name || t?.title || '').toLowerCase().includes(q));
}

export async function createThreadKv(
  channelId: string,
  thread: any,
  initialMessage?: string
): Promise<void> {
  const key = `colony_threads_${channelId}`;
  const list = await kvGet<any[]>(key, []);
  await kvSet(key, [thread, ...(Array.isArray(list) ? list.filter((t) => t?.id !== thread.id) : [])]);
  if (initialMessage) {
    await appendThreadMessageKv(thread.id, {
      id: `msg_${Date.now()}_init`,
      channelId: thread.id,
      senderId: thread.creatorId || 'user',
      senderName: thread.creatorName || 'Anggota',
      senderAvatar: thread.creatorAvatar || null,
      content: initialMessage,
      createdAt: thread.createdAt || new Date().toISOString(),
    });
  }
}

export async function listThreadMessagesKv(threadId: string): Promise<any[]> {
  const list = await kvGet<any[]>(`colony_thread_msgs_${threadId}`, []);
  return Array.isArray(list) ? list : [];
}

export async function appendThreadMessageKv(threadId: string, msg: any, channelId?: string): Promise<void> {
  const mKey = `colony_thread_msgs_${threadId}`;
  const list = await kvGet<any[]>(mKey, []);
  await kvSet(mKey, [...(Array.isArray(list) ? list : []), msg]);
  if (channelId) {
    const tKey = `colony_threads_${channelId}`;
    const threads = await kvGet<any[]>(tKey, []);
    if (Array.isArray(threads)) {
      await kvSet(
        tKey,
        threads.map((t) =>
          t?.id === threadId
            ? { ...t, messageCount: Number(t.messageCount || 0) + 1, lastMessageAt: msg.createdAt }
            : t
        )
      );
    }
  }
}

export async function getTemplateKv(codeOrHubId: string, byHub = false): Promise<any | null> {
  const all = await kvGet<any[]>('colony_templates_kv', []);
  const items = Array.isArray(all) ? all : [];
  return (
    items.find((t) => (byHub ? t?.hubId === codeOrHubId : t?.code === codeOrHubId)) || null
  );
}

export async function upsertTemplateKv(tpl: any): Promise<any> {
  const all = await kvGet<any[]>('colony_templates_kv', []);
  const filtered = (Array.isArray(all) ? all : []).filter(
    (t) => t?.code !== tpl.code && t?.hubId !== tpl.hubId
  );
  await kvSet('colony_templates_kv', [tpl, ...filtered]);
  return tpl;
}

export async function deleteTemplateKv(hubId: string): Promise<void> {
  const all = await kvGet<any[]>('colony_templates_kv', []);
  await kvSet(
    'colony_templates_kv',
    (Array.isArray(all) ? all : []).filter((t) => t?.hubId !== hubId)
  );
}

export async function listApplicationsKv(hubId: string): Promise<any[]> {
  const list = await kvGet<any[]>(`colony_apps_requests_${hubId}`, []);
  return Array.isArray(list) ? list : [];
}

export async function upsertApplicationKv(hubId: string, appItem: any): Promise<any[]> {
  const list = await listApplicationsKv(hubId);
  const next = [appItem, ...list.filter((a) => a?.id !== appItem.id)];
  await kvSet(`colony_apps_requests_${hubId}`, next);
  return next;
}

export async function getBlockedUsersKv(userId: string): Promise<string[]> {
  const list = await kvGet<string[]>(`community_blocked_${userId}`, []);
  return Array.isArray(list) ? list : [];
}

export async function setBlockedUserKv(userId: string, targetUserId: string, blocked: boolean): Promise<void> {
  const list = await getBlockedUsersKv(userId);
  const next = blocked
    ? Array.from(new Set([...list, targetUserId]))
    : list.filter((id) => id !== targetUserId);
  await kvSet(`community_blocked_${userId}`, next);
}

export async function removeFriendPairKv(
  userId: string | string[],
  friendId: string | string[],
): Promise<void> {
  const userIds = Array.from(new Set((Array.isArray(userId) ? userId : [userId]).map(String).filter(Boolean)));
  const friendIds = Array.from(new Set((Array.isArray(friendId) ? friendId : [friendId]).map(String).filter(Boolean)));
  if (userIds.length === 0 || friendIds.length === 0) return;

  const userSet = new Set(userIds);
  const friendSet = new Set(friendIds);
  const globalFriends = await kvGet<any[]>('friends', []);
  if (Array.isArray(globalFriends)) {
    await kvSet(
      'friends',
      globalFriends.filter(
        (f) =>
          !((userSet.has(String(f.userId)) && friendSet.has(String(f.friendId))) ||
            (friendSet.has(String(f.userId)) && userSet.has(String(f.friendId))))
      )
    );
  }
  const pairs: [string[], Set<string>][] = [
    [userIds, friendSet],
    [friendIds, userSet],
  ];
  for (const [owners, peers] of pairs) {
    for (const owner of owners) {
      const uList = await kvGet<any[]>(`community_friends_${owner}`, []);
      if (Array.isArray(uList) && uList.length > 0) {
        const filtered = uList.filter((f) => !peers.has(String(f?.friendId || f?.id || '')));
        if (filtered.length !== uList.length) {
          await kvSet(`community_friends_${owner}`, filtered);
        }
      }
    }
  }
}

export async function listServerInvitesKv(userId: string): Promise<any[]> {
  const all = await kvGet<any[]>('colony_server_invites_kv', []);
  return (Array.isArray(all) ? all : []).filter(
    (inv) => inv?.recipientId === userId || inv?.receiverId === userId
  );
}

export async function addServerInviteKv(invite: any): Promise<void> {
  const all = await kvGet<any[]>('colony_server_invites_kv', []);
  await kvSet('colony_server_invites_kv', [invite, ...(Array.isArray(all) ? all : [])].slice(0, 200));
}

export async function updateServerInviteStatusKv(id: string, status: string): Promise<any | null> {
  const all = await kvGet<any[]>('colony_server_invites_kv', []);
  let matched: any = null;
  const next = (Array.isArray(all) ? all : []).map((inv) => {
    if (inv?.id === id) {
      matched = { ...inv, status };
      return matched;
    }
    return inv;
  });
  await kvSet('colony_server_invites_kv', next);
  return matched;
}

export async function listCollectionKv(key: string): Promise<any[]> {
  const list = await kvGet<any[]>(key, []);
  return Array.isArray(list) ? list : [];
}

export async function upsertCollectionKv(key: string, item: any): Promise<any> {
  const list = await listCollectionKv(key);
  const idx = list.findIndex((x) => x?.id === item.id);
  const next = idx >= 0 ? list.map((x) => (x?.id === item.id ? { ...x, ...item } : x)) : [item, ...list];
  await kvSet(key, next);
  return idx >= 0 ? next[idx] : item;
}

export async function deleteCollectionKv(key: string, id: string): Promise<void> {
  const list = await listCollectionKv(key);
  await kvSet(
    key,
    list.filter((x) => x?.id !== id)
  );
}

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
