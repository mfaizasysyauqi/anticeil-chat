import React from 'react';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useChannelCreateModal } from '@/features/channels/presentation/hooks/use-channel-create-modal';
import { useChannelEditModal } from '@/features/channels/presentation/hooks/use-channel-edit-modal';

interface UseChannelModalsOptions {
  activeColonyId: string;
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useChannelModals({
  activeColonyId,
  channels,
  setChannels,
  activeChannelId,
  setActiveChannelId,
  t,
}: UseChannelModalsOptions) {
  const createModal = useChannelCreateModal({
    activeColonyId,
    channels,
    setChannels,
    setActiveChannelId,
    t,
  });

  const editModal = useChannelEditModal({
    channels,
    setChannels,
    activeChannelId,
    setActiveChannelId,
    t,
  });

  return {
    ...createModal,
    ...editModal,
  };
}
