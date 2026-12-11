import React from 'react';
import { toast } from 'sonner';
import { getSocket } from '@/core/providers/socket-provider';
import { playPreviewSound } from '@/features/user-settings/utils/sound-preview';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type { Colony, ColonySound } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

export interface UseCallSoundboardOptions {
  socket?: any;
  channelId?: string;
  currentUser?: {
    id?: string;
  } | null | undefined;
  activeColony?: Colony | null;
}

export function useCallSoundboard({
  socket,
  channelId,
  currentUser,
  activeColony,
}: UseCallSoundboardOptions) {
  const { t } = useTranslation();
  const [isSoundboardOpen, setIsSoundboardOpen] = React.useState(false);
  const [activeSoundPlaying, setActiveSoundPlaying] = React.useState<string | null>(null);
  const [colonySounds, setColonySounds] = React.useState<ColonySound[]>([]);

  React.useEffect(() => {
    if (!activeColony?.id) {
      setColonySounds([]);
      return;
    }
    let mounted = true;
    colonyApi
      .getServerSounds(activeColony.id)
      .then((res) => {
        if (mounted && Array.isArray(res)) {
          setColonySounds(res.filter((s) => !String(s.id).startsWith('def_')));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeColony?.id]);

  React.useEffect(() => {
    const sock = socket || getSocket();
    if (!sock) return;
    const handleSoundboardPlay = (data: any) => {
      if (!data) return;
      if (channelId && data.channelId && data.channelId !== channelId) return;
      if (currentUser?.id && data.playedBy && data.playedBy === currentUser.id) return;
      const type = data.soundType || data.soundId || 'chime';
      void playPreviewSound(type, {
        isSoundboard: true,
        url: data.url || null,
        volumeOverride: typeof data.volume === 'number' ? data.volume : undefined,
      });
      setActiveSoundPlaying(data.soundId || type);
      setTimeout(() => setActiveSoundPlaying(null), 700);
      toast.info(
        t('{{emoji}} {{name}} diputar di room', {
          emoji: data.emoji || '🔊',
          name: data.name || 'Soundboard',
        }),
        { duration: 1800 },
      );
    };
    sock.on('COMMUNITY_SOUNDBOARD_PLAY', handleSoundboardPlay);
    sock.on('COMMUNITY_SOUNDBOARD_PLAYED', handleSoundboardPlay);
    return () => {
      sock.off('COMMUNITY_SOUNDBOARD_PLAY', handleSoundboardPlay);
      sock.off('COMMUNITY_SOUNDBOARD_PLAYED', handleSoundboardPlay);
    };
  }, [socket, channelId, currentUser?.id]);

  return {
    isSoundboardOpen,
    setIsSoundboardOpen,
    activeSoundPlaying,
    setActiveSoundPlaying,
    colonySounds,
  };
}
