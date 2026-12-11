import type React from 'react';
import type { MessageTranslationViewState } from '@/features/chat/presentation/hooks/use-chat-translations';
import type { ColonyChannel, ColonyMessage } from '@/features/chat/domain/entities/chat-types';

export interface MessageItemProps {
  msg: ColonyMessage;
  currentUser: any;
  activeChannel: ColonyChannel | null;
  activeColony?: any;
  friendsList?: any[];
  claimedGifts: Record<string, boolean>;
  setClaimedGifts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onToggleReaction: (messageId: string, emoji: string, opts?: { isSuper?: boolean }) => void;
  onTogglePin: (messageId: string) => void;
  onReply?: (message: ColonyMessage) => void;
  onStartThread: (initialName: string, initialContent: string) => void;
  onEditMessage?: (messageId: string, newContent: string) => void;
  onDeleteMessage: (messageId: string, scope?: 'me' | 'everyone') => void;
  onJoinActivity?: (appId: string, channelId?: string) => void;
  onJumpToMessage?: (messageId: string) => void;
  activeActivityAppId?: string | null;
  activeCallChannelId?: string | null;
  members?: any[];
  allMessages?: ColonyMessage[];
  translationEntry?: MessageTranslationViewState;
  isTranslating?: boolean;
  onTranslateMessage?: (msg: ColonyMessage) => void;
  onHideTranslation?: (messageId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}
