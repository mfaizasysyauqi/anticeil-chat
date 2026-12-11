import type React from 'react';
import type { ColonyChannel, ColonyMessage, ColonyThread } from '@/features/chat/domain/entities/chat-types';

export interface ForumChannelViewProps {
  activeChannel: ColonyChannel | null;
  activeThread: ColonyThread | null;
  setActiveThread: (thread: ColonyThread | null) => void;
  channelThreadsList: ColonyThread[];
  threadMessages: ColonyMessage[];
  forumSearchQuery: string;
  setForumSearchQuery: (query: string) => void;
  forumSort: 'active' | 'newest';
  setForumSort: (sort: 'active' | 'newest') => void;
  isForumComposerOpen: boolean;
  setIsForumComposerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  forumNewTitle: string;
  setForumNewTitle: (title: string) => void;
  forumNewMessage: string;
  setForumNewMessage: (msg: string) => void;
  isSubmittingForumPost: boolean;
  onCreateForumPost: (e: React.FormEvent) => void;
  threadInputText: string;
  setThreadInputText: (text: string) => void;
  onSendThreadMessage: (e: React.FormEvent) => void;
  channelPaddingClass?: string;
  t: (key: string, params?: Record<string, any>) => string;
}
