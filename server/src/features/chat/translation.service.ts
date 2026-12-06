import crypto from 'crypto';
import { env } from '../../config/env';
import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';
import { getEffectiveUserPlan, type SubscriptionPlanMeta } from '../billing/order.service';
import { computeBoostTier, getColonyBoostStatus } from '../community/boost-reset.service';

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

export const FREE_DAILY_MANUAL_TRANSLATE_LIMIT = 20;
export const COLONY_LV1_AUTO_TRANSLATE_CHANNELS = 2;
const MAX_BATCH_SIZE = 12;
const MAX_ITEM_CHARS = 1200;
const MEMORY_CACHE_LIMIT = 5000;

const LANG_NAME_MAP: Record<SupportedTranslateLang, string> = {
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

interface ServerCacheRecord {
  translatedText: string;
  detectedLang: string;
  cachedAt: number;
}

const publicTranslationMemoryCache = new Map<string, ServerCacheRecord>();
const translateQuotaLocks = new Map<string, Promise<unknown>>();

async function withTranslateQuotaLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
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

async function readPersistentColonyCache(hash: string): Promise<ServerCacheRecord | null> {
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

async function writePersistentColonyCache(hash: string, entry: ServerCacheRecord): Promise<void> {
  setMemoryCacheEntry(hash, entry);
  try {
    await kvSet(`chat_tr_${hash}`, entry);
  } catch {}
}

export async function getColonyBoostTierSafe(colonyId?: string | null): Promise<number> {
  const cleanId = String(colonyId || '').trim();
  if (!cleanId) return 0;

  try {
    const status = await getColonyBoostStatus(cleanId);
    if (status && typeof status.boostTier === 'number') {
      return status.boostTier;
    }
  } catch {}

  try {
    const hubs = await kvGet<any[]>('colony_hubs_kv', []);
    if (Array.isArray(hubs)) {
      const found = hubs.find((h) => String(h?.id) === cleanId);
      if (found) {
        if (typeof found.boostTier === 'number' && found.boostTier > 0) return found.boostTier;
        if (typeof found.boostsCount === 'number') return computeBoostTier(found.boostsCount);
      }
    }
  } catch {}

  try {
    const rows = await dbQuery<{ boost_tier: number; boosts_count: number }>(
      'SELECT boost_tier, boosts_count FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
      [cleanId]
    );
    if (rows[0]) {
      return Math.max(Number(rows[0].boost_tier || 0), computeBoostTier(Number(rows[0].boosts_count || 0)));
    }
  } catch {}

  return 0;
}

export async function getColonyAutoTranslateChannels(colonyId: string): Promise<string[]> {
  const cleanId = String(colonyId || '').trim();
  if (!cleanId) return [];
  const raw = await kvGet<{ channelIds?: string[] }>(`colony_auto_translate_channels_${cleanId}`, {
    channelIds: [],
  });
  return Array.isArray(raw?.channelIds)
    ? Array.from(new Set(raw.channelIds.map((c) => String(c).trim()).filter(Boolean)))
    : [];
}

export async function toggleColonyAutoTranslateChannel(params: {
  colonyId: string;
  channelId: string;
  enabled: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  statusCode?: number;
  colonyBoostTier: number;
  enabledChannels: string[];
  maxChannels: number | null;
}> {
  const colonyBoostTier = await getColonyBoostTierSafe(params.colonyId);
  if (colonyBoostTier < 1) {
    return {
      ok: false,
      error: 'AUTO_TRANSLATE_REQUIRES_COLONY_BOOST',
      statusCode: 403,
      colonyBoostTier,
      enabledChannels: [],
      maxChannels: 0,
    };
  }

  const maxChannels = colonyBoostTier >= 2 ? null : COLONY_LV1_AUTO_TRANSLATE_CHANNELS;
  const current = await getColonyAutoTranslateChannels(params.colonyId);

  let next = current;
  if (params.enabled) {
    if (!current.includes(params.channelId)) {
      if (maxChannels !== null && current.length >= maxChannels) {
        return {
          ok: false,
          error: 'COLONY_AUTO_TRANSLATE_SLOTS_FULL',
          statusCode: 403,
          colonyBoostTier,
          enabledChannels: current,
          maxChannels,
        };
      }
      next = [...current, params.channelId];
    }
  } else {
    next = current.filter((c) => c !== params.channelId);
  }

  await kvSet(`colony_auto_translate_channels_${params.colonyId}`, {
    channelIds: next,
    updatedAt: new Date().toISOString(),
  });

  return {
    ok: true,
    colonyBoostTier,
    enabledChannels: next,
    maxChannels,
  };
}

export async function getTranslationStatusForUser(params: {
  userId: string;
  colonyId?: string;
  channelId?: string;
}): Promise<TranslationStatusPayload> {
  const todayKey = new Date().toISOString().slice(0, 10);
  const plan = await getEffectiveUserPlan(params.userId).catch(() => 'free' as const);
  const isPaid = plan !== 'free';
  const saved = await kvGet<{ dateKey?: string; used?: number }>(`chat_tr_quota_${params.userId}`, {
    dateKey: todayKey,
    used: 0,
  });
  const usedToday = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;

  let colonyBoostTier = 0;
  let enabledColonyChannels: string[] = [];
  if (params.colonyId) {
    [colonyBoostTier, enabledColonyChannels] = await Promise.all([
      getColonyBoostTierSafe(params.colonyId),
      getColonyAutoTranslateChannels(params.colonyId),
    ]);
  }

  const maxColonyAutoChannels =
    colonyBoostTier >= 2 ? null : colonyBoostTier >= 1 ? COLONY_LV1_AUTO_TRANSLATE_CHANNELS : 0;
  const isChannelAutoTranslateEnabled = Boolean(
    colonyBoostTier >= 1 &&
      params.channelId &&
      (colonyBoostTier >= 2 || enabledColonyChannels.includes(params.channelId))
  );

  return {
    plan,
    manualQuotaLimit: isPaid ? null : FREE_DAILY_MANUAL_TRANSLATE_LIMIT,
    manualUsedToday: usedToday,
    manualRemaining: isPaid
      ? null
      : Math.max(0, FREE_DAILY_MANUAL_TRANSLATE_LIMIT - usedToday),
    canAutoTranslateDm: isPaid,
    colonyBoostTier,
    maxColonyAutoChannels,
    enabledColonyChannels,
    canAutoTranslateColonyChannel: colonyBoostTier >= 1,
    isChannelAutoTranslateEnabled,
  };
}

async function translateBatchWithGroq(
  items: { key: string; text: string }[],
  targetLang: SupportedTranslateLang
): Promise<{
  results: Record<string, { translatedText: string; detectedLang: string }>;
  provider: 'groq' | 'fallback';
}> {
  const groqKey = env.ai.groqApiKey();
  const targetLangName = LANG_NAME_MAP[targetLang];

  if (!groqKey || items.length === 0) {
    const out: Record<string, { translatedText: string; detectedLang: string }> = {};
    for (const it of items) {
      out[it.key] = { translatedText: it.text, detectedLang: 'unknown' };
    }
    return { results: out, provider: 'fallback' };
  }

  const callGroqModel = async (modelId: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: modelId,
          temperature: 0.15,
          max_tokens: Math.min(2048, items.length * 220),
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: `You are a fast, accurate chat translator. Translate each message naturally into ${targetLangName} (code "${targetLang}"). Preserve @mentions, URLs, markdown formatting, emojis, and technical terms cleanly. If a message is already in ${targetLangName}, return its exact text untouched and set detectedLang="${targetLang}". Return strict JSON ONLY in shape: {"items":[{"key":"...","detectedLang":"en|id|...","translatedText":"..."}]}`,
            },
            {
              role: 'user',
              content: JSON.stringify({
                targetLang,
                items: items.map((it) => ({
                  key: it.key,
                  text: it.text.slice(0, MAX_ITEM_CHARS),
                })),
              }),
            },
          ],
        }),
      });
      return res;
    } finally {
      clearTimeout(timer);
    }
  };

  for (const modelId of ['llama-3.1-8b-instant', 'llama-3.3-70b-versatile']) {
    try {
      const res = await callGroqModel(modelId);
      if (!res.ok) continue;
      const data = (await res.json()) as any;
      const parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}');
      const arr = Array.isArray(parsed?.items) ? parsed.items : [];
      const mapped: Record<string, { translatedText: string; detectedLang: string }> = {};
      for (const row of arr) {
        if (!row?.key) continue;
        mapped[String(row.key)] = {
          translatedText: String(row.translatedText || '').trim(),
          detectedLang: String(row.detectedLang || 'unknown')
            .toLowerCase()
            .trim()
            .slice(0, 5),
        };
      }
      if (Object.keys(mapped).length > 0) {
        return { results: mapped, provider: 'groq' };
      }
    } catch {}
  }

  const fallback: Record<string, { translatedText: string; detectedLang: string }> = {};
  for (const it of items) {
    fallback[it.key] = { translatedText: it.text, detectedLang: 'unknown' };
  }
  return { results: fallback, provider: 'fallback' };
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

export async function translateChatMessages(params: {
  userId: string;
  targetLang?: string;
  scope: TranslationScope;
  mode: TranslationMode;
  colonyId?: string;
  channelId?: string;
  isE2ee?: boolean;
  items: TranslateInputItem[];
}): Promise<{
  targetLang: SupportedTranslateLang;
  translations: TranslateOutputItem[];
  quota: {
    plan: SubscriptionPlanMeta['planId'];
    usedToday: number;
    limit: number | null;
    remaining: number | null;
  };
}> {
  const targetLang = normalizeTargetLanguage(params.targetLang);
  const plan = await getEffectiveUserPlan(params.userId).catch(() => 'free' as const);
  const isPaid = plan !== 'free';

  // Enforce mode === 'auto' entitlement strictly on backend
  if (params.mode === 'auto') {
    if (params.scope === 'dm' || params.scope === 'group_dm') {
      if (!isPaid) {
        throw new TranslateEntitlementError(
          403,
          'AUTO_TRANSLATE_REQUIRES_POLLEN',
          'Auto-Translate penuh di DM & Group DM membutuhkan paket Pollen, Nectar, atau Royal.',
          { plan, requiredPlan: 'pollen' }
        );
      }
    } else if (params.scope === 'colony') {
      if (!params.colonyId || !params.channelId) {
        throw new TranslateEntitlementError(
          400,
          'MISSING_COLONY_CONTEXT',
          'colonyId dan channelId wajib dikirim untuk Auto-Translate Colony.'
        );
      }
      const colonyBoostTier = await getColonyBoostTierSafe(params.colonyId);
      if (colonyBoostTier < 1) {
        throw new TranslateEntitlementError(
          403,
          'AUTO_TRANSLATE_REQUIRES_COLONY_BOOST',
          'Auto-Translate di channel Colony membutuhkan minimal Colony Boost Level 1 (2+ Boost).',
          { colonyId: params.colonyId, colonyBoostTier, requiredBoostTier: 1 }
        );
      }
      if (colonyBoostTier === 1) {
        const enabledChannels = await getColonyAutoTranslateChannels(params.colonyId);
        if (!enabledChannels.includes(params.channelId)) {
          throw new TranslateEntitlementError(
            403,
            enabledChannels.length >= COLONY_LV1_AUTO_TRANSLATE_CHANNELS
              ? 'COLONY_AUTO_TRANSLATE_SLOTS_FULL'
              : 'COLONY_CHANNEL_AUTO_TRANSLATE_NOT_ENABLED',
            enabledChannels.length >= COLONY_LV1_AUTO_TRANSLATE_CHANNELS
              ? `Colony Boost Level 1 mendukung maksimal ${COLONY_LV1_AUTO_TRANSLATE_CHANNELS} channel Auto-Translate. Upgrade ke Level 2 (7+ Boost) untuk semua channel.`
              : 'Admin Colony perlu mengaktifkan Auto-Translate di channel ini terlebih dahulu (maks. 2 channel di Boost Level 1).',
            {
              colonyId: params.colonyId,
              colonyBoostTier,
              enabledChannels,
              maxChannels: COLONY_LV1_AUTO_TRANSLATE_CHANNELS,
            }
          );
        }
      }
    }
  }

  // Strictly skip persistent server caching for E2EE / DM / Group DM messages
  const shouldPersistServerCache = params.scope === 'colony' && !params.isE2ee;
  const boundedItems = (params.items || []).slice(0, MAX_BATCH_SIZE);

  const outputs = new Map<string, TranslateOutputItem>();
  const pendingUnique = new Map<string, { hash: string; text: string }>();

  for (const item of boundedItems) {
    const id = String(item?.id || '').trim();
    const rawText = String(item?.text || '');
    if (!id) continue;

    if (isTriviallyUntranslatable(rawText)) {
      outputs.set(id, {
        id,
        translatedText: rawText,
        detectedLang: targetLang,
        sameLanguage: true,
        cached: false,
        skipped: true,
        provider: 'skip',
      });
      continue;
    }

    const hash = computeTranslationHash(rawText, targetLang);
    if (shouldPersistServerCache) {
      const hit = await readPersistentColonyCache(hash);
      if (hit) {
        const same = hit.detectedLang === targetLang;
        outputs.set(id, {
          id,
          translatedText: hit.translatedText || rawText,
          detectedLang: hit.detectedLang || 'unknown',
          sameLanguage: same,
          cached: true,
          skipped: false,
          provider: 'cache',
        });
        continue;
      }
    }

    if (!pendingUnique.has(hash)) {
      pendingUnique.set(hash, {
        hash,
        text: normalizeTextForHash(rawText),
      });
    }
  }

  // Enforce Free manual daily quota BEFORE triggering live Groq LLM calls on cache misses
  const missCount = pendingUnique.size;
  const todayKey = new Date().toISOString().slice(0, 10);

  let usedAfter = 0;
  if (missCount > 0 && params.mode === 'manual' && !isPaid) {
    usedAfter = await withTranslateQuotaLock(params.userId, async () => {
      const saved = await kvGet<{ dateKey?: string; used?: number }>(
        `chat_tr_quota_${params.userId}`,
        { dateKey: todayKey, used: 0 }
      );
      const prevUsed = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;
      if (prevUsed + missCount > FREE_DAILY_MANUAL_TRANSLATE_LIMIT) {
        throw new TranslateEntitlementError(
          402,
          'TRANSLATION_LIMIT_REACHED',
          `Batas ${FREE_DAILY_MANUAL_TRANSLATE_LIMIT} terjemahan gratis harian Anda telah habis. Upgrade ke Pollen, Nectar, atau Royal untuk terjemahan tanpa batas.`,
          {
            plan,
            usedToday: prevUsed,
            limit: FREE_DAILY_MANUAL_TRANSLATE_LIMIT,
            remaining: Math.max(0, FREE_DAILY_MANUAL_TRANSLATE_LIMIT - prevUsed),
          }
        );
      }
      const nextUsed = prevUsed + missCount;
      await kvSet(`chat_tr_quota_${params.userId}`, {
        dateKey: todayKey,
        used: nextUsed,
      });
      return nextUsed;
    });
  } else {
    const saved = await kvGet<{ dateKey?: string; used?: number }>(
      `chat_tr_quota_${params.userId}`,
      { dateKey: todayKey, used: 0 }
    );
    usedAfter = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;
  }

  // Batch translate all unique uncached messages in ONE Groq API call
  const missArray = Array.from(pendingUnique.values()).map((entry) => ({
    key: entry.hash,
    text: entry.text,
  }));
  const batchRes = await translateBatchWithGroq(missArray, targetLang);

  // Store newly translated Colony public messages in server cache
  if (shouldPersistServerCache && batchRes.provider === 'groq') {
    await Promise.all(
      missArray.map(async (it) => {
        const resEntry = batchRes.results[it.key];
        if (!resEntry?.translatedText) return;
        await writePersistentColonyCache(it.key, {
          translatedText: resEntry.translatedText,
          detectedLang: resEntry.detectedLang || 'unknown',
          cachedAt: Date.now(),
        });
      })
    );
  }

  for (const item of boundedItems) {
    const id = String(item?.id || '').trim();
    const rawText = String(item?.text || '');
    if (!id || outputs.has(id)) continue;

    const hash = computeTranslationHash(rawText, targetLang);
    const resEntry = batchRes.results[hash];
    const detectedLang = resEntry?.detectedLang || 'unknown';
    const translatedText = (resEntry?.translatedText || rawText).trim();
    const sameLanguage =
      detectedLang === targetLang ||
      normalizeTextForHash(translatedText).toLowerCase() ===
        normalizeTextForHash(rawText).toLowerCase();

    outputs.set(id, {
      id,
      translatedText: sameLanguage ? rawText : translatedText,
      detectedLang,
      sameLanguage,
      cached: false,
      skipped: false,
      provider: batchRes.provider,
    });
  }

  return {
    targetLang,
    translations: boundedItems
      .map((it) => outputs.get(String(it?.id || '').trim()))
      .filter((x): x is TranslateOutputItem => Boolean(x)),
    quota: {
      plan,
      usedToday: usedAfter,
      limit: isPaid ? null : FREE_DAILY_MANUAL_TRANSLATE_LIMIT,
      remaining: isPaid
        ? null
        : Math.max(0, FREE_DAILY_MANUAL_TRANSLATE_LIMIT - usedAfter),
    },
  };
}
