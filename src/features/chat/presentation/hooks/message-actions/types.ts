import type React from 'react';
import type {
  ColonyChannel,
  Colony,
  ColonyMember,
  ColonyMessage,
} from '@/features/chat/domain/entities/chat-types';

export interface UseMessageActionsOptions {
  currentUser: any;
  activeChannel: ColonyChannel | null;
  activeColony?: Colony | null;
  members: ColonyMember[];
  allFriends?: any[];
  inputText: string;
  setInputText: React.Dispatch<React.SetStateAction<string>>;
  stagedAttachment: any;
  setStagedAttachment: (att: any) => void;
  stagedAttachments?: any[];
  setStagedAttachments?: React.Dispatch<React.SetStateAction<any[]>>;
  messagesMap: Record<string, ColonyMessage[]>;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  setPinnedMessages: React.Dispatch<React.SetStateAction<ColonyMessage[]>>;
  setIsMediaPickerOpen: (open: boolean) => void;
  setIsGiftModalOpen: (open: boolean) => void;
  setIsPinnedPopoverOpen: (open: boolean) => void;
  setAuthFeatureInfo: (info: { title: string; desc: string }) => void;
  setIsAuthRequiredOpen: (open: boolean) => void;
  replyingToMessage?: ColonyMessage | null;
  setReplyingToMessage?: React.Dispatch<React.SetStateAction<ColonyMessage | null>>;
  createCalendarEvent: (event: any) => Promise<any>;
  t: (key: string, params?: Record<string, any>) => string;
}
