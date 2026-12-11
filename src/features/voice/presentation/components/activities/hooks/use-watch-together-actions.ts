import { useTranslation } from '@/core/i18n/index';
import { createWatchTogetherPlaylistActions } from '@/features/voice/presentation/components/activities/hooks/watch-together-playlist-actions';
import { createWatchTogetherHostActions } from '@/features/voice/presentation/components/activities/hooks/watch-together-host-actions';
import type { UseWatchTogetherActionsOptions } from '@/features/voice/presentation/components/activities/hooks/watch-together-actions-types';

export function useWatchTogetherActions(
  options: UseWatchTogetherActionsOptions,
) {
  const { t } = useTranslation();

  const playlistActions = createWatchTogetherPlaylistActions({ ...options, t });

  const hostActions = createWatchTogetherHostActions({
    ...options,
    t,
    handleSelectVideo: playlistActions.handleSelectVideo,
  });

  return {
    ...playlistActions,
    ...hostActions,
  };
}
