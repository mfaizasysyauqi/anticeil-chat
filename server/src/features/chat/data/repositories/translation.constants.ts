import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, type SubscriptionPlanMeta } from '../../../billing/data/repositories/order.service';
import { computeBoostTier, getColonyBoostStatus } from '../../../community/data/repositories/boost-reset.service';
import { SupportedTranslateLang } from '../../domain/entities/translation.types';

export const FREE_DAILY_MANUAL_TRANSLATE_LIMIT = 20;

export const COLONY_LV1_AUTO_TRANSLATE_CHANNELS = 2;

export const MAX_BATCH_SIZE = 12;

export const MAX_ITEM_CHARS = 1200;

export const MEMORY_CACHE_LIMIT = 5000;

export const LANG_NAME_MAP: Record<SupportedTranslateLang, string> = {
  id: 'Indonesian',
  en: 'English',
  ja: 'Japanese',
  ko: 'Korean',
  zh: 'Simplified Chinese',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  ar: 'Arabic',
};
