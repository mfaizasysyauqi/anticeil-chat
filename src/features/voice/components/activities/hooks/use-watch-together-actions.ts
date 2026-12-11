import { useTranslation } from '@/core/i18n';
import { createWatchTogetherPlaylistActions } from './watch-together-playlist-actions';
import { createWatchTogetherHostActions } from './watch-together-host-actions';
import type { UseWatchTogetherActionsOptions } from './watch-together-actions-types';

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
