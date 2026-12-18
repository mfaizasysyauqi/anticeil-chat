import type { ColonyChannel, ColonyMember } from '@/core/types';

interface RailFriendSource {
  id?: string;
  name?: string;
  username?: string;
  isBot?: boolean;
  role?: string;
}

export interface RailFriendItem {
  id: string;
  dmChannelId?: string;
  isGroupDm?: boolean;
  name?: string;
  username?: string | null;
  imageUrl?: string | null;
  avatar?: string | null;
  status?: string;
  unreadCount?: number;
}

export function deriveRailFriends({
  friends,
  dmChannels,
  members,
  unreadCounts,
  currentUser,
  pinnedFriendIds,
}: {
  friends?: RailFriendSource[];
  dmChannels?: ColonyChannel[];
  members?: Array<ColonyMember & { isBot?: boolean }>;
  unreadCounts?: Record<string, number | string>;
  currentUser?: { id?: string; name?: string } | null;
  pinnedFriendIds: string[];
}): RailFriendItem[] {
  if (!currentUser?.id) return [];
  const list: RailFriendItem[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  const currentUserId = currentUser?.id;
  const currentUserName = currentUser?.name?.toLowerCase().trim();

  const isSelfOrBot = (id?: string | null, name?: string | null, isBot?: boolean) => {
    if (isBot) return true;
    if (!id && !name) return false;
    if (id === 'atlas_agent' || id === 'u1') return true;
    if (currentUserId && id === currentUserId) return true;
    const n = (name || '').toLowerCase().trim();
    if (currentUserName && n && n === currentUserName) return true;
    if (n === 'atlas agent' || n === 'atlas') return true;
    return false;
  };

  if (Array.isArray(friends) && friends.length > 0) {
    for (const f of friends) {
      if (!f || !f.id || seenIds.has(f.id)) continue;
      if (isSelfOrBot(f.id, f.name || f.username, f.isBot || f.role === 'bot')) continue;
      const normName = (f.name || '').toLowerCase().trim();
      if (normName && seenNames.has(normName)) continue;
      seenIds.add(f.id);
      if (normName) seenNames.add(normName);
      list.push(f as RailFriendItem);
    }
  }

  const allDms = Array.isArray(dmChannels) ? dmChannels : [];

  for (const dm of allDms) {
    if (!dm?.id || dm.type === 'voice' || dm.type === 'forum' || dm.type === 'kanban') continue;

    if (dm.isGroupDm || dm.id.startsWith('gdm-')) {
      if (seenIds.has(dm.id)) continue;
      seenIds.add(dm.id);
      list.push({
        id: dm.id,
        dmChannelId: dm.id,
        isGroupDm: true,
        name: (dm.name || 'Group DM').trim(),
        imageUrl: (dm as any).avatar || (dm as any).iconUrl || (dm as any).imageUrl || null,
        unreadCount: Number(unreadCounts?.[dm.id] ?? 0),
      });
      continue;
    }

    let otherId = dm.dmUserId || null;
    if (!otherId && dm.id.startsWith('dm-')) {
      const parts = dm.id.slice(3).split('-').filter(Boolean);
      otherId = parts.find((p: string) => p !== currentUserId) || parts[0] || null;
    }

    if (isSelfOrBot(otherId, dm.name)) continue;

    const otherMember = members?.find((m: any) => {
      if (isSelfOrBot(m.id, m.name || m.username, m.isBot || m.role === 'bot')) return false;
      if (otherId && m.id === otherId) return true;
      if (m.name && dm.name && m.name.toLowerCase() === dm.name.toLowerCase()) return true;
      if (m.id && dm.id.includes(m.id)) return true;
      return false;
    });

    const resolvedName = (otherMember?.name || dm.name || '').trim();
    const lowerName = resolvedName.toLowerCase();
    const lowerUsername = (otherMember?.username || (dm as any)?.username || '').toLowerCase();
    if (
      !resolvedName ||
      lowerName === 'pengguna' ||
      lowerName === 'pengguna anticeil' ||
      lowerName === 'user' ||
      lowerName === 'direct message' ||
      lowerName.includes('probe x') ||
      lowerUsername.includes('apcheck')
    ) {
      continue;
    }

    const friendId = otherMember?.id || otherId || dm.id.replace('dm-', '');
    if (isSelfOrBot(friendId, resolvedName, otherMember?.isBot || otherMember?.role === 'bot')) continue;
    const unreadCount = Math.max(
      Number(unreadCounts?.[dm.id] ?? 0),
      Number(unreadCounts?.[friendId] ?? 0),
      Number(unreadCounts?.[`dm-${friendId}`] ?? 0),
    );
    const existingIndex = list.findIndex((item) => item.id === friendId);
    if (existingIndex >= 0) {
      const existing = list[existingIndex];
      list[existingIndex] = {
        ...existing,
        dmChannelId: existing.dmChannelId || dm.id,
        unreadCount: Math.max(Number(existing.unreadCount || 0), unreadCount),
      };
      continue;
    }
    if (seenIds.has(friendId) || seenNames.has(lowerName)) continue;
    const isKnownFriend = Array.isArray(friends) && friends.some((f) => f.id === friendId);
    if (Array.isArray(friends) && !isKnownFriend && unreadCount === 0) continue;
    seenIds.add(friendId);
    seenNames.add(lowerName);

    list.push({
      id: friendId,
      dmChannelId: dm.id,
      name: resolvedName,
      username: otherMember?.username || null,
      imageUrl: otherMember?.avatar || (otherMember as any)?.imageUrl || (dm as any).avatar || (dm as any).imageUrl || null,
      status: otherMember?.status || (dm as any).status || 'online',
      unreadCount,
    });
  }

  if (pinnedFriendIds.length > 0) {
    list.sort((a, b) => {
      const pa = pinnedFriendIds.indexOf(a.id);
      const pb = pinnedFriendIds.indexOf(b.id);
      if (pa !== -1 && pb !== -1) return pa - pb;
      if (pa !== -1) return -1;
      if (pb !== -1) return 1;
      return 0;
    });
  }

  return list;
}
