import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { friendsApi } from '@/shared/api/friends/friends-api';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import type { OverlayNotificationPayload } from '@/shared/contracts/overlay/overlay';
import { findNowPlayingMatches } from '@/features/overlay/domain/usecases/find-now-playing-matches';

const POLL_INTERVAL_MS = 60_000;
const MAX_FRIENDS_PER_POLL = 30;

interface UseFriendNowPlayingParams {
  enabled: boolean;
  pushNotification: (item: OverlayNotificationPayload) => void;
  translate: (key: string, params?: Record<string, any>) => string;
}

export function useFriendNowPlaying({
  enabled,
  pushNotification,
  translate,
}: UseFriendNowPlayingParams) {
  const activeMatchesRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const query = useQuery({
    queryKey: ['friend-now-playing'],
    queryFn: async () => {
      const [myActivity, friends] = await Promise.all([
        gamesAppsApi.getActiveActivity(),
        friendsApi.getFriends(),
      ]);
      if (!myActivity?.appId) return { matches: [] };

      const targets = friends
        .filter((friend) => friend.status !== 'offline')
        .slice(0, MAX_FRIENDS_PER_POLL);

      const activities = await Promise.all(
        targets.map(async (friend) => ({
          friendId: friend.id,
          friendName: friend.name,
          activity: await gamesAppsApi.getActiveActivity(friend.id),
        })),
      );

      return {
        matches: findNowPlayingMatches({
          myAppId: myActivity.appId,
          myAppTitle: myActivity.title,
          friends: activities.map(({ friendId, friendName, activity }) => ({
            friendId,
            friendName,
            appId: activity?.appId,
            appTitle: activity?.title,
          })),
        }),
      };
    },
    enabled,
    refetchInterval: enabled ? POLL_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
  });

  const matches = query.data?.matches;

  useEffect(() => {
    if (!enabled) {
      activeMatchesRef.current.clear();
      initializedRef.current = false;
      return;
    }

    if (!matches) return;

    if (initializedRef.current) {
      for (const match of matches) {
        if (activeMatchesRef.current.has(match.key)) continue;
        pushNotification({
          category: 'now-playing',
          title: translate('Sedang Diputar'),
          body: translate('{{name}} sedang memainkan {{activity}}.', {
            name: match.friendName || translate('Teman Anda'),
            activity: match.appTitle,
          }),
        });
      }
    }

    activeMatchesRef.current = new Set(matches.map((match) => match.key));
    initializedRef.current = true;
  }, [enabled, matches, pushNotification, translate]);
}
