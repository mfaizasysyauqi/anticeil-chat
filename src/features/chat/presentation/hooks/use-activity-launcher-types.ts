import type { Socket } from 'socket.io-client';
import type { ColonyChannel, Colony, ColonyMember, ColonyMessage } from '@/features/chat/domain/entities/chat-types';

export interface UseActivityLauncherOptions {
  channels: ColonyChannel[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  dmChannels: ColonyChannel[];
  activeChannel: ColonyChannel | null;
  activeCallChannelId: string | null;
  activeColonyId: string;
  activeColony: Colony | null;
  currentUser: any;
  members: ColonyMember[];
  socket?: Socket | null;
  t: (key: string, params?: Record<string, any>) => string;
  selectedActivityAppId?: string | null;
  setSelectedActivityAppId: (appId: string) => void;
  setIsTemplatePopoverOpen: (open: boolean) => void;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  setIsActivityOpen: (open: boolean) => void;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}
