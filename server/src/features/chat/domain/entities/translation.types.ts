import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, type SubscriptionPlanMeta } from '../../../billing/data/repositories/order.service';
import { computeBoostTier, getColonyBoostStatus } from '../../../community/data/repositories/boost-reset.service';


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

export interface TranslationStatusPayload {
  plan: SubscriptionPlanMeta['planId'];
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
