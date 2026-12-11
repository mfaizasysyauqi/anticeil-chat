import type { ChatRepository } from '../../domain/repositories/chat-repository';
import {
  computeTranslationHash,
  isTriviallyUntranslatable,
  normalizeTargetLanguage,
  normalizeTextForHash,
} from './translation.cache';
import {
  getColonyAutoTranslateChannels,
  getColonyBoostTierSafe,
  toggleColonyAutoTranslateChannel,
} from './translation.colony';
import { getTranslationStatusForUser } from './translation.status';
import { translateChatMessages } from './translation.translate';

export const chatRepository: ChatRepository = {
  translateMessages: translateChatMessages,
  getTranslationStatus: getTranslationStatusForUser,
  getColonyBoostTier: getColonyBoostTierSafe,
  getColonyAutoTranslateChannels,
  toggleColonyAutoTranslateChannel,
  normalizeTargetLanguage,
  normalizeTextForHash,
  computeTranslationHash,
  isTriviallyUntranslatable,
};
