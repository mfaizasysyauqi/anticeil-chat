import { useEffect } from 'react';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import { matchRegisteredGame } from '@/features/overlay/domain/usecases/match-registered-game';

const POLL_INTERVAL_MS = 30_000;

interface UseRunningGameDetectionParams {
  enabled: boolean;
}

export function useRunningGameDetection({ enabled }: UseRunningGameDetectionParams) {
  useEffect(() => {
    if (!enabled || !overlayRepository.isDesktopRuntime()) return;
    let active = true;

    const poll = async () => {
      const [games, processes, current] = await Promise.all([
        gamesAppsApi.getRegisteredGames(),
        overlayRepository.listRunningProcesses(),
        gamesAppsApi.getActiveActivity(),
      ]);
      if (!active) return;

      const match = matchRegisteredGame({ games, processes });
      if (match) {
        if (current?.title !== match.game.name) {
          await gamesAppsApi.setActiveActivity({
            appId: match.game.id,
            title: match.game.name,
            subtitle: 'Sedang berjalan',
            icon: match.game.icon,
            type: 'game',
          });
          window.dispatchEvent(new CustomEvent('anticeil_activity_changed'));
        }
        return;
      }

      const currentIsRegisteredGame = Boolean(
        current?.title && games.some((game) => game.name === current.title),
      );
      if (currentIsRegisteredGame) {
        await gamesAppsApi.setActiveActivity(null);
        window.dispatchEvent(new CustomEvent('anticeil_activity_changed'));
      }
    };

    poll().catch(() => {});
    const interval = window.setInterval(() => {
      poll().catch(() => {});
    }, POLL_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [enabled]);
}
