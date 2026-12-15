import { useEffect, useMemo, useState } from 'react';
import { gamesAppsApi, type LiveActivityPresence } from '@/shared/api/user-settings/games-apps-api';
import type { FriendMember } from '@/shared/contracts/friends/index';

const MAX_TRACKED_FRIENDS = 12;
const ACTIVITY_REFRESH_MS = 60_000;

export function useFriendActivities(friends: FriendMember[]) {
  const [activities, setActivities] = useState<Record<string, LiveActivityPresence | null>>({});

  const trackedIds = useMemo(
    () =>
      friends
        .filter((friend) => Boolean(friend.id) && friend.status !== 'offline')
        .map((friend) => friend.id)
        .slice(0, MAX_TRACKED_FRIENDS)
        .join(','),
    [friends],
  );

  useEffect(() => {
    const ids = trackedIds.split(',').filter(Boolean);
    if (ids.length === 0) return;
    let active = true;
    const fetchActivities = async () => {
      const entries = await Promise.all(
        ids.map(async (id) => [id, await gamesAppsApi.getActiveActivity(id)] as const),
      );
      if (!active) return;
      setActivities(Object.fromEntries(entries));
    };
    fetchActivities().catch(() => {});
    const interval = window.setInterval(() => {
      fetchActivities().catch(() => {});
    }, ACTIVITY_REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [trackedIds]);

  const friendsWithActivity = useMemo(
    () =>
      friends
        .map((friend) => ({ ...friend, activity: activities[friend.id] ?? friend.activity }))
        .filter((friend) => Boolean(friend.activity?.title)),
    [friends, activities],
  );

  return { friendsWithActivity };
}
