import type React from 'react';
import type { ColonyChannel, ColonyMember, Colony } from '@/features/chat/domain/entities/chat-types';

export interface UseChatMembersProps {
  members: ColonyMember[];
  currentUser: any;
  activeColony: Colony | null;
  activeChannel: ColonyChannel | null;
  isHome: boolean;
  friendsList: any[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setHomeView: (view: any) => void;
  setIsMobileChannelsOpen: (open: boolean) => void;
  setIsMobileMembersOpen: (open: boolean) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}
