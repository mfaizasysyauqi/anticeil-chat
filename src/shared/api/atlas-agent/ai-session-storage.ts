import { hasSessionHint } from '@/core/network/auth-token';
import type { AiEngineConfig, AiSession } from '@/shared/contracts/atlas-agent/index';
import { translate as t } from '@/core/i18n';
import {
  getPlanAiModels,
  getStoredProviderBaseUrl,
  getStoredProviderKey,
  DEFAULT_STANDARD_AI_MODEL,
  DEFAULT_AI_PROVIDER,
} from './ai-model-catalog';
import { getProviderMeta } from './ai-provider-catalog';

const STORAGE_KEY_SESSIONS = 'anticeil_ai_sessions_v1';
const STORAGE_KEY_ACTIVE_SESSION = 'anticeil_active_ai_session_id';
const STORAGE_KEY_AI_MODEL = 'anticeil_groq_model';
const LEGACY_DEFAULT_AI_MODELS = new Set(['openrouter/nvidia/nemotron-3.5-super-vl:free']);

export function getStoredSessions(): AiSession[] {
  if (typeof window === 'undefined') return [];
  try {
    if (!hasSessionHint()) return [];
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
  if (!hasSessionHint()) return;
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
  if (!hasSessionHint()) return null;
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
  const allowed = getPlanAiModels();
  let storedModel = '';
  if (typeof window !== 'undefined') {
    storedModel = localStorage.getItem(STORAGE_KEY_AI_MODEL) || '';
    if (LEGACY_DEFAULT_AI_MODELS.has(storedModel)) storedModel = '';
  }
  const resolved = allowed.find((m) => m.id === storedModel) || allowed[0];
  const provider = resolved?.provider || DEFAULT_AI_PROVIDER;
  const meta = getProviderMeta(provider);

  return {
    provider,
    apiKey: getStoredProviderKey(provider),
    model: resolved?.id || DEFAULT_STANDARD_AI_MODEL,
    baseUrl: getStoredProviderBaseUrl(provider) || meta.defaultBaseUrl,
    temperature: 0.2,
  };
}

export function saveStoredAiModel(model: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY_AI_MODEL, model.trim());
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
