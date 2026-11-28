import type { AiModelOption, AiProviderId, AiSession, GroqConfig } from '../types';

const STORAGE_KEY_SESSIONS = 'anticeil_ai_sessions_v1';
const STORAGE_KEY_ACTIVE_SESSION = 'anticeil_active_ai_session_id';
const STORAGE_KEY_GROQ_KEY = 'anticeil_groq_api_key';
const STORAGE_KEY_GROQ_MODEL = 'anticeil_groq_model';
const STORAGE_KEY_AI_PROVIDER = 'anticeil_ai_provider_v1';
const STORAGE_KEY_AI_BASE_URL = 'anticeil_ai_base_url_v1';
const STORAGE_KEY_AI_VERIFIED_MODELS = 'anticeil_ai_verified_models_v1';
const STORAGE_KEY_AI_PROVIDER_KEYS = 'anticeil_ai_provider_keys_v1';

export const DEFAULT_GROQ_API_KEY = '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';
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';

export interface AiProviderMeta {
  id: AiProviderId;
  name: string;
  shortName: string;
  apiFormat: 'openai' | 'anthropic';
  defaultBaseUrl: string;
  requiresBaseUrl?: boolean;
  keyPlaceholder: string;
  docsUrl: string;
  docsLabel: string;
}

export const AI_PROVIDERS: AiProviderMeta[] = [
  {
    id: 'groq',
    name: 'Groq LPU',
    shortName: 'Groq',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    keyPlaceholder: 'gsk_...',
    docsUrl: 'https://console.groq.com/keys',
    docsLabel: 'console.groq.com',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    shortName: 'Gemini',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyPlaceholder: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey',
    docsLabel: 'aistudio.google.com',
  },
  {
    id: 'claude',
    name: 'Anthropic Claude',
    shortName: 'Claude',
    apiFormat: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    keyPlaceholder: 'sk-ant-...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    docsLabel: 'console.anthropic.com',
  },
  {
    id: 'openai',
    name: 'ChatGPT (OpenAI)',
    shortName: 'ChatGPT',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    docsLabel: 'platform.openai.com',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    keyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    docsLabel: 'openrouter.ai',
  },
  {
    id: 'openai_compatible',
    name: 'OpenAI Compatible',
    shortName: 'OpenAI Compat',
    apiFormat: 'openai',
    defaultBaseUrl: 'http://localhost:11434/v1',
    requiresBaseUrl: true,
    keyPlaceholder: 'sk-... / optional',
    docsUrl: 'https://platform.openai.com/docs/api-reference',
    docsLabel: 'OpenAI Spec',
  },
  {
    id: 'anthropic_compatible',
    name: 'Anthropic Compatible',
    shortName: 'Anthropic Compat',
    apiFormat: 'anthropic',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    requiresBaseUrl: true,
    keyPlaceholder: 'sk-ant-...',
    docsUrl: 'https://docs.anthropic.com/en/api/messages',
    docsLabel: 'Anthropic Spec',
  },
];

export const GROQ_DEFAULT_VERIFIED_MODELS: AiModelOption[] = [
  { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B (Groq)', desc: 'Paling cerdas, akurat, dan mendukung pemanggilan fungsi kompleks', provider: 'groq' },
  { id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B (Groq)', desc: 'Kecepatan inferensi super cepat (< 200ms)', provider: 'groq' },
  { id: 'qwen/qwen3.8-27b', name: 'Qwen 3.8 27B', desc: 'Model multilingual tangguh untuk instruksi percakapan', provider: 'groq' },
];

// Kept for backward compatibility
export const GROQ_MODELS: AiModelOption[] = GROQ_DEFAULT_VERIFIED_MODELS;

export function getProviderMeta(provider: AiProviderId): AiProviderMeta {
  return AI_PROVIDERS.find((p) => p.id === provider) || AI_PROVIDERS[0];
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

export function getAvailableModelsForConfig(config?: GroqConfig): AiModelOption[] {
  const active = config || getStoredGroqConfig();
  return getVerifiedModelsForProvider(active.provider);
}

const NON_CHAT_MODEL_PATTERN =
  /(whisper|tts|dall-e|embedding|moderation|imagen|veo|aqa|babbage|davinci|audio|realtime|transcribe|speech|guard|sora)/i;

export async function verifyAndFilterProviderModels(
  provider: AiProviderId,
  apiKey: string,
  baseUrl?: string,
): Promise<{ ok: boolean; models: AiModelOption[]; message: string }> {
  const meta = getProviderMeta(provider);
  const cleanKey = apiKey.trim();
  const cleanBase = (baseUrl || meta.defaultBaseUrl).trim().replace(/\/+$/, '');

  if (!cleanKey && provider !== 'openai_compatible') {
    saveVerifiedModelsForProvider(provider, []);
    return { ok: false, models: [], message: 'Masukkan API Key terlebih dahulu.' };
  }

  if (!cleanBase) {
    saveVerifiedModelsForProvider(provider, []);
    return { ok: false, models: [], message: 'Masukkan Base URL endpoint terlebih dahulu.' };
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

    const res = await fetch(`${cleanBase}/models`, { headers });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      saveVerifiedModelsForProvider(provider, []);
      return {
        ok: false,
        models: [],
        message:
          errData?.error?.message ||
          `Gagal memverifikasi ${meta.name} (HTTP ${res.status}). Periksa API Key atau Base URL.`,
      };
    }

    const data = await res.json().catch(() => ({}));
    const rawList: any[] = Array.isArray(data?.data)
      ? data.data
      : Array.isArray(data?.models)
      ? data.models
      : [];

    const filtered: AiModelOption[] = rawList
      .map((item) => {
        const rawId = String(item?.id || item?.name || '').trim();
        const normalizedId = provider === 'gemini' ? rawId.replace(/^models\//, '') : rawId;
        const displayName = String(item?.display_name || item?.name || normalizedId).replace(/^models\//, '');
        return {
          id: normalizedId,
          name: displayName,
          desc: `${meta.shortName} • Terverifikasi aktif`,
          provider,
        };
      })
      .filter((m) => m.id && !NON_CHAT_MODEL_PATTERN.test(m.id))
      .slice(0, 60);

    if (filtered.length === 0) {
      saveVerifiedModelsForProvider(provider, []);
      return {
        ok: false,
        models: [],
        message: `Koneksi ke ${meta.name} berhasil, tetapi tidak ada model chat yang tersedia untuk kunci ini.`,
      };
    }

    saveVerifiedModelsForProvider(provider, filtered);
    return {
      ok: true,
      models: filtered,
      message: `Koneksi berhasil! ${filtered.length} model ${meta.shortName} aktif dan siap digunakan.`,
    };
  } catch {
    saveVerifiedModelsForProvider(provider, []);
    return {
      ok: false,
      models: [],
      message: `Koneksi ke ${meta.name} gagal atau terblokir CORS/jaringan.`,
    };
  }
}

export function getStoredSessions(): AiSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const token = localStorage.getItem('token') || localStorage.getItem('ap_token');
    if (!token) return [];
    const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed
      .filter((s: any) => s && s.id)
      .map((s: any): AiSession => ({
        id: String(s.id),
        title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : 'Percakapan Baru',
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
        updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
        messages: Array.isArray(s.messages) ? s.messages : [],
        isPinned: Boolean(s.isPinned),
      }))
      .filter(
        (s: AiSession) =>
          !(s.title === 'Pusat Perintah Utama' && (!s.messages || s.messages.length === 0)),
      );
    return cleaned;
  } catch (err) {
    console.warn('Failed to parse AI sessions from localStorage', err);
    return [];
  }
}

export function saveStoredSessions(sessions: AiSession[]): void {
  if (typeof window === 'undefined') return;
  const token = localStorage.getItem('token') || localStorage.getItem('ap_token');
  if (!token) return;
  try {
    const safeSessions = (sessions || [])
      .filter((s: any) => s && s.id)
      .map((s: any) => ({
        id: String(s.id),
        title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : 'Percakapan Baru',
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
        updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
        messages: Array.isArray(s.messages) ? s.messages : [],
        isPinned: Boolean(s.isPinned),
      }));
    localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(safeSessions));
  } catch (err) {
    console.warn('Failed to save AI sessions to localStorage', err);
  }
}

export function getActiveSessionId(): string | null {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem('token') || localStorage.getItem('ap_token');
  if (!token) return null;
  return localStorage.getItem(STORAGE_KEY_ACTIVE_SESSION);
}

export function setActiveSessionId(id: string | null): void {
  if (typeof window === 'undefined') return;
  if (!id) {
    localStorage.removeItem(STORAGE_KEY_ACTIVE_SESSION);
  } else {
    localStorage.setItem(STORAGE_KEY_ACTIVE_SESSION, id);
  }
}

export function getStoredGroqConfig(): GroqConfig {
  let provider: AiProviderId = 'groq';
  let storedModel = DEFAULT_GROQ_MODEL;
  let storedBaseUrl = '';

  if (typeof window !== 'undefined') {
    const savedProvider = localStorage.getItem(STORAGE_KEY_AI_PROVIDER) as AiProviderId | null;
    if (savedProvider && AI_PROVIDERS.some((p) => p.id === savedProvider)) {
      provider = savedProvider;
    }
    storedModel = localStorage.getItem(STORAGE_KEY_GROQ_MODEL) || '';
    storedBaseUrl = localStorage.getItem(STORAGE_KEY_AI_BASE_URL) || '';

    if (provider === 'groq' && !storedModel) {
      storedModel = DEFAULT_GROQ_MODEL;
    }
  }

  const meta = getProviderMeta(provider);
  const apiKey = getStoredProviderKey(provider);

  return {
    provider,
    apiKey,
    model: storedModel || (provider === 'groq' ? DEFAULT_GROQ_MODEL : ''),
    baseUrl: storedBaseUrl || meta.defaultBaseUrl,
    temperature: 0.2,
  };
}

export function saveStoredGroqConfig(
  apiKey: string,
  model: string,
  provider?: AiProviderId,
  baseUrl?: string,
): void {
  if (typeof window === 'undefined') return;
  const activeProvider = provider || getStoredGroqConfig().provider;
  localStorage.setItem(STORAGE_KEY_AI_PROVIDER, activeProvider);
  saveStoredProviderKey(activeProvider, apiKey);
  localStorage.setItem(STORAGE_KEY_GROQ_MODEL, model.trim());
  if (baseUrl !== undefined) {
    localStorage.setItem(STORAGE_KEY_AI_BASE_URL, baseUrl.trim());
  }
}

export function createNewSession(initialTitle?: string): AiSession {
  const safeTitle =
    typeof initialTitle === 'string' && initialTitle.trim() ? initialTitle.trim() : 'Percakapan Baru';
  const newSession: AiSession = {
    id: `ai_sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: safeTitle,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [],
  };

  const sessions = getStoredSessions();
  saveStoredSessions([newSession, ...sessions]);
  setActiveSessionId(newSession.id);
  return newSession;
}
