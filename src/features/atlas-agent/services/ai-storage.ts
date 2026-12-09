import type { AiEngineConfig, AiModelOption, AiProviderId, AiSession } from '../types';
import { translate as t } from '@/core/i18n';
import { hasProAiModelAccess, isProAiModelId } from '@/features/billing/lib/plan-entitlements';

const STORAGE_KEY_SESSIONS = 'anticeil_ai_sessions_v1';
const STORAGE_KEY_ACTIVE_SESSION = 'anticeil_active_ai_session_id';
const STORAGE_KEY_GROQ_KEY = 'anticeil_groq_api_key';
const STORAGE_KEY_AI_MODEL = 'anticeil_groq_model';
const STORAGE_KEY_AI_PROVIDER = 'anticeil_ai_provider_v1';
const STORAGE_KEY_AI_BASE_URL = 'anticeil_ai_base_url_v1';
const STORAGE_KEY_AI_VERIFIED_MODELS = 'anticeil_ai_verified_models_v1';
const STORAGE_KEY_AI_PROVIDER_KEYS = 'anticeil_ai_provider_keys_v1';

export const DEFAULT_GROQ_API_KEY = '';
export const DEFAULT_STANDARD_AI_MODEL = 'openai/gpt-oss-20b';
export const DEFAULT_AI_MODEL = 'openai/gpt-oss-120b';

export interface AiProviderMeta {
  id: AiProviderId;
  name: string;
  shortName: string;
  apiFormat: 'openai' | 'anthropic';
  defaultBaseUrl: string;
  requiresBaseUrl?: boolean;
  keyOptional?: boolean;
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
    id: 'grok',
    name: 'xAI Grok',
    shortName: 'Grok',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.x.ai/v1',
    keyPlaceholder: 'xai-...',
    docsUrl: 'https://console.x.ai/',
    docsLabel: 'console.x.ai',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    docsLabel: 'platform.deepseek.com',
  },
  {
    id: 'kimi',
    name: 'Kimi (Moonshot AI)',
    shortName: 'Kimi',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.moonshot.ai/v1',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.moonshot.ai/console/api-keys',
    docsLabel: 'platform.moonshot.ai',
  },
  {
    id: 'zai',
    name: 'Z.ai (Zhipu GLM)',
    shortName: 'Z.ai',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.z.ai/api/paas/v4',
    keyPlaceholder: '...',
    docsUrl: 'https://z.ai/manage-apikey/apikey-list',
    docsLabel: 'z.ai',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    shortName: 'Mistral',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    keyPlaceholder: '...',
    docsUrl: 'https://console.mistral.ai/api-keys/',
    docsLabel: 'console.mistral.ai',
  },
  {
    id: 'qwen',
    name: 'Qwen (Alibaba DashScope)',
    shortName: 'Qwen',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    keyPlaceholder: 'sk-...',
    docsUrl: 'https://bailian.console.alibabacloud.com/',
    docsLabel: 'dashscope.aliyun',
  },
  {
    id: 'minimax',
    name: 'MiniMax',
    shortName: 'MiniMax',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.minimax.io/v1',
    keyPlaceholder: '...',
    docsUrl: 'https://www.minimax.io/platform',
    docsLabel: 'minimax.io',
  },
  {
    id: 'perplexity',
    name: 'Perplexity (Sonar)',
    shortName: 'Perplexity',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.perplexity.ai',
    keyPlaceholder: 'pplx-...',
    docsUrl: 'https://www.perplexity.ai/settings/api',
    docsLabel: 'perplexity.ai',
  },
  {
    id: 'together',
    name: 'Together AI',
    shortName: 'Together',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.together.xyz/v1',
    keyPlaceholder: '...',
    docsUrl: 'https://api.together.xyz/settings/api-keys',
    docsLabel: 'api.together.xyz',
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    shortName: 'Fireworks',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.fireworks.ai/inference/v1',
    keyPlaceholder: 'fw_...',
    docsUrl: 'https://fireworks.ai/account/api-keys',
    docsLabel: 'fireworks.ai',
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    shortName: 'Cerebras',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.cerebras.ai/v1',
    keyPlaceholder: 'csk-...',
    docsUrl: 'https://cloud.cerebras.ai/',
    docsLabel: 'cloud.cerebras.ai',
  },
  {
    id: 'sambanova',
    name: 'SambaNova',
    shortName: 'SambaNova',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.sambanova.ai/v1',
    keyPlaceholder: '...',
    docsUrl: 'https://cloud.sambanova.ai/apis',
    docsLabel: 'cloud.sambanova.ai',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    shortName: 'NVIDIA',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://integrate.api.nvidia.com/v1',
    keyPlaceholder: 'nvapi-...',
    docsUrl: 'https://build.nvidia.com/',
    docsLabel: 'build.nvidia.com',
  },
  {
    id: 'cohere',
    name: 'Cohere',
    shortName: 'Cohere',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.cohere.ai/compatibility/v1',
    keyPlaceholder: '...',
    docsUrl: 'https://dashboard.cohere.com/api-keys',
    docsLabel: 'dashboard.cohere.com',
  },
  {
    id: 'github',
    name: 'GitHub Models',
    shortName: 'GitHub',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://models.inference.ai.azure.com',
    keyPlaceholder: 'ghp_... / github_pat_...',
    docsUrl: 'https://github.com/marketplace/models',
    docsLabel: 'github.com/models',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face Router',
    shortName: 'HuggingFace',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://router.huggingface.co/v1',
    keyPlaceholder: 'hf_...',
    docsUrl: 'https://huggingface.co/settings/tokens',
    docsLabel: 'huggingface.co',
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    shortName: 'Ollama',
    apiFormat: 'openai',
    defaultBaseUrl: 'http://localhost:11434/v1',
    requiresBaseUrl: true,
    keyOptional: true,
    keyPlaceholder: 'ollama (opsional)',
    docsUrl: 'https://ollama.com/library',
    docsLabel: 'ollama.com',
  },
  {
    id: 'lmstudio',
    name: 'LM Studio (Local)',
    shortName: 'LM Studio',
    apiFormat: 'openai',
    defaultBaseUrl: 'http://localhost:1234/v1',
    requiresBaseUrl: true,
    keyOptional: true,
    keyPlaceholder: 'lm-studio (opsional)',
    docsUrl: 'https://lmstudio.ai/',
    docsLabel: 'lmstudio.ai',
  },
  {
    id: 'openai_compatible',
    name: 'OpenAI Compatible',
    shortName: 'OpenAI Compat',
    apiFormat: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    requiresBaseUrl: true,
    keyOptional: true,
    keyPlaceholder: 'sk-... / opsional',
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

export function getAvailableModelsForConfig(config?: AiEngineConfig): AiModelOption[] {
  const active = config || getStoredAiConfig();
  return getVerifiedModelsForProvider(active.provider);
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

    // Perplexity does not expose GET /models; verify via minimal chat completion probe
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

export function getStoredSessions(): AiSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const token = localStorage.getItem('token') || localStorage.getItem('ap_token');
    if (!token) return [];
    const raw = localStorage.getItem(STORAGE_KEY_SESSIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s: any) => s && s.id)
      .map((s: any): AiSession => ({
        id: String(s.id),
        title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : t('Percakapan Baru'),
        createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
        updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date().toISOString(),
        messages: Array.isArray(s.messages) ? s.messages : [],
        isPinned: Boolean(s.isPinned),
      }))
      .filter(
        (s: AiSession) =>
          !(s.title === 'Pusat Perintah Utama' && (!s.messages || s.messages.length === 0)),
      );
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
        title: typeof s.title === 'string' && s.title.trim() ? s.title.trim() : t('Percakapan Baru'),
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

export function getStoredAiConfig(): AiEngineConfig {
  let provider: AiProviderId = 'groq';
  let storedModel = DEFAULT_AI_MODEL;
  let storedBaseUrl = '';

  if (typeof window !== 'undefined') {
    const savedProvider = localStorage.getItem(STORAGE_KEY_AI_PROVIDER) as AiProviderId | null;
    if (savedProvider && AI_PROVIDERS.some((p) => p.id === savedProvider)) {
      provider = savedProvider;
    }
    storedModel = localStorage.getItem(STORAGE_KEY_AI_MODEL) || '';
    storedBaseUrl = localStorage.getItem(STORAGE_KEY_AI_BASE_URL) || '';

    if (provider === 'groq' && !storedModel) {
      storedModel = hasProAiModelAccess() ? DEFAULT_AI_MODEL : DEFAULT_STANDARD_AI_MODEL;
    }
  }

  const meta = getProviderMeta(provider);
  const apiKey = getStoredProviderKey(provider);
  const hasOwnExternalKey = Boolean(apiKey && apiKey.trim().length > 0 && provider !== 'groq');
  let resolvedModel = storedModel || (provider === 'groq' ? (hasProAiModelAccess() ? DEFAULT_AI_MODEL : DEFAULT_STANDARD_AI_MODEL) : '');
  if (provider === 'groq' && isProAiModelId(resolvedModel) && !hasProAiModelAccess() && !hasOwnExternalKey) {
    resolvedModel = DEFAULT_STANDARD_AI_MODEL;
  }

  return {
    provider,
    apiKey,
    model: resolvedModel,
    baseUrl: storedBaseUrl || meta.defaultBaseUrl,
    temperature: 0.2,
  };
}

export function saveStoredAiConfig(
  apiKey: string,
  model: string,
  provider?: AiProviderId,
  baseUrl?: string,
): void {
  if (typeof window === 'undefined') return;
  const activeProvider = provider || getStoredAiConfig().provider;
  localStorage.setItem(STORAGE_KEY_AI_PROVIDER, activeProvider);
  saveStoredProviderKey(activeProvider, apiKey);
  localStorage.setItem(STORAGE_KEY_AI_MODEL, model.trim());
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
