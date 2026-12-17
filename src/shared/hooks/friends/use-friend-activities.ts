import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { gamesAppsApi, type LiveActivityPresence } from '@/shared/api/user-settings/games-apps-api';
import type { FriendMember } from '@/shared/contracts/friends/index';

const MAX_TRACKED_FRIENDS = 12;
const ACTIVITY_REFRESH_MS = 60_000;

export function useFriendActivities(friends: FriendMember[]) {
  const trackedIds = useMemo(
    () =>
      friends
        .filter((friend) => Boolean(friend.id) && friend.status !== 'offline')
        .map((friend) => friend.id)
        .slice(0, MAX_TRACKED_FRIENDS)
        .join(','),
    [friends],
  );

  const query = useQuery({
    queryKey: ['friend-activities', trackedIds],
    queryFn: async () => {
      const ids = trackedIds.split(',').filter(Boolean);
      const entries = await Promise.all(
        ids.map(async (id) => [id, await gamesAppsApi.getActiveActivity(id)] as const),
      );
      return Object.fromEntries(entries) as Record<string, LiveActivityPresence | null>;
    },
    enabled: trackedIds !== '',
    refetchInterval: ACTIVITY_REFRESH_MS,
    refetchIntervalInBackground: false,
  });

  const activities = useMemo(() => query.data ?? {}, [query.data]);

  const friendsWithActivity = useMemo(
    () =>
      friends
        .map((friend) => ({ ...friend, activity: activities[friend.id] ?? friend.activity }))
        .filter((friend) => Boolean(friend.activity?.title)),
    [friends, activities],
  );

  return { friendsWithActivity };
}
