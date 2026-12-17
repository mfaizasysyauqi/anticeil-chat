import type { MutableRefObject } from 'react';
import { api } from '@/core/network/api';
import { loadVoiceSettings } from '@/shared/hooks/use-voice-settings';
import { playPreviewSound, playVoiceCue } from '@/shared/utils/sound-preview';

export interface UseEntranceAnnounceOptions {
  channelId: string;
  colonyId: string;
  isStandaloneChannel: boolean;
  entrancePlayedRef: MutableRefObject<string | null>;
}

export function useEntranceAnnounce({ channelId, colonyId, isStandaloneChannel, entrancePlayedRef }: UseEntranceAnnounceOptions) {
    const announceJoinAndEntrance = () => {
      if (entrancePlayedRef.current === channelId) return;
      entrancePlayedRef.current = channelId;
      playVoiceCue('voiceConnected');
      if (isStandaloneChannel) return;

      const vs = loadVoiceSettings();
      const colonySound = vs.entranceSoundsByColony?.[colonyId];
      const chosenSound =
        colonySound && colonySound !== 'none'
          ? colonySound
          : vs.entranceServer === 'all' || vs.entranceServer === colonyId
            ? vs.entranceSound
            : 'none';
      if (chosenSound && chosenSound !== 'none') {
        void playPreviewSound(chosenSound, { isSoundboard: true });
        api
          .post(`/v1/channels/${encodeURIComponent(channelId)}/soundboard`, {
            soundId: chosenSound,
            soundType: chosenSound,
            name: chosenSound,
            hubId: colonyId,
          })
          .catch(() => {});
      }
    };

  return announceJoinAndEntrance;
}
