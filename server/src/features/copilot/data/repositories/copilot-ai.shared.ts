import { env } from '../../../../core/config/env';

export interface CopilotSttResult {
  text: string;
  provider: 'omniroute_whisper' | 'unavailable';
  latencyMs: number;
  error?: string;
}

export interface InterviewTurnAiResult {
  originalQuestion: string;
  translatedQuestionId: string;
  bullets: string[];
  latencyMs: number;
  model: string;
  error?: string;
}

export interface ApplicantDubAiResult {
  sourceText: string;
  translatedText: string;
  audioBase64?: string;
  audioMimeType?: string;
  ttsProvider: 'kokoro_82m' | 'openai_tts' | 'browser_fallback';
  fallbackToBrowser: boolean;
  latencyMs: number;
}

export const KOKORO_TO_OPENAI_VOICE_MAP: Record<string, string> = {
  af_heart: 'nova',
  af_bella: 'shimmer',
  af_sarah: 'alloy',
  am_adam: 'onyx',
  am_michael: 'echo',
  bf_emma: 'fable',
  bm_george: 'onyx',
  bm_daniel: 'onyx',
  ff_siwis: 'alloy',
  jf_alpha: 'nova',
};

export function resolveVoicePlaybackParams(embeddingRef?: string): { voiceRef: string; speed: number } {
  const raw = String(embeddingRef || 'af_heart').trim() || 'af_heart';
  if (!raw.startsWith('clone:')) {
    return { voiceRef: raw, speed: 1.0 };
  }
  const [, baseVoiceRaw, styleRaw] = raw.split(':');
  const voiceRef = baseVoiceRaw && KOKORO_TO_OPENAI_VOICE_MAP[baseVoiceRaw] ? baseVoiceRaw : 'bm_daniel';
  const speed = styleRaw === 'warm' ? 0.94 : styleRaw === 'crisp' ? 1.06 : 1.0;
  return { voiceRef, speed };
}

export function sanitizeGroqLang(lang?: string): string | undefined {
  const clean = String(lang || '').trim();
  if (!clean || clean === 'auto') return undefined;
  return clean.split('-')[0].toLowerCase();
}

export const OMNIROUTE_STT_MODEL = 'groq/whisper-large-v3-turbo';

export async function callOmniRouteChat(params: {
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  timeoutMs?: number;
}): Promise<{ ok: true; content: string; model: string } | { ok: false; error: string }> {
  const apiKey = env.ai.omnirouteApiKey();
  if (!apiKey) return { ok: false, error: 'AI_NOT_CONFIGURED' };
  const model = env.ai.omnirouteTextModel();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 8000);
  try {
    const res = await fetch(`${env.ai.omnirouteBaseUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: params.temperature ?? 0.3,
        max_tokens: params.maxTokens ?? 700,
        ...(params.json ? { response_format: { type: 'json_object' } } : {}),
        messages: params.messages,
      }),
    });
    if (!res.ok) return { ok: false, error: `HTTP_${res.status}` };
    const data = (await res.json()) as any;
    const content = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!content) return { ok: false, error: 'EMPTY_RESPONSE' };
    return { ok: true, content, model };
  } catch {
    return { ok: false, error: 'UPSTREAM_UNREACHABLE' };
  } finally {
    clearTimeout(timer);
  }
}
