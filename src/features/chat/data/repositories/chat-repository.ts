import { messagesApi } from '@/shared/api/chat/messages-api';
import type { ChatRepository } from '../../domain/repositories/chat-repository';

export const chatRepository: ChatRepository = {
  getMessages: (channelId, opts) => messagesApi.getMessages(channelId, opts),
  sendMessage: (channelId, payload) => messagesApi.sendMessage(channelId, payload),
  editMessage: (messageId, content, channelId) =>
    messagesApi.editMessage(messageId, content, channelId),
  deleteMessage: (messageId, scope) => messagesApi.deleteMessage(messageId, scope),
  toggleReaction: (messageId, emoji, userId, isSuper) =>
    messagesApi.toggleReaction(messageId, emoji, userId, isSuper),
  votePoll: (messageId, answerIds, userId, channelId) =>
    messagesApi.votePoll(messageId, answerIds, userId, channelId),
  getPinnedMessages: (channelId) => messagesApi.getPinnedMessages(channelId),
  togglePinMessage: (messageId, channelId, userName) =>
    messagesApi.togglePinMessage(messageId, channelId, userName),
  claimGift: (messageId, userName) => messagesApi.claimGift(messageId, userName),
  searchGifs: (query, limit) => messagesApi.searchGifs(query, limit),
};
