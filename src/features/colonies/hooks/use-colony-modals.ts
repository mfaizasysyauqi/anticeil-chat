import { useState } from 'react';
import type { Colony, ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';
import type { ColonySettingsSection } from '@/features/colony-settings';
import { useColonyCreateJoin } from './use-colony-create-join';
import { useColonyEditModals } from './use-colony-edit-modals';
import { useColonyInviteModal } from './use-colony-invite-modal';

interface UseColonyModalsOptions {
  colonies: Colony[];
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  activeColony: Colony | undefined;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setActiveCallChannelId?: (id: string | null) => void;
  setIsCallPiP?: (val: boolean) => void;
  setSelectedActivityAppId?: (id: string | null) => void;
  setIsActivityOpen?: (val: boolean) => void;
  setMembers?: React.Dispatch<React.SetStateAction<ColonyMember[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useColonyModals({
  colonies,
  setColonies,
  channels,
  setChannels,
  activeColony,
  setActiveColonyId,
  setActiveChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  setSelectedActivityAppId,
  setIsActivityOpen,
  setMembers,
  t,
}: UseColonyModalsOptions) {
  const createJoinModals = useColonyCreateJoin({
    colonies,
    setColonies,
    setChannels,
    setActiveColonyId,
    setActiveChannelId,
    setActiveCallChannelId,
    setIsCallPiP,
    setSelectedActivityAppId,
    setIsActivityOpen,
    setMembers,
    t,
  });

  const editModals = useColonyEditModals({
    colonies,
    setColonies,
    channels,
    setChannels,
    setActiveColonyId,
    setActiveChannelId,
    t,
  });

  const inviteModal = useColonyInviteModal({ activeColony, t });

  // Server Settings Modal
  const [isServerSettingsOpen, setIsServerSettingsOpen] = useState(false);
  const [serverSettingsSection, setColonySettingsSection] = useState<ColonySettingsSection>('profile');

  return {
    ...createJoinModals,
    ...editModals,
    ...inviteModal,
    isServerSettingsOpen,
    setIsServerSettingsOpen,
    serverSettingsSection,
    setColonySettingsSection,
  };
}
