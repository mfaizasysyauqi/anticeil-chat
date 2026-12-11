import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, type SubscriptionPlanMeta } from '../../../billing/data/repositories/order.service';
import { computeBoostTier, getColonyBoostStatus } from '../../../community/data/repositories/boost-reset.service';
import { MEMORY_CACHE_LIMIT } from './translation.constants';
import { ServerCacheRecord, SupportedTranslateLang } from '../../domain/entities/translation.types';

const publicTranslationMemoryCache = new Map<string, ServerCacheRecord>();

const translateQuotaLocks = new Map<string, Promise<unknown>>();

export async function withTranslateQuotaLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const prev = translateQuotaLocks.get(userId) || Promise.resolve();
  const next = prev.then(fn, fn);
  translateQuotaLocks.set(userId, next.catch(() => undefined));
  try {
    return await next;
  } finally {
    if (translateQuotaLocks.get(userId) === next) {
      translateQuotaLocks.delete(userId);
    }
  }
}

export function normalizeTargetLanguage(raw?: string | null): SupportedTranslateLang {
  const cleaned = String(raw || 'id')
    .toLowerCase()
    .trim()
    .slice(0, 5);
  if (cleaned.startsWith('en')) return 'en';
  if (cleaned.startsWith('ja')) return 'ja';
  if (cleaned.startsWith('ko')) return 'ko';
  if (cleaned.startsWith('zh')) return 'zh';
  if (cleaned.startsWith('es')) return 'es';
  if (cleaned.startsWith('fr')) return 'fr';
  if (cleaned.startsWith('de')) return 'de';
  if (cleaned.startsWith('ar')) return 'ar';
  return 'id';
}

export function normalizeTextForHash(text: string): string {
  return String(text || '').trim().replace(/\s+/g, ' ');
}

export function computeTranslationHash(text: string, targetLang: SupportedTranslateLang): string {
  return crypto
    .createHash('sha256')
    .update(`${targetLang}::${normalizeTextForHash(text)}`)
    .digest('hex');
}

export function isTriviallyUntranslatable(text: string): boolean {
  const trimmed = normalizeTextForHash(text);
  if (!trimmed || trimmed.length < 2) return true;
  if (/^(https?:\/\/\S+|www\.\S+)$/i.test(trimmed)) return true;
  if (/^(<@[!&]?\d+>\s*)+$/.test(trimmed)) return true;
  if (/^[\p{P}\p{S}\d\s]+$/u.test(trimmed)) return true;
  if (/^```[\s\S]*```$/.test(trimmed)) return true;
  return false;
}

function setMemoryCacheEntry(hash: string, entry: ServerCacheRecord): void {
  if (publicTranslationMemoryCache.size >= MEMORY_CACHE_LIMIT) {
    const oldestKey = publicTranslationMemoryCache.keys().next().value;
    if (oldestKey) publicTranslationMemoryCache.delete(oldestKey);
  }
  publicTranslationMemoryCache.set(hash, entry);
}

export async function readPersistentColonyCache(hash: string): Promise<ServerCacheRecord | null> {
  const mem = publicTranslationMemoryCache.get(hash);
  if (mem) return mem;
  try {
    const stored = await kvGet<ServerCacheRecord | null>(`chat_tr_${hash}`, null);
    if (stored && typeof stored.translatedText === 'string') {
      setMemoryCacheEntry(hash, stored);
      return stored;
    }
  } catch {}
  return null;
}

export async function writePersistentColonyCache(hash: string, entry: ServerCacheRecord): Promise<void> {
  setMemoryCacheEntry(hash, entry);
  try {
    await kvSet(`chat_tr_${hash}`, entry);
  } catch {}
}
