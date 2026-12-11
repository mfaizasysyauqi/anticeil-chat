import { api } from '@/core/network/api';
import { parseJwt } from '@/shared/utils/index';
import { clearFriendCache } from '@/features/chat/data/chat-defaults';
import type { FriendMember, FriendRequest } from '@/features/friends/domain/entities/index';

function resolveCurrentUserId(userId?: string): string | undefined {
  if (userId && userId !== 'me') return userId;
  if (typeof window === 'undefined') return undefined;
  try {
    const uid =
      JSON.parse(localStorage.getItem('anticeil_current_user') || '{}')?.id ||
      JSON.parse(localStorage.getItem('user') || '{}')?.id ||
      JSON.parse(localStorage.getItem('currentUser') || '{}')?.id;
    if (uid && uid !== 'me') return uid;
    const token = localStorage.getItem('token') || localStorage.getItem('ap_token');
    const payload = token ? parseJwt(token) : null;
    const tokenUid = payload?.id || payload?.sub;
    return tokenUid && tokenUid !== 'me' ? String(tokenUid) : undefined;
  } catch {
    return undefined;
  }
}

export function deduplicateUsers(users: FriendMember[]): FriendMember[] {
  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();
  const seenUsernames = new Set<string>();
  const result: FriendMember[] = [];
  for (const u of users) {
    if (!u || !u.id) continue;
    const normEmail = u.email ? u.email.toLowerCase().trim() : '';
    const normUsername = u.username ? u.username.toLowerCase().trim() : '';
    if (seenIds.has(u.id)) continue;
    if (normEmail && seenEmails.has(normEmail)) continue;
    if (normUsername && seenUsernames.has(normUsername)) continue;
    seenIds.add(u.id);
    if (normEmail) seenEmails.add(normEmail);
    if (normUsername) seenUsernames.add(normUsername);
    result.push(u);
  }
  return result;
}

export const friendsApi = {
  getFriends: async (userId?: string): Promise<FriendMember[]> => {
    try {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('token') || localStorage.getItem('ap_token')
          : null;
      if (!token) return [];

      const currentUserId = resolveCurrentUserId(userId);
      const qs = currentUserId ? `?userId=${encodeURIComponent(currentUserId)}` : '';
      const data = await api.get<any[]>(`/v1/community/friends${qs}`);
      if (!Array.isArray(data)) return [];
      return data.map((f: any) => {
        // Backend may return nested friend/user/member object or flat fields
        const u = f.friend || f.user || f.member || f.targetUser || f.sender || f.receiver || f;
        const firstName = u.firstName || f.firstName || '';
        const lastName = u.lastName || f.lastName || '';
        const fullName =
          u.name ||
          f.name ||
          u.displayName ||
          f.displayName ||
          `${firstName} ${lastName}`.trim() ||
          u.email?.split('@')[0] ||
          f.email?.split('@')[0] ||
          'Pengguna Anticeil';
        const username =
          u.username ||
          f.username ||
          u.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') ||
          null;
        const avatar =
          u.imageUrl ||
          u.profileImageUrl ||
          u.avatar ||
          u.picture ||
          f.imageUrl ||
          f.profileImageUrl ||
          f.avatar ||
          f.picture ||
          null;
        return {
          id: u.id || f.id || f.friendId || f.userId,
          name: fullName,
          username,
          avatar,
          email: u.email || f.email || '',
          status: u.status || f.status || 'online',
          note: u.note ?? f.note,
          personalizedNoteHidden: Boolean(u.personalizedNoteHidden ?? f.personalizedNoteHidden),
          displayNameStyle: u.displayNameStyle || f.displayNameStyle || u.widgets?.displayNameStyle,
        };
      });
    } catch {
      return [];
    }
  },

  getFriendRequests: async (userId?: string): Promise<FriendRequest[]> => {
    try {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('token') || localStorage.getItem('ap_token')
          : null;
      if (!token) return [];

      const currentUserId = resolveCurrentUserId(userId);
      const qs = currentUserId ? `?userId=${encodeURIComponent(currentUserId)}` : '';
      const data = await api.get<any[]>(`/v1/community/friends/requests${qs}`);
      if (!Array.isArray(data)) return [];
      return data.map((r) => {
        // Backend may return nested sender/receiver objects or flat fields
        const sender = r.sender || r.requester || r.from || {};
        const receiver = r.receiver || r.recipient || r.to || {};

        // Resolve name: try flat fields first, then nested sender, then nested receiver (for outgoing)
        const name =
          r.name ||
          r.senderName ||
          r.displayName ||
          sender.name ||
          sender.displayName ||
          [sender.firstName, sender.lastName].filter(Boolean).join(' ').trim() ||
          receiver.name ||
          receiver.displayName ||
          [receiver.firstName, receiver.lastName].filter(Boolean).join(' ').trim() ||
          r.email?.split('@')[0] ||
          sender.email?.split('@')[0] ||
          'Pengguna Anticeil';

        const username =
          r.username ||
          r.senderUsername ||
          sender.username ||
          receiver.username ||
          null;

        const avatar =
          r.avatar ||
          r.senderAvatar ||
          r.imageUrl ||
          sender.imageUrl ||
          sender.avatar ||
          receiver.imageUrl ||
          receiver.avatar ||
          null;

        return {
          id: r.id,
          name,
          username,
          avatar,
          direction: (r.direction || 'incoming') as 'incoming' | 'outgoing',
          status: r.status || 'pending',
          createdAt: r.createdAt,
        };
      });
    } catch {
      return [];
    }
  },

  searchUsers: async (query: string): Promise<FriendMember[]> => {
    const clean = query.trim().replace(/^@/, '').toLowerCase();
    if (!clean) return [];
    const mapUser = (u: any): FriendMember => {
      const firstName = u.firstName || '';
      const lastName = u.lastName || '';
      const fullName =
        `${firstName} ${lastName}`.trim() ||
        u.name ||
        u.displayName ||
        u.email?.split('@')[0] ||
        'Pengguna Anticeil';
      const username =
        u.username ||
        u.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') ||
        null;
      return {
        id: u.id,
        name: fullName,
        username,
        avatar: u.imageUrl || u.profileImageUrl || u.avatar || u.picture || null,
        email: u.email || '',
        status: 'online' as const,
        displayNameStyle: u.displayNameStyle || u.widgets?.displayNameStyle,
      };
    };

    try {
      // 1. Primary: dedicated backend fullstack user search across all registered users
      try {
        const directSearch = await api.get<any[]>('/v1/community/users/search', {
          params: { q: clean },
        });
        if (Array.isArray(directSearch) && directSearch.length > 0) {
          return deduplicateUsers(directSearch.map(mapUser));
        }
      } catch {}

      // 2. Fallback: community/platform members list
      let list: any[] = [];
      try {
        const commMembers = await api.get<any[]>('/v1/community/members');
        if (Array.isArray(commMembers) && commMembers.length > 0) {
          list = commMembers;
        }
      } catch {}

      if (list.length === 0) {
        const res = await api.get<any>('/v1/users', { params: { limit: 100 } });
        list = Array.isArray(res) ? res : res?.data || [];
      }

      if (Array.isArray(list)) {
        return list
          .map(mapUser)
          .filter(
            (u: FriendMember) =>
              (u.username && u.username.toLowerCase().includes(clean)) ||
              u.name.toLowerCase().includes(clean) ||
              (u.email && u.email.toLowerCase().includes(clean)),
          );
      }
    } catch {
      return [];
    }
    return [];
  },

  sendFriendRequest: async (
    targetUsername: string,
    targetUserId?: string,
    senderMeta?: { senderName?: string; senderUsername?: string; senderAvatar?: string | null; note?: string }
  ): Promise<{ success: boolean; message?: string }> => {
    return api.request('POST', '/v1/community/friends/request', {
      targetUsername,
      targetUserId,
      ...senderMeta,
    });
  },

  acceptFriendRequest: async (requestId: string): Promise<{ success: boolean; friendId?: string }> => {
    return api.post(`/v1/community/friends/request/${requestId}/accept`);
  },

  ignoreFriendRequest: async (requestId: string): Promise<{ success: boolean }> => {
    return api.post(`/v1/community/friends/request/${requestId}/ignore`);
  },

  deleteFriend: async (friendId: string, userId?: string): Promise<{ success: boolean }> => {
    const uid = resolveCurrentUserId(userId);
    const qs = uid ? `?userId=${encodeURIComponent(uid)}` : '';
    const res = await api.delete<{ success: boolean }>(`/v1/community/friends/${encodeURIComponent(friendId)}${qs}`);
    clearFriendCache(friendId, uid);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_friend_removed', { detail: { friendId } }));
    }
    return res;
  },

  getPinnedFriends: async (userId?: string): Promise<string[]> => {
    const uid = resolveCurrentUserId(userId);
    const storageKey = uid ? `anticeil_pinned_friends_${uid}` : null;
    try {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('token') || localStorage.getItem('ap_token')
          : null;
      if (token) {
        const qs = uid ? `?userId=${encodeURIComponent(uid)}` : '';
        const res = await api.get<string[]>(`/v1/community/friends/pinned${qs}`);
        if (Array.isArray(res)) {
          if (storageKey) localStorage.setItem(storageKey, JSON.stringify(res.slice(0, 3)));
          return res.slice(0, 3);
        }
      }
    } catch {}
    try {
      if (storageKey) {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed.slice(0, 3);
        }
      }
    } catch {}
    return [];
  },

  togglePinFriend: async (
    friendId: string,
    userId?: string,
  ): Promise<{ success: boolean; pinned?: boolean; pinnedIds?: string[] }> => {
    const uid = resolveCurrentUserId(userId);
    const res = await api.post<{ success: boolean; pinned?: boolean; pinnedIds?: string[] }>(
      `/v1/community/friends/${encodeURIComponent(friendId)}/pin`,
      { userId: uid },
    );
    if (uid && Array.isArray(res?.pinnedIds)) {
      try {
        localStorage.setItem(`anticeil_pinned_friends_${uid}`, JSON.stringify(res.pinnedIds.slice(0, 3)));
      } catch {}
    }
    return res;
  },

  getBlockedUsers: async (userId?: string): Promise<FriendMember[]> => {
    try {
      const uid = resolveCurrentUserId(userId);
      const qs = uid ? `?userId=${encodeURIComponent(uid)}` : '';
      const data = await api.get<any[]>(`/v1/community/users/blocked${qs}`);
      if (!Array.isArray(data)) return [];
      return data.map((u: any) => ({
        id: u.id,
        name: u.name || 'Pengguna Anticeil',
        username: u.username || null,
        avatar: u.avatar || null,
        status: 'offline',
        blockedAt: u.blockedAt,
        displayNameStyle: u.displayNameStyle || u.widgets?.displayNameStyle,
      }));
    } catch {
      return [];
    }
  },

  blockUser: async (targetUserId: string, userId?: string): Promise<{ success: boolean; targetUserId?: string }> => {
    const uid = resolveCurrentUserId(userId);
    return api.post('/v1/community/users/block', { targetUserId, userId: uid });
  },

  unblockUser: async (targetUserId: string, userId?: string): Promise<{ success: boolean; targetUserId?: string }> => {
    const uid = resolveCurrentUserId(userId);
    const qs = uid ? `?userId=${encodeURIComponent(uid)}` : '';
    return api.delete(`/v1/community/users/block/${encodeURIComponent(targetUserId)}${qs}`);
  },
};
