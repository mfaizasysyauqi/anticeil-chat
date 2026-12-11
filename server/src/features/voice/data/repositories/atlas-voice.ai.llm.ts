import { env } from '../../../../core/config/env';
import { HttpUpstreamError } from './atlas-voice.types';
import { resolveSafeAiEndpointBase } from './atlas-voice.ai.endpoint';
import { getServerFallbackAiTarget, PROVIDER_DEFAULT_BASES } from './atlas-voice.ai.providers';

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
