import { useTranslation } from '@/core/i18n/index';
import { createWatchTogetherPlaylistActions } from '@/shared/ui/voice-activities/hooks/watch-together-playlist-actions';
import { createWatchTogetherHostActions } from '@/shared/ui/voice-activities/hooks/watch-together-host-actions';
import type { UseWatchTogetherActionsOptions } from '@/shared/ui/voice-activities/hooks/watch-together-actions-types';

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
