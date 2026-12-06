import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, requireAuthUserId } from '../../infrastructure/db';

export interface AtlasDubEntry {
  id: string;
  userId: string;
  channelId: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  speakerName?: string;
  ttsEngine?: string;
  createdAt: string;
}

export interface AtlasInterviewEntry {
  id: string;
  userId: string;
  channelId: string;
  speaker: 'Interviewer' | 'Kandidat';
  question: string;
  answer: string;
  roleTitle?: string;
  createdAt: string;
}

export interface AtlasDubPreferences {
  sourceLang: string;
  targetLang: string;
  autoDubEnabled: boolean;
  autoVadEnabled: boolean;
  broadcastToCall: boolean;
  listenToPeers: boolean;
  ttsEngine: 'browser' | 'openai' | 'elevenlabs';
  elevenLabsKey?: string;
}

export interface AtlasInterviewContext {
  roleTitle: string;
  candidateBio: string;
  speechLang: 'id-ID' | 'en-US';
}

const DEFAULT_DUB_PREFS: AtlasDubPreferences = {
  sourceLang: 'id',
  targetLang: 'en',
  autoDubEnabled: true,
  autoVadEnabled: false,
  broadcastToCall: true,
  listenToPeers: true,
  ttsEngine: 'browser',
  elevenLabsKey: '',
};

const DEFAULT_INTERVIEW_CONTEXT: AtlasInterviewContext = {
  roleTitle: '',
  candidateBio: '',
  speechLang: 'id-ID',
};

const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';
const GROQ_CHAT_BASE = 'https://api.groq.com/openai/v1';
const OPENAI_CHAT_BASE = 'https://api.openai.com/v1';
const OPENROUTER_CHAT_BASE = 'https://openrouter.ai/api/v1';
const ANTHROPIC_API_BASE = 'https://api.anthropic.com/v1';

const PROVIDER_DEFAULT_BASES: Record<string, { apiFormat: 'openai' | 'anthropic'; baseUrl: string; defaultModel: string }> = {
  groq: { apiFormat: 'openai', baseUrl: GROQ_CHAT_BASE, defaultModel: 'openai/gpt-oss-120b' },
  gemini: { apiFormat: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.5-flash' },
  claude: { apiFormat: 'anthropic', baseUrl: ANTHROPIC_API_BASE, defaultModel: 'claude-3-5-sonnet-latest' },
  openai: { apiFormat: 'openai', baseUrl: OPENAI_CHAT_BASE, defaultModel: 'gpt-4o-mini' },
  openrouter: { apiFormat: 'openai', baseUrl: OPENROUTER_CHAT_BASE, defaultModel: 'openrouter/free' },
  grok: { apiFormat: 'openai', baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-2-latest' },
  deepseek: { apiFormat: 'openai', baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat' },
  kimi: { apiFormat: 'openai', baseUrl: 'https://api.moonshot.ai/v1', defaultModel: 'moonshot-v1-8k' },
  zai: { apiFormat: 'openai', baseUrl: 'https://api.z.ai/api/paas/v4', defaultModel: 'glm-4-flash' },
  mistral: { apiFormat: 'openai', baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-small-latest' },
  qwen: { apiFormat: 'openai', baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-plus' },
  minimax: { apiFormat: 'openai', baseUrl: 'https://api.minimax.io/v1', defaultModel: 'MiniMax-Text-01' },
  perplexity: { apiFormat: 'openai', baseUrl: 'https://api.perplexity.ai', defaultModel: 'sonar' },
  together: { apiFormat: 'openai', baseUrl: 'https://api.together.xyz/v1', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
  fireworks: { apiFormat: 'openai', baseUrl: 'https://api.fireworks.ai/inference/v1', defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct' },
  cerebras: { apiFormat: 'openai', baseUrl: 'https://api.cerebras.ai/v1', defaultModel: 'llama-3.3-70b' },
  sambanova: { apiFormat: 'openai', baseUrl: 'https://api.sambanova.ai/v1', defaultModel: 'Meta-Llama-3.3-70B-Instruct' },
  nvidia: { apiFormat: 'openai', baseUrl: 'https://integrate.api.nvidia.com/v1', defaultModel: 'meta/llama-3.3-70b-instruct' },
  cohere: { apiFormat: 'openai', baseUrl: 'https://api.cohere.ai/compatibility/v1', defaultModel: 'command-r-plus' },
  github: { apiFormat: 'openai', baseUrl: 'https://models.inference.ai.azure.com', defaultModel: 'gpt-4o-mini' },
  huggingface: { apiFormat: 'openai', baseUrl: 'https://router.huggingface.co/v1', defaultModel: 'Qwen/Qwen2.5-72B-Instruct' },
  ollama: { apiFormat: 'openai', baseUrl: 'http://localhost:11434/v1', defaultModel: 'llama3.2' },
  lmstudio: { apiFormat: 'openai', baseUrl: 'http://localhost:1234/v1', defaultModel: 'local-model' },
  openai_compatible: { apiFormat: 'openai', baseUrl: OPENAI_CHAT_BASE, defaultModel: 'gpt-4o-mini' },
  anthropic_compatible: { apiFormat: 'anthropic', baseUrl: ANTHROPIC_API_BASE, defaultModel: 'claude-3-5-sonnet-latest' },
};

const LANG_LABELS: Record<string, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  zh: 'Mandarin Chinese (中文)',
  ar: 'Arabic (العربية)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  de: 'German (Deutsch)',
};

const BCP47_MAP: Record<string, string> = {
  id: 'id-ID',
  en: 'en-US',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  ar: 'ar-SA',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

let tablesReady = false;

async function ensureAtlasVoiceTables(): Promise<void> {
  if (tablesReady) return;
  try {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS anticeil_atlas_dub_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL DEFAULT 'standalone',
        source_lang TEXT NOT NULL,
        target_lang TEXT NOT NULL,
        source_text TEXT NOT NULL,
        translated_text TEXT NOT NULL,
        speaker_name TEXT,
        tts_engine TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_atlas_dub_user_channel
        ON anticeil_atlas_dub_entries (user_id, channel_id, created_at DESC);

      CREATE TABLE IF NOT EXISTS anticeil_atlas_interview_entries (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        channel_id TEXT NOT NULL DEFAULT 'standalone',
        speaker TEXT NOT NULL DEFAULT 'Interviewer',
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        role_title TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_atlas_interview_user_channel
        ON anticeil_atlas_interview_entries (user_id, channel_id, created_at DESC);
    `);
    tablesReady = true;
  } catch {
    // PostgreSQL might be offline in isolated test/dev mode; kvSet/sharedMemoryKv handles fallback.
  }
}

class HttpUpstreamError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getServerFallbackAiTarget(): {
  provider: string;
  apiFormat: 'openai' | 'anthropic';
  baseUrl: string;
  apiKey: string;
  model: string;
} | null {
  if (env.ai.groqApiKey()) {
    return {
      provider: 'groq',
      apiFormat: 'openai',
      baseUrl: GROQ_CHAT_BASE,
      apiKey: env.ai.groqApiKey(),
      model: 'openai/gpt-oss-120b',
    };
  }
  if (env.ai.openrouterApiKey()) {
    return {
      provider: 'openrouter',
      apiFormat: 'openai',
      baseUrl: OPENROUTER_CHAT_BASE,
      apiKey: env.ai.openrouterApiKey(),
      model: env.ai.openrouterModel(),
    };
  }
  if (env.ai.openaiApiKey()) {
    return {
      provider: 'openai',
      apiFormat: 'openai',
      baseUrl: OPENAI_CHAT_BASE,
      apiKey: env.ai.openaiApiKey(),
      model: 'gpt-4o-mini',
    };
  }
  if (env.ai.anthropicApiKey()) {
    return {
      provider: 'claude',
      apiFormat: 'anthropic',
      baseUrl: ANTHROPIC_API_BASE,
      apiKey: env.ai.anthropicApiKey(),
      model: 'claude-3-5-sonnet-latest',
    };
  }
  return null;
}

async function resolveSafeAiEndpointBase(
  rawBaseUrl: string | undefined,
  defaultBase: string,
  usingServerManagedKey: boolean
): Promise<string> {
  const cleanCustom = String(rawBaseUrl || '').trim().replace(/\/+$/, '');
  const cleanDefault = defaultBase.trim().replace(/\/+$/, '');
  if (!cleanCustom || cleanCustom === cleanDefault) {
    if (/^https:\/\/[^/]+/i.test(cleanDefault)) {
      return cleanDefault;
    }
    if (process.env.ALLOW_LOCAL_AI_ENDPOINTS === 'true') {
      return cleanDefault;
    }
    throw new HttpUpstreamError(400, 'RESTRICTED_AI_BASE_URL', 'Endpoint AI lokal tidak diizinkan dari server.');
  }
  if (usingServerManagedKey) {
    throw new HttpUpstreamError(
      400,
      'CUSTOM_BASE_URL_REQUIRES_CLIENT_KEY',
      'Custom baseUrl tidak diizinkan menggunakan API Key server.'
    );
  }
  try {
    await assertSafeExternalHttpUrl(cleanCustom, { allowHttp: false });
  } catch (err: any) {
    throw new HttpUpstreamError(400, 'INVALID_AI_BASE_URL', err?.message || 'URL endpoint AI tidak valid atau dibatasi.');
  }
  return cleanCustom;
}

async function callSingleLlmTarget({
  apiFormat,
  provider,
  baseUrl,
  apiKey,
  model,
  systemPrompt,
  messages,
  temperature,
  maxTokens,
}: {
  apiFormat: 'openai' | 'anthropic';
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  temperature: number;
  maxTokens: number;
}): Promise<string> {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  try {
    if (apiFormat === 'anthropic') {
      const res = await fetch(`${cleanBase}/messages`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          system: systemPrompt,
          messages,
          temperature,
        }),
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new HttpUpstreamError(
          res.status >= 400 && res.status < 500 ? res.status : 502,
          'AI_UPSTREAM_ERROR',
          json?.error?.message || `Gagal menghubungi ${provider} (HTTP ${res.status}).`
        );
      }
      const blocks: any[] = Array.isArray(json?.content) ? json.content : [];
      const text = blocks
        .filter((b) => b?.type === 'text' && b?.text)
        .map((b) => String(b.text))
        .join('\n')
        .trim();
      if (!text) {
        throw new HttpUpstreamError(502, 'AI_EMPTY_RESPONSE', 'Model AI tidak mengembalikan teks jawaban.');
      }
      return text;
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = env.frontendUrl || 'https://chat.anticeil.com';
      headers['X-Title'] = 'Anticeil Atlas Voice';
    }

    const res = await fetch(`${cleanBase}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
        temperature,
        max_tokens: maxTokens,
      }),
    });
    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new HttpUpstreamError(
        res.status >= 400 && res.status < 500 ? res.status : 502,
        'AI_UPSTREAM_ERROR',
        json?.error?.message || `Gagal menghubungi ${provider} (HTTP ${res.status}).`
      );
    }
    const text = String(json?.choices?.[0]?.message?.content || '').trim();
    if (!text) {
      throw new HttpUpstreamError(502, 'AI_EMPTY_RESPONSE', 'Model AI tidak mengembalikan teks jawaban.');
    }
    return text;
  } catch (err: any) {
    if (err instanceof HttpUpstreamError) throw err;
    if (err?.name === 'AbortError') {
      throw new HttpUpstreamError(504, 'AI_TIMEOUT', 'Permintaan AI timeout setelah 30 detik.');
    }
    throw new HttpUpstreamError(502, 'AI_NETWORK_ERROR', err?.message || `Koneksi jaringan ke ${provider} gagal.`);
  } finally {
    clearTimeout(timeout);
  }
}

async function callServerLlm({
  provider,
  model,
  apiKey,
  baseUrl,
  isCustomKey,
  systemPrompt,
  messages,
  temperature = 0.2,
  maxTokens = 1024,
}: {
  provider?: string;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
  isCustomKey?: boolean;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const requestedProvider = String(provider || '').trim() || 'groq';
  const providerMeta = PROVIDER_DEFAULT_BASES[requestedProvider] || PROVIDER_DEFAULT_BASES.openai_compatible;
  const serverEnvKeyForProvider =
    requestedProvider === 'groq'
      ? env.ai.groqApiKey()
      : requestedProvider === 'openai'
        ? env.ai.openaiApiKey()
        : requestedProvider === 'openrouter'
          ? env.ai.openrouterApiKey()
          : requestedProvider === 'claude'
            ? env.ai.anthropicApiKey()
            : '';

  const clientSuppliedKey = String(apiKey || '').trim();
  const effectiveKey = clientSuppliedKey || serverEnvKeyForProvider;
  const usingServerManagedKey = !clientSuppliedKey;
  const keyOptional = requestedProvider === 'ollama' || requestedProvider === 'lmstudio' || requestedProvider === 'openai_compatible';
  const fallbackTarget = getServerFallbackAiTarget();

  if (!effectiveKey && !keyOptional) {
    if (!fallbackTarget) {
      throw new HttpUpstreamError(
        400,
        'AI_KEY_MISSING',
        `API Key untuk ${requestedProvider} belum dikonfigurasi. Isi API Key di Pengaturan AI Atlas.`
      );
    }
    if (String(baseUrl || '').trim() && String(baseUrl || '').trim().replace(/\/+$/, '') !== fallbackTarget.baseUrl) {
      throw new HttpUpstreamError(
        400,
        'CUSTOM_BASE_URL_REQUIRES_CLIENT_KEY',
        'Custom baseUrl tidak diizinkan menggunakan API Key server.'
      );
    }
    return callSingleLlmTarget({
      ...fallbackTarget,
      systemPrompt,
      messages,
      temperature,
      maxTokens,
    });
  }

  const safeBaseUrl = await resolveSafeAiEndpointBase(baseUrl, providerMeta.baseUrl, usingServerManagedKey);

  let resolvedModel = String(model || '').trim() || providerMeta.defaultModel;
  if (requestedProvider === 'groq' && resolvedModel === 'llama-3.3-70b-versatile') {
    resolvedModel = 'openai/gpt-oss-120b';
  }

  try {
    return await callSingleLlmTarget({
      apiFormat: providerMeta.apiFormat,
      provider: requestedProvider,
      baseUrl: safeBaseUrl,
      apiKey: effectiveKey,
      model: resolvedModel,
      systemPrompt,
      messages,
      temperature,
      maxTokens,
    });
  } catch (err) {
    // Fallback to server-managed provider when caller isn't forcing a failing custom BYOK key
    const treatAsCustom = isCustomKey !== undefined ? isCustomKey : Boolean(clientSuppliedKey) || Boolean(String(baseUrl || '').trim());
    if (fallbackTarget && fallbackTarget.provider !== requestedProvider && !treatAsCustom) {
      return callSingleLlmTarget({
        ...fallbackTarget,
        systemPrompt,
        messages,
        temperature,
        maxTokens,
      });
    }
    throw err;
  }
}

async function synthesizeTtsAudio({
  text,
  engine,
  apiKey,
  elevenLabsKey,
  voiceId,
}: {
  text: string;
  engine: string;
  apiKey?: string;
  elevenLabsKey?: string;
  voiceId?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const clean = text.trim();
  if (!clean) {
    throw new HttpUpstreamError(400, 'TTS_EMPTY_TEXT', 'Teks dubbing kosong.');
  }

  if (engine === 'openai') {
    const key = String(apiKey || env.ai.openaiApiKey()).trim();
    if (!key) {
      throw new HttpUpstreamError(400, 'OPENAI_KEY_MISSING', 'API Key OpenAI belum dikonfigurasi untuk OpenAI TTS.');
    }
    const res = await fetch(`${OPENAI_CHAT_BASE}/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: 'tts-1',
        voice: 'nova',
        input: clean,
      }),
    });
    if (!res.ok) {
      const err: any = await res.json().catch(() => ({}));
      throw new HttpUpstreamError(
        res.status >= 400 && res.status < 500 ? res.status : 502,
        'OPENAI_TTS_ERROR',
        err?.error?.message || `OpenAI TTS error (HTTP ${res.status})`
      );
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { audioBase64: buf.toString('base64'), mimeType: 'audio/mpeg' };
  }

  if (engine === 'elevenlabs') {
    const key = String(elevenLabsKey || env.ai.elevenLabsApiKey()).trim();
    if (!key) {
      throw new HttpUpstreamError(400, 'ELEVENLABS_KEY_MISSING', 'API Key ElevenLabs belum diisi.');
    }
    const targetVoice = (voiceId || DEFAULT_ELEVENLABS_VOICE_ID).trim();
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(targetVoice)) {
      throw new HttpUpstreamError(400, 'INVALID_VOICE_ID', 'ID suara ElevenLabs tidak valid.');
    }
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(targetVoice)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': key,
      },
      body: JSON.stringify({
        text: clean,
        model_id: 'eleven_multilingual_v2',
      }),
    });
    if (!res.ok) {
      const err: any = await res.json().catch(() => ({}));
      throw new HttpUpstreamError(
        res.status >= 400 && res.status < 500 ? res.status : 502,
        'ELEVENLABS_TTS_ERROR',
        err?.detail?.message || `ElevenLabs TTS error (HTTP ${res.status})`
      );
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return { audioBase64: buf.toString('base64'), mimeType: 'audio/mpeg' };
  }

  throw new HttpUpstreamError(400, 'UNSUPPORTED_TTS_ENGINE', 'Engine TTS server hanya mendukung openai atau elevenlabs.');
}

async function listDubEntries(userId: string, channelId?: string): Promise<AtlasDubEntry[]> {
  await ensureAtlasVoiceTables();
  try {
    const rows = channelId
      ? await dbQuery<any>(
          `SELECT id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at
           FROM anticeil_atlas_dub_entries
           WHERE user_id = $1 AND channel_id = $2
           ORDER BY created_at DESC LIMIT 100`,
          [userId, channelId]
        )
      : await dbQuery<any>(
          `SELECT id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at
           FROM anticeil_atlas_dub_entries
           WHERE user_id = $1
           ORDER BY created_at DESC LIMIT 100`,
          [userId]
        );
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      channelId: r.channel_id,
      sourceLang: r.source_lang,
      targetLang: r.target_lang,
      sourceText: r.source_text,
      translatedText: r.translated_text,
      speakerName: r.speaker_name || undefined,
      ttsEngine: r.tts_engine || undefined,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  } catch {
    const list = await kvGet<AtlasDubEntry[]>(`atlas_dub_history_${userId}`, []);
    const filtered = channelId ? list.filter((e) => e.channelId === channelId) : list;
    return filtered.slice(0, 100);
  }
}

async function insertDubEntry(entry: AtlasDubEntry): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    await dbQuery(
      `INSERT INTO anticeil_atlas_dub_entries
         (id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO NOTHING`,
      [
        entry.id,
        entry.userId,
        entry.channelId,
        entry.sourceLang,
        entry.targetLang,
        entry.sourceText,
        entry.translatedText,
        entry.speakerName || null,
        entry.ttsEngine || null,
        entry.createdAt,
      ]
    );
    return;
  } catch {
    const existing = await kvGet<AtlasDubEntry[]>(`atlas_dub_history_${entry.userId}`, []);
    await kvSet(`atlas_dub_history_${entry.userId}`, [entry, ...existing.filter((i) => i.id !== entry.id)].slice(0, 200));
  }
}

async function removeDubEntry(userId: string, id?: string, channelId?: string): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    if (id) {
      await dbQuery('DELETE FROM anticeil_atlas_dub_entries WHERE id = $1 AND user_id = $2', [id, userId]);
    } else if (channelId) {
      await dbQuery('DELETE FROM anticeil_atlas_dub_entries WHERE user_id = $1 AND channel_id = $2', [userId, channelId]);
    } else {
      await dbQuery('DELETE FROM anticeil_atlas_dub_entries WHERE user_id = $1', [userId]);
    }
    return;
  } catch {
    const existing = await kvGet<AtlasDubEntry[]>(`atlas_dub_history_${userId}`, []);
    const next = id
      ? existing.filter((e) => e.id !== id)
      : channelId
        ? existing.filter((e) => e.channelId !== channelId)
        : [];
    await kvSet(`atlas_dub_history_${userId}`, next);
  }
}

async function listInterviewEntries(userId: string, channelId?: string): Promise<AtlasInterviewEntry[]> {
  await ensureAtlasVoiceTables();
  try {
    const rows = channelId
      ? await dbQuery<any>(
          `SELECT id, user_id, channel_id, speaker, question, answer, role_title, created_at
           FROM anticeil_atlas_interview_entries
           WHERE user_id = $1 AND channel_id = $2
           ORDER BY created_at DESC LIMIT 100`,
          [userId, channelId]
        )
      : await dbQuery<any>(
          `SELECT id, user_id, channel_id, speaker, question, answer, role_title, created_at
           FROM anticeil_atlas_interview_entries
           WHERE user_id = $1
           ORDER BY created_at DESC LIMIT 100`,
          [userId]
        );
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      channelId: r.channel_id,
      speaker: r.speaker === 'Kandidat' ? 'Kandidat' : 'Interviewer',
      question: r.question,
      answer: r.answer,
      roleTitle: r.role_title || undefined,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  } catch {
    const list = await kvGet<AtlasInterviewEntry[]>(`atlas_interview_history_${userId}`, []);
    const filtered = channelId ? list.filter((e) => e.channelId === channelId) : list;
    return filtered.slice(0, 100);
  }
}

async function insertInterviewEntry(entry: AtlasInterviewEntry): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    await dbQuery(
      `INSERT INTO anticeil_atlas_interview_entries
         (id, user_id, channel_id, speaker, question, answer, role_title, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO NOTHING`,
      [
        entry.id,
        entry.userId,
        entry.channelId,
        entry.speaker,
        entry.question,
        entry.answer,
        entry.roleTitle || null,
        entry.createdAt,
      ]
    );
    return;
  } catch {
    const existing = await kvGet<AtlasInterviewEntry[]>(`atlas_interview_history_${entry.userId}`, []);
    await kvSet(
      `atlas_interview_history_${entry.userId}`,
      [entry, ...existing.filter((i) => i.id !== entry.id)].slice(0, 200)
    );
  }
}

async function removeInterviewEntry(userId: string, id?: string, channelId?: string): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    if (id) {
      await dbQuery('DELETE FROM anticeil_atlas_interview_entries WHERE id = $1 AND user_id = $2', [id, userId]);
    } else if (channelId) {
      await dbQuery('DELETE FROM anticeil_atlas_interview_entries WHERE user_id = $1 AND channel_id = $2', [userId, channelId]);
    } else {
      await dbQuery('DELETE FROM anticeil_atlas_interview_entries WHERE user_id = $1', [userId]);
    }
    return;
  } catch {
    const existing = await kvGet<AtlasInterviewEntry[]>(`atlas_interview_history_${userId}`, []);
    const next = id
      ? existing.filter((e) => e.id !== id)
      : channelId
        ? existing.filter((e) => e.channelId !== channelId)
        : [];
    await kvSet(`atlas_interview_history_${userId}`, next);
  }
}

function sendErrorReply(reply: any, err: any, fallbackMessage: string) {
  if (err instanceof HttpUpstreamError) {
    return reply.status(err.statusCode).send({ error: err.code, message: err.message });
  }
  return reply.status(500).send({ error: 'INTERNAL_ERROR', message: err?.message || fallbackMessage });
}

export const atlasVoiceRoutes: FastifyPluginAsync = async (app) => {
  for (const dp of ['', '/api']) {
    // ── Capabilities Check (booleans only, never exposes keys) ──
    app.get(`${dp}/v1/atlas-voice/capabilities`, async () => ({
      groqSttConfigured: Boolean(env.ai.groqApiKey()),
      openaiSttConfigured: Boolean(env.ai.openaiApiKey()),
      serverLlmConfigured: Boolean(getServerFallbackAiTarget()),
      elevenLabsConfigured: Boolean(env.ai.elevenLabsApiKey()),
    }));

    // ── Whisper STT Proxy ──
    app.post(`${dp}/v1/atlas-voice/transcribe`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as {
        audioBase64?: string;
        mimeType?: string;
        fileName?: string;
        language?: string;
        provider?: string;
        apiKey?: string;
        baseUrl?: string;
      };

      const rawBase64 = String(body.audioBase64 || '').trim();
      if (!rawBase64) {
        return reply.status(400).send({ error: 'AUDIO_EMPTY', message: 'Data audio tidak ditemukan.' });
      }

      const pureBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;
      const audioBuffer = Buffer.from(pureBase64, 'base64');
      if (audioBuffer.length < 100) {
        return reply.status(400).send({ error: 'AUDIO_TOO_SHORT', message: 'Rekaman suara terlalu singkat.' });
      }
      if (audioBuffer.length > 25 * 1024 * 1024) {
        return reply.status(413).send({ error: 'AUDIO_TOO_LARGE', message: 'Ukuran audio melebihi batas 25MB.' });
      }

      const provider = String(body.provider || '').trim().toLowerCase();
      const clientKey = String(body.apiKey || '').trim();

      let endpoint = `${GROQ_CHAT_BASE}/audio/transcriptions`;
      let sttKey = '';
      let sttModel = 'whisper-large-v3-turbo';

      if (provider === 'openai' && (clientKey || env.ai.openaiApiKey())) {
        const safeBase = await resolveSafeAiEndpointBase(body.baseUrl, OPENAI_CHAT_BASE, !clientKey);
        endpoint = safeBase.endsWith('/audio/transcriptions') ? safeBase : `${safeBase}/audio/transcriptions`;
        sttKey = clientKey || env.ai.openaiApiKey();
        sttModel = 'whisper-1';
      } else if (provider === 'groq' && (clientKey || env.ai.groqApiKey())) {
        const safeBase = await resolveSafeAiEndpointBase(body.baseUrl, GROQ_CHAT_BASE, !clientKey);
        endpoint = safeBase.endsWith('/audio/transcriptions') ? safeBase : `${safeBase}/audio/transcriptions`;
        sttKey = clientKey || env.ai.groqApiKey();
        sttModel = 'whisper-large-v3-turbo';
      } else if (env.ai.groqApiKey()) {
        sttKey = env.ai.groqApiKey();
        sttModel = 'whisper-large-v3-turbo';
      } else if (env.ai.openaiApiKey()) {
        endpoint = `${OPENAI_CHAT_BASE}/audio/transcriptions`;
        sttKey = env.ai.openaiApiKey();
        sttModel = 'whisper-1';
      }

      if (!sttKey) {
        return reply.status(400).send({
          error: 'STT_KEY_MISSING',
          message: 'API Key Groq atau OpenAI belum tersedia untuk transkripsi suara Whisper.',
        });
      }

      try {
        const mime = String(body.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';
        const ext = mime.includes('mp4') || mime.includes('m4a')
          ? 'm4a'
          : mime.includes('ogg')
            ? 'ogg'
            : mime.includes('wav')
              ? 'wav'
              : mime.includes('mpeg')
                ? 'mp3'
                : 'webm';
        const formData = new FormData();
        formData.append('file', new Blob([audioBuffer], { type: mime }), body.fileName || `audio-${Date.now()}.${ext}`);
        formData.append('model', sttModel);
        if (body.language && /^[a-z]{2}$/i.test(body.language.trim())) {
          formData.append('language', body.language.trim().toLowerCase());
        }
        formData.append('response_format', 'json');

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${sttKey}` },
          body: formData,
        });
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok) {
          return reply.status(res.status >= 400 && res.status < 500 ? res.status : 502).send({
            error: 'WHISPER_UPSTREAM_ERROR',
            message: data?.error?.message || `Whisper API error (HTTP ${res.status})`,
          });
        }
        return reply.send({ text: String(data?.text || '').trim(), model: sttModel });
      } catch (err: any) {
        return sendErrorReply(reply, err, 'Gagal memproses transkripsi audio.');
      }
    });

    // ── TTS Proxy ──
    app.post(`${dp}/v1/atlas-voice/tts`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as {
        text?: string;
        engine?: string;
        apiKey?: string;
        elevenLabsKey?: string;
        voiceId?: string;
      };
      try {
        const result = await synthesizeTtsAudio({
          text: String(body.text || ''),
          engine: String(body.engine || 'openai'),
          apiKey: body.apiKey,
          elevenLabsKey: body.elevenLabsKey,
          voiceId: body.voiceId,
        });
        return reply.send(result);
      } catch (err) {
        return sendErrorReply(reply, err, 'Gagal menghasilkan audio TTS.');
      }
    });

    // ── Atlas Live Dub: State, Preferences, Translate & Delete ──
    app.get(`${dp}/v1/atlas-voice/dub/state`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = (req.query as { channelId?: string }) || {};
      const [prefs, history] = await Promise.all([
        kvGet<AtlasDubPreferences>(`atlas_live_dub_prefs_${userId}`, DEFAULT_DUB_PREFS),
        listDubEntries(userId, channelId || undefined),
      ]);
      return {
        preferences: { ...DEFAULT_DUB_PREFS, ...(prefs || {}) },
        history,
      };
    });

    app.put(`${dp}/v1/atlas-voice/dub/preferences`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as Partial<AtlasDubPreferences>;
      const existing = await kvGet<AtlasDubPreferences>(`atlas_live_dub_prefs_${userId}`, DEFAULT_DUB_PREFS);
      const next: AtlasDubPreferences = {
        ...DEFAULT_DUB_PREFS,
        ...(existing || {}),
        ...(typeof body.sourceLang === 'string' && body.sourceLang ? { sourceLang: body.sourceLang } : {}),
        ...(typeof body.targetLang === 'string' && body.targetLang ? { targetLang: body.targetLang } : {}),
        ...(typeof body.autoDubEnabled === 'boolean' ? { autoDubEnabled: body.autoDubEnabled } : {}),
        ...(typeof body.autoVadEnabled === 'boolean' ? { autoVadEnabled: body.autoVadEnabled } : {}),
        ...(typeof body.broadcastToCall === 'boolean' ? { broadcastToCall: body.broadcastToCall } : {}),
        ...(typeof body.listenToPeers === 'boolean' ? { listenToPeers: body.listenToPeers } : {}),
        ...(body.ttsEngine === 'browser' || body.ttsEngine === 'openai' || body.ttsEngine === 'elevenlabs'
          ? { ttsEngine: body.ttsEngine }
          : {}),
        ...(typeof body.elevenLabsKey === 'string' ? { elevenLabsKey: body.elevenLabsKey.trim() } : {}),
      };
      await kvSet(`atlas_live_dub_prefs_${userId}`, next);
      return next;
    });

    app.post(`${dp}/v1/atlas-voice/dub/translate`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as {
        text?: string;
        sourceLang?: string;
        targetLang?: string;
        channelId?: string;
        speakerName?: string;
        ttsEngine?: 'browser' | 'openai' | 'elevenlabs';
        generateAudio?: boolean;
        provider?: string;
        model?: string;
        apiKey?: string;
        baseUrl?: string;
        isCustomKey?: boolean;
        elevenLabsKey?: string;
      };

      const sourceText = String(body.text || '').trim();
      if (!sourceText) {
        return reply.status(400).send({ error: 'EMPTY_TEXT', message: 'Teks yang ingin diterjemahkan tidak boleh kosong.' });
      }
      if (sourceText.length > 4000) {
        return reply.status(400).send({ error: 'TEXT_TOO_LONG', message: 'Teks maksimal 4.000 karakter.' });
      }

      const sourceLang = String(body.sourceLang || 'id').trim();
      const targetLang = String(body.targetLang || 'en').trim();
      const channelId = String(body.channelId || 'standalone').trim() || 'standalone';
      const ttsEngine = body.ttsEngine === 'openai' || body.ttsEngine === 'elevenlabs' ? body.ttsEngine : 'browser';

      const srcLabel = LANG_LABELS[sourceLang] || sourceLang;
      const tgtLabel = LANG_LABELS[targetLang] || targetLang;

      try {
        const translatedText = sourceLang === targetLang
          ? sourceText
          : await callServerLlm({
              provider: body.provider,
              model: body.model,
              apiKey: body.apiKey,
              baseUrl: body.baseUrl,
              isCustomKey: body.isCustomKey,
              systemPrompt:
                'You are a real-time speech translator. Output ONLY the natural translated text ready to be spoken aloud, with no quotes, notes, markdown, or explanations.',
              messages: [
                {
                  role: 'user',
                  content: [
                    `Translate the following spoken text from ${srcLabel} to ${tgtLabel}.`,
                    'Return ONLY the natural translated sentence ready to be spoken aloud.',
                    `Text: ${sourceText}`,
                  ].join('\n'),
                },
              ],
              temperature: 0.2,
              maxTokens: 600,
            });

        const entry: AtlasDubEntry = {
          id: `dub_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          userId,
          channelId,
          sourceLang,
          targetLang,
          sourceText,
          translatedText: translatedText.replace(/^["']|["']$/g, '').trim(),
          speakerName: body.speakerName ? String(body.speakerName).trim() : undefined,
          ttsEngine,
          createdAt: new Date().toISOString(),
        };

        await insertDubEntry(entry);

        let audioBase64: string | undefined;
        let audioMimeType: string | undefined;
        let ttsWarning: string | undefined;

        if (body.generateAudio && (ttsEngine === 'openai' || ttsEngine === 'elevenlabs')) {
          try {
            const tts = await synthesizeTtsAudio({
              text: entry.translatedText,
              engine: ttsEngine,
              apiKey: body.provider === 'openai' ? body.apiKey : undefined,
              elevenLabsKey: body.elevenLabsKey,
            });
            audioBase64 = tts.audioBase64;
            audioMimeType = tts.mimeType;
          } catch (ttsErr: any) {
            ttsWarning = ttsErr?.message || 'Gagal menghasilkan audio TTS cloud; beralih ke Browser Voice.';
          }
        }

        return reply.send({
          entry,
          bcp47Target: BCP47_MAP[targetLang] || targetLang,
          ...(audioBase64 ? { audioBase64, audioMimeType } : {}),
          ...(ttsWarning ? { ttsWarning } : {}),
        });
      } catch (err) {
        return sendErrorReply(reply, err, 'Gagal menerjemahkan suara.');
      }
    });

    app.delete(`${dp}/v1/atlas-voice/dub/entries/:id`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };
      await removeDubEntry(userId, id);
      return { success: true, id };
    });

    app.delete(`${dp}/v1/atlas-voice/dub/entries`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = (req.query as { channelId?: string }) || {};
      await removeDubEntry(userId, undefined, channelId || undefined);
      return { success: true };
    });

    // ── Atlas Interview: Context, Answer Generation & History CRUD ──
    app.get(`${dp}/v1/atlas-voice/interview/state`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = (req.query as { channelId?: string }) || {};
      const [context, qaList] = await Promise.all([
        kvGet<AtlasInterviewContext>(`atlas_interview_context_${userId}`, DEFAULT_INTERVIEW_CONTEXT),
        listInterviewEntries(userId, channelId || undefined),
      ]);
      return {
        context: { ...DEFAULT_INTERVIEW_CONTEXT, ...(context || {}) },
        qaList,
      };
    });

    app.put(`${dp}/v1/atlas-voice/interview/context`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as Partial<AtlasInterviewContext>;
      const existing = await kvGet<AtlasInterviewContext>(`atlas_interview_context_${userId}`, DEFAULT_INTERVIEW_CONTEXT);
      const next: AtlasInterviewContext = {
        ...DEFAULT_INTERVIEW_CONTEXT,
        ...(existing || {}),
        ...(typeof body.roleTitle === 'string' ? { roleTitle: body.roleTitle.slice(0, 200) } : {}),
        ...(typeof body.candidateBio === 'string' ? { candidateBio: body.candidateBio.slice(0, 8000) } : {}),
        ...(body.speechLang === 'en-US' || body.speechLang === 'id-ID' ? { speechLang: body.speechLang } : {}),
      };
      await kvSet(`atlas_interview_context_${userId}`, next);
      return next;
    });

    app.post(`${dp}/v1/atlas-voice/interview/answer`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = ((req as any).body || {}) as {
        question?: string;
        speaker?: 'Interviewer' | 'Kandidat';
        roleTitle?: string;
        candidateBio?: string;
        speechLang?: 'id-ID' | 'en-US';
        channelId?: string;
        recentHistory?: Array<{ question: string; answer: string; speaker?: string }>;
        provider?: string;
        model?: string;
        apiKey?: string;
        baseUrl?: string;
        isCustomKey?: boolean;
      };

      const question = String(body.question || '').trim();
      if (!question) {
        return reply.status(400).send({ error: 'EMPTY_QUESTION', message: 'Pertanyaan wawancara tidak boleh kosong.' });
      }
      if (question.length > 4000) {
        return reply.status(400).send({ error: 'QUESTION_TOO_LONG', message: 'Pertanyaan maksimal 4.000 karakter.' });
      }

      const speaker: 'Interviewer' | 'Kandidat' = body.speaker === 'Kandidat' ? 'Kandidat' : 'Interviewer';
      const roleTitle = String(body.roleTitle || '').trim();
      const candidateBio = String(body.candidateBio || '').trim();
      const channelId = String(body.channelId || 'standalone').trim() || 'standalone';
      const replyLang = body.speechLang === 'en-US' ? 'English' : 'Indonesian (Bahasa Indonesia)';

      const historyContext = Array.isArray(body.recentHistory)
        ? body.recentHistory
            .slice(0, 4)
            .reverse()
            .map((h) => `Q (${h.speaker || 'Interviewer'}): ${h.question}\nA: ${String(h.answer || '').slice(0, 500)}`)
            .join('\n---\n')
        : '';

      const prompt = [
        `Target Language: ${replyLang} (match the language of the interviewer's question if different).`,
        roleTitle ? `Target Role: ${roleTitle}` : '',
        candidateBio ? `Candidate Background / CV / JD:\n${candidateBio}` : '',
        historyContext ? `Previous Interview Context:\n${historyContext}` : '',
        `Detected Speaker: ${speaker}`,
        'Format:',
        '1. **Poin Inti** (2-3 concise scannable bullets)',
        '2. **Draft Jawaban Siap Ucap** (natural spoken answer; use STAR method for behavioral questions, concrete metrics/architecture for technical questions)',
        `Current Question / Context: "${question}"`,
      ]
        .filter(Boolean)
        .join('\n\n');

      try {
        const answer = await callServerLlm({
          provider: body.provider,
          model: body.model,
          apiKey: body.apiKey,
          baseUrl: body.baseUrl,
          isCustomKey: body.isCustomKey,
          systemPrompt:
            'You are Atlas Interview, an accurate, concise real-time interview copilot. Respond directly with well-structured talking points and a natural spoken answer draft without running tools.',
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.25,
          maxTokens: 1200,
        });

        const entry: AtlasInterviewEntry = {
          id: `qa_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          userId,
          channelId,
          speaker,
          question,
          answer,
          roleTitle: roleTitle || undefined,
          createdAt: new Date().toISOString(),
        };

        await insertInterviewEntry(entry);
        return reply.send({ entry });
      } catch (err) {
        return sendErrorReply(reply, err, 'Gagal menghasilkan jawaban AI.');
      }
    });

    app.delete(`${dp}/v1/atlas-voice/interview/entries/:id`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { id } = req.params as { id: string };
      await removeInterviewEntry(userId, id);
      return { success: true, id };
    });

    app.delete(`${dp}/v1/atlas-voice/interview/entries`, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = (req.query as { channelId?: string }) || {};
      await removeInterviewEntry(userId, undefined, channelId || undefined);
      return { success: true };
    });
  }
};
