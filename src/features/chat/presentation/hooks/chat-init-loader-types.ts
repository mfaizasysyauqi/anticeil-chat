import type React from 'react';
import type {
  Colony,
  ColonyChannel,
  ColonyMember,
  ColonyMessage,
  ColonyThread,
  ColonyChannelNotification,
} from '@/features/chat/domain/entities/chat-types';

export interface UseChatInitLoaderProps {
  currentUser: any;
  activeColonyId: string;
  activeChannelId: string;
  colonyChannels: ColonyChannel[];
  members: ColonyMember[];
  activeCallCounts: Record<string, number>;
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setMembers: React.Dispatch<React.SetStateAction<ColonyMember[]>>;
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: React.Dispatch<React.SetStateAction<string>>;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  setSelectedActivityAppId: (appId: string | null) => void;
  setIsActivityOpen: (open: boolean) => void;
  setMessagesMap: React.Dispatch<
    React.SetStateAction<Record<string, ColonyMessage[]>>
  >;
  setPinnedMessages: React.Dispatch<React.SetStateAction<ColonyMessage[]>>;
  setChannelNotification: (notif: ColonyChannelNotification) => void;
  setChannelThreads: React.Dispatch<React.SetStateAction<ColonyThread[]>>;
  setThreadsMap: React.Dispatch<
    React.SetStateAction<Record<string, ColonyThread[]>>
  >;
  setSubscriptionPlan?: (plan: string) => void;
  setUnreadCounts?: React.Dispatch<React.SetStateAction<Record<string, number | string>>>;
  handleJoinColony: (inviteCode: string) => void;
  onOpenInvitePreview?: (inviteCode: string) => void;
}
