import { api } from '@/core/network/api';
import { decryptMessage, getDecryptedCachedText, isEncryptedMessage } from '@/shared/crypto/e2ee';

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

export const SUPPORTED_TRANSLATE_LANGUAGES: readonly {
  code: SupportedTranslateLang;
  shortLabel: string;
  label: string;
}[] = [
  { code: 'id', shortLabel: 'ID', label: 'Indonesia' },
  { code: 'en', shortLabel: 'EN', label: 'English' },
  { code: 'ja', shortLabel: 'JA', label: '日本語' },
  { code: 'ko', shortLabel: 'KO', label: '한국어' },
  { code: 'zh', shortLabel: 'ZH', label: '中文' },
  { code: 'es', shortLabel: 'ES', label: 'Español' },
  { code: 'fr', shortLabel: 'FR', label: 'Français' },
  { code: 'de', shortLabel: 'DE', label: 'Deutsch' },
  { code: 'ar', shortLabel: 'AR', label: 'العربية' },
] as const;

export interface CachedMessageTranslation {
  translatedText: string;
  detectedLang: string;
  sameLanguage: boolean;
  targetLang: SupportedTranslateLang;
  cachedAt: number;
  provider?: string;
}

export interface RoomTranslatePreference {
  autoEnabled: boolean;
  targetLang: SupportedTranslateLang;
}

export interface TranslationStatusResponse {
  plan: 'free' | 'nectar_basic' | 'nectar_boost' | 'royal_enterprise';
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

const CACHE_STORAGE_KEY = 'anticeil_chat_tr_cache_v1';
const ROOM_PREF_STORAGE_KEY = 'anticeil_room_tr_prefs_v1';
const MAX_LOCAL_CACHE_ENTRIES = 500;

const memoryCache = new Map<string, CachedMessageTranslation>();
let cacheHydrated = false;

export function normalizeTranslateText(text: string): string {
  return String(text || '').trim().replace(/\s+/g, ' ');
}

export function isTriviallyUntranslatableText(text: string): boolean {
  const trimmed = normalizeTranslateText(text);
  if (!trimmed || trimmed.length < 2) return true;
  if (/^(https?:\/\/\S+|www\.\S+)$/i.test(trimmed)) return true;
  if (/^(<@[!&]?\d+>\s*)+$/.test(trimmed)) return true;
  if (/^[\p{P}\p{S}\d\s]+$/u.test(trimmed)) return true;
  if (/^```[\s\S]*```$/.test(trimmed)) return true;
  return false;
}

function fnv1aHex(str: string): string {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function buildClientCacheKey(text: string, targetLang: SupportedTranslateLang): string {
  const normalized = normalizeTranslateText(text);
  return `${targetLang}::${fnv1aHex(`${targetLang}::${normalized}`)}::${normalized.length}`;
}

function hydrateMemoryCache(): void {
  if (cacheHydrated || typeof window === 'undefined') return;
  cacheHydrated = true;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedMessageTranslation>;
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        if (v && typeof v.translatedText === 'string') {
          memoryCache.set(k, v);
        }
      }
    }
  } catch {}
}

function persistMemoryCache(): void {
  if (typeof window === 'undefined') return;
  try {
    while (memoryCache.size > MAX_LOCAL_CACHE_ENTRIES) {
      const oldestKey = memoryCache.keys().next().value;
      if (!oldestKey) break;
      memoryCache.delete(oldestKey);
    }
    const obj: Record<string, CachedMessageTranslation> = {};
    for (const [k, v] of memoryCache.entries()) {
      obj[k] = v;
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {}
}

export function getCachedClientTranslation(
  plainText: string,
  targetLang: SupportedTranslateLang,
): CachedMessageTranslation | null {
  hydrateMemoryCache();
  const key = buildClientCacheKey(plainText, targetLang);
  const entry = memoryCache.get(key) || null;
  return entry && entry.provider !== 'fallback' ? entry : null;
}

export function setCachedClientTranslation(
  plainText: string,
  entry: CachedMessageTranslation,
): void {
  hydrateMemoryCache();
  const key = buildClientCacheKey(plainText, entry.targetLang);
  memoryCache.set(key, entry);
  persistMemoryCache();
}

export function getRoomTranslatePref(
  channelId: string,
  fallbackLang: SupportedTranslateLang,
): RoomTranslatePreference {
  if (typeof window === 'undefined' || !channelId) {
    return { autoEnabled: false, targetLang: fallbackLang };
  }
  try {
    const raw = localStorage.getItem(ROOM_PREF_STORAGE_KEY);
    if (!raw) return { autoEnabled: false, targetLang: fallbackLang };
    const parsed = JSON.parse(raw) as Record<string, RoomTranslatePreference>;
    const saved = parsed?.[channelId];
    if (saved) {
      return {
        autoEnabled: Boolean(saved.autoEnabled),
        targetLang: saved.targetLang || fallbackLang,
      };
    }
  } catch {}
  return { autoEnabled: false, targetLang: fallbackLang };
}

export function saveRoomTranslatePref(
  channelId: string,
  pref: RoomTranslatePreference,
): void {
  if (typeof window === 'undefined' || !channelId) return;
  try {
    const raw = localStorage.getItem(ROOM_PREF_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, RoomTranslatePreference>) : {};
    parsed[channelId] = pref;
    localStorage.setItem(ROOM_PREF_STORAGE_KEY, JSON.stringify(parsed));
  } catch {}
}

export async function resolvePlainMessageText(
  rawContent: string,
  channelId?: string,
): Promise<{ text: string; isE2ee: boolean }> {
  if (!isEncryptedMessage(rawContent)) {
    return { text: rawContent, isE2ee: false };
  }
  const cached = getDecryptedCachedText(rawContent);
  if (cached) {
    return { text: cached, isE2ee: true };
  }
  if (channelId) {
    const res = await decryptMessage(rawContent, channelId);
    return { text: res.text, isE2ee: res.isEncrypted };
  }
  return { text: '', isE2ee: true };
}

export async function fetchTranslationStatus(params: {
  colonyId?: string;
  channelId?: string;
}): Promise<TranslationStatusResponse> {
  return api.request<TranslationStatusResponse>('GET', '/v1/chat/translate/status', undefined, {
    params,
  });
}

export async function toggleColonyChannelAutoTranslate(params: {
  colonyId: string;
  channelId: string;
  enabled: boolean;
}): Promise<{
  success: boolean;
  colonyBoostTier: number;
  enabledChannels: string[];
  maxChannels: number | null;
}> {
  return api.request(
    'POST',
    `/v1/colony/colonies/${encodeURIComponent(params.colonyId)}/channels/${encodeURIComponent(params.channelId)}/auto-translate`,
    { enabled: params.enabled },
  );
}

export async function requestChatTranslations(params: {
  targetLang: SupportedTranslateLang;
  scope: 'colony' | 'dm' | 'group_dm';
  mode: 'manual' | 'auto';
  colonyId?: string;
  channelId?: string;
  items: { id: string; plainText: string; isE2ee?: boolean }[];
}): Promise<{
  results: Record<string, CachedMessageTranslation>;
  quota?: { usedToday: number; limit: number | null; remaining: number | null };
}> {
  const results: Record<string, CachedMessageTranslation> = {};
  const uncached: { id: string; text: string; plainText: string }[] = [];
  let hasE2ee = false;

  for (const item of params.items) {
    if (item.isE2ee) hasE2ee = true;
    if (isTriviallyUntranslatableText(item.plainText)) {
      results[item.id] = {
        translatedText: item.plainText,
        detectedLang: params.targetLang,
        sameLanguage: true,
        targetLang: params.targetLang,
        cachedAt: Date.now(),
        provider: 'skip',
      };
      continue;
    }

    const cached = getCachedClientTranslation(item.plainText, params.targetLang);
    if (cached) {
      results[item.id] = cached;
      continue;
    }

    uncached.push({ id: item.id, text: item.plainText, plainText: item.plainText });
  }

  if (uncached.length === 0) {
    return { results };
  }

  // Send uncached items in batches of at most 12 per request
  let latestQuota: { usedToday: number; limit: number | null; remaining: number | null } | undefined;
  for (let i = 0; i < uncached.length; i += 12) {
    const chunk = uncached.slice(i, i + 12);
    const res = await api.request<{
      targetLang: SupportedTranslateLang;
      translations: Array<{
        id: string;
        translatedText: string;
        detectedLang: string;
        sameLanguage: boolean;
        cached: boolean;
        skipped: boolean;
        provider: string;
      }>;
      quota?: { usedToday: number; limit: number | null; remaining: number | null };
    }>('POST', '/v1/chat/translate', {
      targetLang: params.targetLang,
      scope: params.scope,
      mode: params.mode,
      colonyId: params.colonyId,
      channelId: params.channelId,
      isE2ee: hasE2ee || params.scope !== 'colony',
      items: chunk.map((c) => ({ id: c.id, text: c.text })),
    });

    if (res.quota) latestQuota = res.quota;

    const srcById = new Map(chunk.map((c) => [c.id, c.plainText]));
    for (const tr of res.translations || []) {
      const entry: CachedMessageTranslation = {
        translatedText: tr.translatedText,
        detectedLang: tr.detectedLang,
        sameLanguage: Boolean(tr.sameLanguage),
        targetLang: params.targetLang,
        cachedAt: Date.now(),
        provider: tr.provider,
      };
      results[tr.id] = entry;
      const srcText = srcById.get(tr.id);
      if (srcText && !tr.skipped && tr.provider !== 'fallback') {
        setCachedClientTranslation(srcText, entry);
      }
    }
  }

  return { results, quota: latestQuota };
}
