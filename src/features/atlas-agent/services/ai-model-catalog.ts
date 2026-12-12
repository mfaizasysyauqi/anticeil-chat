import type { AiModelOption, AiProviderId } from '@/features/atlas-agent/domain/entities/index';
import { translate as t } from '@/core/i18n';
import { hasProAiModelAccess } from '@/shared/contracts/billing/plan-entitlements';
import { getProviderMeta } from './ai-provider-catalog';

const STORAGE_KEY_GROQ_KEY = 'anticeil_groq_api_key';
const STORAGE_KEY_AI_VERIFIED_MODELS = 'anticeil_ai_verified_models_v1';
const STORAGE_KEY_AI_PROVIDER_KEYS = 'anticeil_ai_provider_keys_v1';

export const DEFAULT_GROQ_API_KEY = '';
export const DEFAULT_AI_MODEL = 'openrouter/meta/muse-ember-1.1:free';
export const DEFAULT_STANDARD_AI_MODEL = 'openrouter/meta/muse-ember-1.1:free';
export const DEFAULT_AI_PROVIDER: AiProviderId = 'openrouter';
export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const ATLAS_AI_PROXY_PATH = '/v1/atlas/ai/chat';

export const STANDARD_AI_MODELS: AiModelOption[] = [
  {
    id: 'openrouter/meta/muse-ember-1.1:free',
    name: 'Muse Ember 1.1',
    desc: 'Model AI untuk percakapan dan tool call',
    provider: 'openrouter',
  },
];

export const PRO_AI_MODELS: AiModelOption[] = [];

export function getPlanAiModels(): AiModelOption[] {
  return hasProAiModelAccess() ? [...PRO_AI_MODELS, ...STANDARD_AI_MODELS] : [...STANDARD_AI_MODELS];
}

export function getStoredProviderKey(provider: AiProviderId): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_PROVIDER_KEYS);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, string>;
      if (map[provider]) return map[provider];
    }
  } catch {}
  if (provider === 'groq') {
    const legacy = localStorage.getItem(STORAGE_KEY_GROQ_KEY);
    if (legacy) return legacy;
    return (import.meta as any).env?.VITE_GROQ_API_KEY || DEFAULT_GROQ_API_KEY;
  }
  return '';
}

export function saveStoredProviderKey(provider: AiProviderId, apiKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_PROVIDER_KEYS);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[provider] = apiKey.trim();
    localStorage.setItem(STORAGE_KEY_AI_PROVIDER_KEYS, JSON.stringify(map));
  } catch {}
  if (provider === 'groq') {
    localStorage.setItem(STORAGE_KEY_GROQ_KEY, apiKey.trim());
  }
}

export const GROQ_DEFAULT_VERIFIED_MODELS: AiModelOption[] = [
  { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq)', desc: 'Paling cerdas, akurat, dan mendukung pemanggilan fungsi kompleks', provider: 'groq' },
  { id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B (Groq)', desc: 'Kecepatan inferensi super cepat (< 200ms)', provider: 'groq' },
  { id: 'qwen/qwen3.8-27b', name: 'Qwen 3.8 27B', desc: 'Model multilingual tangguh untuk instruksi percakapan', provider: 'groq' },
];

export function getVerifiedModelsForProvider(provider: AiProviderId): AiModelOption[] {
  if (typeof window === 'undefined') {
    return provider === 'groq' ? GROQ_DEFAULT_VERIFIED_MODELS : [];
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_VERIFIED_MODELS);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, AiModelOption[]>;
      if (Array.isArray(parsed[provider])) {
        return parsed[provider];
      }
    }
  } catch {}
  return provider === 'groq' ? GROQ_DEFAULT_VERIFIED_MODELS : [];
}

export function saveVerifiedModelsForProvider(provider: AiProviderId, models: AiModelOption[]): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_VERIFIED_MODELS);
    const parsed = raw ? (JSON.parse(raw) as Record<string, AiModelOption[]>) : {};
    parsed[provider] = models;
    localStorage.setItem(STORAGE_KEY_AI_VERIFIED_MODELS, JSON.stringify(parsed));
  } catch {}
}

export function getAvailableModelsForConfig(): AiModelOption[] {
  return getPlanAiModels();
}

const NON_CHAT_MODEL_PATTERN =
  /(whisper|tts|dall-e|embedding|moderation|imagen|veo|aqa|babbage|davinci|audio|realtime|transcribe|speech|guard|safeguard|prompt-guard|ocr|sora|rerank|embed)/i;

const PERPLEXITY_MODELS: AiModelOption[] = [
  { id: 'sonar-pro', name: 'Sonar Pro', desc: 'Perplexity • Terverifikasi aktif', provider: 'perplexity' },
  { id: 'sonar', name: 'Sonar', desc: 'Perplexity • Terverifikasi aktif', provider: 'perplexity' },
  { id: 'sonar-reasoning-pro', name: 'Sonar Reasoning Pro', desc: 'Perplexity • Terverifikasi aktif', provider: 'perplexity' },
  { id: 'sonar-deep-research', name: 'Sonar Deep Research', desc: 'Perplexity • Terverifikasi aktif', provider: 'perplexity' },
];

export async function verifyAndFilterProviderModels(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
): Promise<{ ok: boolean; models: AiModelOption[]; message: string }> {
  const meta = getProviderMeta(provider);
  const cleanKey = apiKey.trim();
  const cleanBase = (baseUrl || meta.defaultBaseUrl).trim().replace(/\/+$/, '');

  if (!cleanKey && !meta.keyOptional) {
    saveVerifiedModelsForProvider(provider, []);
    return { ok: false, models: [], message: t('Masukkan API Key terlebih dahulu.') };
  }

  if (!cleanBase) {
    saveVerifiedModelsForProvider(provider, []);
    return { ok: false, models: [], message: t('Masukkan Base URL endpoint terlebih dahulu.') };
  }

  try {
    const headers: Record<string, string> = {};
    if (meta.apiFormat === 'anthropic') {
      headers['x-api-key'] = cleanKey;
      headers['anthropic-version'] = '2023-06-01';
      headers['anthropic-dangerous-direct-browser-access'] = 'true';
    } else if (cleanKey) {
      headers.Authorization = `Bearer ${cleanKey}`;
    }

    if (provider === 'perplexity') {
      const probe = await fetch(`${cleanBase}/chat/completions`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'sonar',
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
        }),
      });
      if (!probe.ok) {
        const errData = await probe.json().catch(() => ({}));
        saveVerifiedModelsForProvider(provider, []);
        return {
          ok: false,
          models: [],
          message: errData?.error?.message || t('Gagal memverifikasi {{name}} (HTTP {{status}}).', { name: meta.name, status: probe.status }),
        };
      }
      saveVerifiedModelsForProvider(provider, PERPLEXITY_MODELS);
      return {
        ok: true,
        models: PERPLEXITY_MODELS,
        message: t('Koneksi berhasil! {{count}} model {{provider}} aktif dan siap digunakan.', { count: PERPLEXITY_MODELS.length, provider: meta.shortName }),
      };
    }

    const res = await fetch(`${cleanBase}/models`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      saveVerifiedModelsForProvider(provider, []);
      return {
        ok: false,
        models: [],
        message:
          errData?.error?.message ||
          t('Gagal memverifikasi {{name}} (HTTP {{status}}). Periksa API Key atau Base URL.', { name: meta.name, status: res.status }),
      };
    }

    const data = await res.json().catch(() => ({}));
    const rawList: any[] = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.models)
      ? data.models
      : Array.isArray(data)
      ? data
      : [];

    const filtered: AiModelOption[] = rawList
      .map((item) => {
        const rawId = String(item?.id || item?.name || '').trim();
        const normalizedId = provider === 'gemini' ? rawId.replace(/^models\//, '') : rawId;
        const displayName = String(item?.display_name || item?.name || normalizedId).replace(/^models\//, '');
        return {
          id: normalizedId,
          name: displayName,
          desc: t('{{provider}} • Terverifikasi aktif', { provider: meta.shortName }),
          provider,
        };
      })
      .filter((m) => m.id && !NON_CHAT_MODEL_PATTERN.test(m.id))
      .slice(0, 80);

    if (filtered.length === 0) {
      saveVerifiedModelsForProvider(provider, []);
      return {
        ok: false,
        models: [],
        message: t('Koneksi ke {{name}} berhasil, tetapi tidak ada model chat yang tersedia untuk kunci ini.', { name: meta.name }),
      };
    }

    saveVerifiedModelsForProvider(provider, filtered);
    return {
      ok: true,
      models: filtered,
      message: t('Koneksi berhasil! {{count}} model {{provider}} aktif dan siap digunakan.', { count: filtered.length, provider: meta.shortName }),
    };
  } catch {
    saveVerifiedModelsForProvider(provider, []);
    return {
      ok: false,
      models: [],
      message: t('Koneksi ke {{name}} gagal atau terblokir CORS/jaringan.', { name: meta.name }),
    };
  }
}
