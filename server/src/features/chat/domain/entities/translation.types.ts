export type SupportedTranslateLang =
  | 'id'
  | 'en'
  | 'ja'
  | 'ko'
  | 'zh'
  | 'es'
  | 'fr'
  | 'de'
  | 'ar';

export type TranslationScope = 'colony' | 'dm' | 'group_dm';

export type TranslationMode = 'manual' | 'auto';

export interface TranslateInputItem {
  id: string;
  text: string;
}

export interface TranslateOutputItem {
  id: string;
  translatedText: string;
  detectedLang: string;
  sameLanguage: boolean;
  cached: boolean;
  skipped: boolean;
  provider: 'cache' | 'groq' | 'skip' | 'fallback';
}

export type TranslationPlanId = 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';

export interface TranslationStatusPayload {
  plan: TranslationPlanId;
  manualQuotaLimit: number | null;
  manualUsedToday: number;
  manualRemaining: number | null;
  canAutoTranslateDm: boolean;
  colonyBoostTier: number;
  maxColonyAutoChannels: number | null;
  enabledColonyChannels: string[];
  canAutoTranslateColonyChannel: boolean;
  isChannelAutoTranslateEnabled: boolean;
}

export interface ServerCacheRecord {
  translatedText: string;
  detectedLang: string;
  cachedAt: number;
}

export class TranslateEntitlementError extends Error {
  statusCode: number;
  code: string;
  details: Record<string, any>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details: Record<string, any> = {}
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export interface TranslateChatMessagesParams {
  userId: string;
  targetLang?: string;
  scope: TranslationScope;
  mode: TranslationMode;
  colonyId?: string;
  channelId?: string;
  isE2ee?: boolean;
  items: TranslateInputItem[];
}

export interface TranslateQuotaSummary {
  plan: TranslationPlanId;
  usedToday: number;
  limit: number | null;
  remaining: number | null;
}

export interface TranslateChatMessagesResult {
  targetLang: SupportedTranslateLang;
  translations: TranslateOutputItem[];
  quota: TranslateQuotaSummary;
}

export interface ToggleColonyAutoTranslateResult {
  ok: boolean;
  error?: string;
  statusCode?: number;
  colonyBoostTier: number;
  enabledChannels: string[];
  maxChannels: number | null;
}
