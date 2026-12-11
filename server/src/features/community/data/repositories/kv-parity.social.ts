import { kvGet, kvSet } from '../../../../core/infrastructure/db';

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
