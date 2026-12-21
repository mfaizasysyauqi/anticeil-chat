import type { AiEffortLevel, AiEffortOption, AiModelOption, AiProviderId } from '@/shared/contracts/atlas-agent/index';
import { translate as t } from '@/core/i18n';
import { hasByokAccess } from '@/shared/contracts/billing/plan-entitlements';
import { AI_PROVIDERS, getProviderMeta } from './ai-provider-catalog';
import { byokFetch, isRecord, readJsonError } from './byok-http';

const STORAGE_KEY_GROQ_KEY = 'anticeil_groq_api_key';
const STORAGE_KEY_AI_VERIFIED_MODELS = 'anticeil_ai_verified_models_v1';
const STORAGE_KEY_AI_PROVIDER_KEYS = 'anticeil_ai_provider_keys_v1';
const STORAGE_KEY_AI_PROVIDER_BASE_URLS = 'anticeil_ai_provider_base_urls_v1';
const STORAGE_KEY_AI_LAST_PROVIDER = 'anticeil_ai_last_provider';
const STORAGE_KEY_AI_EFFORT = 'anticeil_ai_effort';

export const DEFAULT_GROQ_API_KEY = '';
export const MULTIMODAL_AI_MODEL = 'openrouter/nvidia/nemotron-3.5-super-vl:free';
export const DEFAULT_AI_MODEL = 'groq/openai/gpt-oss-120b';
export const DEFAULT_STANDARD_AI_MODEL = 'groq/openai/gpt-oss-120b';
export const DEFAULT_AI_PROVIDER: AiProviderId = 'openrouter';
export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
export const ATLAS_AI_PROXY_PATH = '/v1/atlas/ai/chat';

export const STANDARD_AI_MODELS: AiModelOption[] = [
  {
    id: 'groq/openai/gpt-oss-120b',
    name: 'GPT-OSS 120B (Cepat)',
    desc: 'Model teks super cepat untuk percakapan dan artifact',
    provider: 'openrouter',
    inputModalities: ['text'],
  },
  {
    id: 'openrouter/nvidia/nemotron-3.5-super-vl:free',
    name: 'Nemotron 3.5 Super VL',
    desc: 'Model AI multimodal untuk percakapan, gambar, dan tool call',
    provider: 'openrouter',
    inputModalities: ['text', 'image'],
  },
  {
    id: 'openrouter/z-ai/glm-5.3:free',
    name: 'GLM 5.3',
    desc: 'Heavyweight coding dan reasoning mendalam untuk arsitektur dan debugging berat',
    provider: 'openrouter',
    inputModalities: ['text'],
  },
  {
    id: 'openrouter/recursive/flint-v1.1:free',
    name: 'Flint 1.1',
    desc: 'Agentic coding dan multi-turn tool use tanpa jeda thinking panjang',
    provider: 'openrouter',
    inputModalities: ['text'],
  },
  {
    id: 'openrouter/nvidia/nemotron-3-ultra-550b-a55b:free',
    name: 'Nemotron 3 Ultra',
    desc: 'Riset dan analisis dokumen teknis berskala besar (550B MoE)',
    provider: 'openrouter',
    inputModalities: ['text'],
  },
  {
    id: 'openrouter/nvidia/nemotron-3.5-lightning:free',
    name: 'Nemotron 3.5 Lightning',
    desc: 'Tugas ringan berulang dengan konteks sangat panjang dan respons cepat',
    provider: 'openrouter',
    inputModalities: ['text'],
  },
  {
    id: 'openrouter/openrouter/free',
    name: 'Auto Free',
    desc: 'Router otomatis ke model gratis yang aktif - jaring pengaman terakhir',
    provider: 'openrouter',
    inputModalities: ['text'],
  },
];

export const DEFAULT_AI_EFFORT: AiEffortLevel = 'high';

export const AI_EFFORT_OPTIONS: AiEffortOption[] = [
  {
    id: 'low',
    name: 'Low',
    desc: 'Jawaban cepat dan ringkas untuk tugas sederhana',
    instruction: 'Tingkat usaha pengguna: LOW. Jawab sesingkat mungkin, langsung ke inti, tanpa analisis berlebih.',
  },
  {
    id: 'high',
    name: 'High',
    desc: 'Seimbang untuk penggunaan sehari-hari',
    instruction: 'Tingkat usaha pengguna: HIGH. Pertimbangkan dengan teliti sebelum menjawab.',
  },
  {
    id: 'max',
    name: 'Max',
    desc: 'Usaha maksimal untuk tugas yang rumit',
    instruction: 'Tingkat usaha pengguna: MAX. Analisis secara mendalam, periksa ulang jawabanmu, dan selesaikan tugas sepenuhnya.',
  },
];

export function getStoredAiEffort(): AiEffortLevel {
  if (typeof window === 'undefined') return DEFAULT_AI_EFFORT;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_EFFORT);
    return AI_EFFORT_OPTIONS.find((option) => option.id === raw)?.id ?? DEFAULT_AI_EFFORT;
  } catch {
    return DEFAULT_AI_EFFORT;
  }
}

export function saveStoredAiEffort(effort: AiEffortLevel): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_AI_EFFORT, effort);
  } catch {}
}

export function getEffortInstruction(effort: AiEffortLevel): string {
  return AI_EFFORT_OPTIONS.find((option) => option.id === effort)?.instruction ?? '';
}

export function getEffortDisplayName(effort: AiEffortLevel): string {
  return AI_EFFORT_OPTIONS.find((option) => option.id === effort)?.name ?? effort;
}

export function modelSupportsImageInput(modelId?: string | null): boolean {
  if (!modelId) return false;
  const model = getPlanAiModels().find((item) => item.id === modelId);
  return model?.inputModalities?.includes('image') === true;
}

export function getPlanAiModels(): AiModelOption[] {
  if (typeof window === 'undefined' || !hasByokAccess()) {
    return [...STANDARD_AI_MODELS];
  }
  const byokModels = AI_PROVIDERS.flatMap((provider) =>
    getVerifiedModelsForProvider(provider.id)
  );
  return [...STANDARD_AI_MODELS, ...byokModels];
}

export function getModelDisplayName(modelId: string): string {
  const match = getPlanAiModels().find((item) => item.id === modelId);
  if (match?.name) {
    return match.name.replace(' Versatile', '').replace(' Instant', '');
  }
  return modelId
    .replace(/^(openrouter|groq|together|fireworks|cerebras|deepseek|xai)\//, '')
    .replace(' Versatile', '')
    .replace(' Instant', '');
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

export function getStoredProviderPreference(): AiProviderId | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_LAST_PROVIDER);
    const match = AI_PROVIDERS.find((item) => item.id === raw);
    if (match) return match.id;
  } catch {}
  return null;
}

export function saveStoredProviderPreference(provider: AiProviderId): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_AI_LAST_PROVIDER, provider);
  } catch {}
}

export function saveStoredProviderKey(provider: AiProviderId, apiKey: string): void {
  saveStoredProviderPreference(provider);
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

export function clearStoredProviderKey(provider: AiProviderId): void {
  saveStoredProviderKey(provider, '');
  saveStoredProviderBaseUrl(provider, '');
  saveVerifiedModelsForProvider(provider, []);
}

export function getStoredProviderBaseUrl(provider: AiProviderId): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_PROVIDER_BASE_URLS);
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return map[provider] || '';
  } catch {
    return '';
  }
}

export function saveStoredProviderBaseUrl(provider: AiProviderId, baseUrl: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AI_PROVIDER_BASE_URLS);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    const clean = baseUrl.trim();
    if (clean) {
      map[provider] = clean;
    } else {
      delete map[provider];
    }
    localStorage.setItem(STORAGE_KEY_AI_PROVIDER_BASE_URLS, JSON.stringify(map));
  } catch {}
}

export function getVerifiedModelsForProvider(provider: AiProviderId): AiModelOption[] {
  if (typeof window === 'undefined') {
    return [];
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
  return [];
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
      const probe = await byokFetch(`${cleanBase}/chat/completions`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'sonar',
          messages: [{ role: 'user', content: 'ping' }],
          max_tokens: 1,
        }),
      });
      if (!probe.ok) {
        const errData = await probe.json().catch(() => null);
        saveVerifiedModelsForProvider(provider, []);
        return {
          ok: false,
          models: [],
          message: readJsonError(errData) || t('Gagal memverifikasi {{name}} (HTTP {{status}}).', { name: meta.name, status: probe.status }),
        };
      }
      saveVerifiedModelsForProvider(provider, PERPLEXITY_MODELS);
      return {
        ok: true,
        models: PERPLEXITY_MODELS,
        message: t('Koneksi berhasil! {{count}} model {{provider}} aktif dan siap digunakan.', { count: PERPLEXITY_MODELS.length, provider: meta.shortName }),
      };
    }

    const res = await byokFetch(`${cleanBase}/models`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => null);
      saveVerifiedModelsForProvider(provider, []);
      return {
        ok: false,
        models: [],
        message:
          readJsonError(errData) ||
          t('Gagal memverifikasi {{name}} (HTTP {{status}}). Periksa API Key atau Base URL.', { name: meta.name, status: res.status }),
      };
    }

    const data = await res.json().catch(() => null);
    const rawList: unknown[] = Array.isArray(data)
      ? data
      : isRecord(data) && Array.isArray(data.data)
      ? data.data
      : isRecord(data) && Array.isArray(data.models)
      ? data.models
      : [];

    const filtered: AiModelOption[] = rawList
      .map((item) => {
        const record = isRecord(item) ? item : {};
        const rawId = String(record.id || record.name || '').trim();
        const normalizedId = provider === 'gemini' ? rawId.replace(/^models\//, '') : rawId;
        const displayName = String(record.display_name || record.name || normalizedId).replace(/^models\//, '');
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
