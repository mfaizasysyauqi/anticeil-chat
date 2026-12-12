import type { ColonyMessage, DiscordPollData } from '../entities/chat-types';
import type { DiscordGifItem } from '@/shared/contracts/media/anticeil-media-data';

export type SendMessagePayload = Partial<ColonyMessage> & {
  isGameInvite?: boolean;
  isAgeRestrictedCommand?: boolean;
  isSpam?: boolean;
  sensitivity?: 'mature' | 'graphic';
};

export interface EditedMessageResult {
  success: boolean;
  id: string;
  content: string;
  editedAt: string;
}

export interface MessageReactionResult {
  id: string;
  channelId?: string;
  reactions: Record<string, string[]>;
  superReactions?: Record<string, string[]>;
}

export interface PollVoteResult {
  id: string;
  channelId?: string;
  poll?: DiscordPollData;
}

export interface ChatRepository {
  getMessages: (
    channelId: string,
    opts?: { before?: string; limit?: number },
  ) => Promise<ColonyMessage[]>;
  sendMessage: (channelId: string, payload: SendMessagePayload) => Promise<ColonyMessage>;
  editMessage: (messageId: string, content: string, channelId?: string) => Promise<EditedMessageResult>;
  deleteMessage: (messageId: string, scope?: 'me' | 'everyone') => Promise<{ success: boolean; id: string }>;
  toggleReaction: (
    messageId: string,
    emoji: string,
    userId: string,
    isSuper?: boolean,
  ) => Promise<MessageReactionResult>;
  votePoll: (
    messageId: string,
    answerIds: (string | number)[],
    userId: string,
    channelId?: string,
  ) => Promise<PollVoteResult>;
  getPinnedMessages: (channelId: string) => Promise<ColonyMessage[]>;
  togglePinMessage: (messageId: string, channelId: string, userName?: string) => Promise<ColonyMessage>;
  claimGift: (messageId: string, userName?: string) => Promise<{ success: boolean }>;
  searchGifs: (query?: string, limit?: number) => Promise<DiscordGifItem[]>;
}
