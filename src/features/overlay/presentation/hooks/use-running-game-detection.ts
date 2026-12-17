import { useEffect, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import { matchRegisteredGame } from '@/features/overlay/domain/usecases/match-registered-game';

const POLL_INTERVAL_MS = 15_000;

interface UseRunningGameDetectionParams {
  enabled: boolean;
}

export function useRunningGameDetection({ enabled }: UseRunningGameDetectionParams) {
  const isDesktop = overlayRepository.isDesktopRuntime();

  const query = useQuery({
    queryKey: ['running-game-detection'],
    queryFn: async () => {
      const [games, processes, current] = await Promise.all([
        gamesAppsApi.getRegisteredGames(),
        overlayRepository.listRunningProcesses(),
        gamesAppsApi.getActiveActivity(),
      ]);

      return {
        games,
        current,
        match: matchRegisteredGame({ games, processes }),
      };
    },
    enabled: enabled && isDesktop,
    refetchInterval: POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
  });

  const setActivityMutation = useMutation({
    mutationFn: (payload: Parameters<typeof gamesAppsApi.setActiveActivity>[0]) =>
      gamesAppsApi.setActiveActivity(payload),
  });

  const touchMutation = useMutation({
    mutationFn: () => gamesAppsApi.touchActiveActivity(),
  });

  const setActivityRef = useRef(setActivityMutation.mutateAsync);
  setActivityRef.current = setActivityMutation.mutateAsync;
  const touchRef = useRef(touchMutation.mutateAsync);
  touchRef.current = touchMutation.mutateAsync;

  useEffect(() => {
    const data = query.data;
    if (!data) return;

    const { games, current, match } = data;

    if (match) {
      if (current?.title !== match.game.name) {
        void setActivityRef
          .current({
            appId: match.game.id,
            title: match.game.name,
            subtitle: 'Sedang berjalan',
            icon: match.game.icon,
            type: 'game',
          })
          .catch(() => {});
      } else {
        void touchRef.current().catch(() => {});
      }
      return;
    }

    const currentIsRegisteredGame = Boolean(
      current?.title && games.some((game) => game.name === current.title),
    );

    if (currentIsRegisteredGame) {
      void setActivityRef.current(null).catch(() => {});
    }
  }, [query.data]);
}
