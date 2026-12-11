import type { Dispatch, SetStateAction } from 'react';
import type { Colony, ColonyChannel, ColonyMessage } from '@/features/chat/domain/entities/chat-types';

export interface ColonySocketContext {
  socket: any;
  activeChannelId: string;
  setMessagesMap: Dispatch<SetStateAction<Record<string, ColonyMessage[]>>>;
  setChannels: Dispatch<SetStateAction<ColonyChannel[]>>;
  setActiveChannelId: Dispatch<SetStateAction<string>>;
  setActiveCallCounts?: Dispatch<SetStateAction<Record<string, number>>>;
  setColonies?: Dispatch<SetStateAction<Colony[]>>;
  activeColonyId?: string;
  setActiveColonyId?: (id: string) => void;
  currentUser?: any;
  activeRingChannels: Set<string>;
}
