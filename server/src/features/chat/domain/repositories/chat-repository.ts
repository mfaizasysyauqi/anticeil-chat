import type {
  SupportedTranslateLang,
  TranslateChatMessagesParams,
  TranslateChatMessagesResult,
  TranslationStatusPayload,
  ToggleColonyAutoTranslateResult,
} from '../entities/translation.types';

export interface GetTranslationStatusParams {
  userId: string;
  colonyId?: string;
  channelId?: string;
}

export interface ToggleColonyAutoTranslateParams {
  colonyId: string;
  channelId: string;
  enabled: boolean;
}

export interface ChatRepository {
  translateMessages: (params: TranslateChatMessagesParams) => Promise<TranslateChatMessagesResult>;
  getTranslationStatus: (params: GetTranslationStatusParams) => Promise<TranslationStatusPayload>;
  getColonyBoostTier: (colonyId?: string | null) => Promise<number>;
  getColonyAutoTranslateChannels: (colonyId: string) => Promise<string[]>;
  toggleColonyAutoTranslateChannel: (
    params: ToggleColonyAutoTranslateParams
  ) => Promise<ToggleColonyAutoTranslateResult>;
  normalizeTargetLanguage: (raw?: string | null) => SupportedTranslateLang;
  normalizeTextForHash: (text: string) => string;
  computeTranslationHash: (text: string, targetLang: SupportedTranslateLang) => string;
  isTriviallyUntranslatable: (text: string) => boolean;
}
