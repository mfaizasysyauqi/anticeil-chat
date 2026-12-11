import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, requireAuthUserId } from '../../infrastructure/db';
import { DEFAULT_ELEVENLABS_VOICE_ID, HttpUpstreamError } from './atlas-voice.types';

export const GROQ_CHAT_BASE = 'https://api.groq.com/openai/v1';

export const OPENAI_CHAT_BASE = 'https://api.openai.com/v1';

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

export function getServerFallbackAiTarget(): {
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

export async function resolveSafeAiEndpointBase(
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

export async function callServerLlm({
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

export async function synthesizeTtsAudio({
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
