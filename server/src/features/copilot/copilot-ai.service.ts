import { env } from '../../config/env';
import { recordCopilotApiSpendUsd } from './copilot-entitlement.service';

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

const KOKORO_TO_OPENAI_VOICE_MAP: Record<string, string> = {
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

function resolveVoicePlaybackParams(embeddingRef?: string): { voiceRef: string; speed: number } {
  const raw = String(embeddingRef || 'af_heart').trim() || 'af_heart';
  if (!raw.startsWith('clone:')) {
    return { voiceRef: raw, speed: 1.0 };
  }
  const [, baseVoiceRaw, styleRaw] = raw.split(':');
  const voiceRef = baseVoiceRaw && KOKORO_TO_OPENAI_VOICE_MAP[baseVoiceRaw] ? baseVoiceRaw : 'bm_daniel';
  const speed = styleRaw === 'warm' ? 0.94 : styleRaw === 'crisp' ? 1.06 : 1.0;
  return { voiceRef, speed };
}

function sanitizeGroqLang(lang?: string): string | undefined {
  const clean = String(lang || '').trim();
  if (!clean || clean === 'auto') return undefined;
  return clean.split('-')[0].toLowerCase();
}

const OMNIROUTE_STT_MODEL = 'groq/whisper-large-v3-turbo';

async function callOmniRouteChat(params: {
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
        max_tokens: params.maxTokens ?? 140,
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

export async function transcribeCopilotAudio(params: {
  audioBase64: string;
  mimeType?: string;
  fileName?: string;
  language?: string;
}): Promise<CopilotSttResult> {
  const startedAt = Date.now();
  const base64Clean = String(params.audioBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64Clean) {
    return { text: '', provider: 'unavailable', error: 'EMPTY_AUDIO', latencyMs: 0 };
  }

  const audioBuffer = Buffer.from(base64Clean, 'base64');
  if (audioBuffer.length < 300) {
    return { text: '', provider: 'unavailable', error: 'AUDIO_TOO_SHORT', latencyMs: Date.now() - startedAt };
  }

  const mimeType = params.mimeType || 'audio/webm';
  const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('wav') ? 'wav' : 'webm';
  const fileName = params.fileName || `segment.${ext}`;
  const lang = sanitizeGroqLang(params.language);

  const apiKey = env.ai.omnirouteApiKey();
  if (!apiKey) {
    return { text: '', provider: 'unavailable', error: 'AI_NOT_CONFIGURED', latencyMs: Date.now() - startedAt };
  }

  const form = new FormData();
  form.append('file', new Blob([audioBuffer], { type: mimeType }), fileName);
  form.append('model', OMNIROUTE_STT_MODEL);
  form.append('temperature', '0');
  if (lang) form.append('language', lang);

  try {
    const res = await fetch(`${env.ai.omnirouteBaseUrl()}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) {
      return { text: '', provider: 'unavailable', error: `HTTP_${res.status}`, latencyMs: Date.now() - startedAt };
    }
    const data = (await res.json()) as any;
    void recordCopilotApiSpendUsd(0.00025);
    return {
      text: String(data?.text || '').trim(),
      provider: 'omniroute_whisper',
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return { text: '', provider: 'unavailable', error: 'UPSTREAM_UNREACHABLE', latencyMs: Date.now() - startedAt };
  }
}

export async function processInterviewerTurn(params: {
  questionText: string;
  cvContextSummary?: string;
  includeCvBullets: boolean;
  answerLanguage?: 'id' | 'en';
  targetRole?: string;
}): Promise<InterviewTurnAiResult> {
  const startedAt = Date.now();
  const cleanQuestion = String(params.questionText || '').trim();
  if (!cleanQuestion) {
    return {
      originalQuestion: '',
      translatedQuestionId: '',
      bullets: [],
      latencyMs: 0,
      model: 'none',
    };
  }

  const ansLangLabel = params.answerLanguage === 'en' ? 'English' : 'Indonesian';
  const cvBlock = params.cvContextSummary
    ? `Candidate CV facts: ${params.cvContextSummary.slice(0, 850)}`
    : 'No CV uploaded yet; give strong practical engineering/product STAR points.';
  const sysPrompt = params.includeCvBullets
    ? `You are Atlas Copilot, a real-time interview copilot. Return strict JSON with keys:
- "translatedId": natural Indonesian translation of the interviewer question (1 sentence).
- "bullets": array of 2 to 3 crisp, high-impact spoken talking points in ${ansLangLabel}, tailored strictly to the candidate CV facts (each <= 18 words, concrete metrics/projects first).`
    : `Translate the speaker utterance naturally into crisp Indonesian. Return strict JSON: {"translatedId": "...", "bullets": []}.`;

  const result = await callOmniRouteChat({
    messages: [
      { role: 'system', content: sysPrompt },
      {
        role: 'user',
        content: `Role: ${params.targetRole || 'Software / Product'}\n${params.includeCvBullets ? cvBlock + '\n' : ''}Interviewer said: "${cleanQuestion}"`,
      },
    ],
    temperature: 0.3,
    maxTokens: 120,
    json: true,
    timeoutMs: 5000,
  });

  if (result.ok) {
    try {
      const parsed = JSON.parse(result.content);
      void recordCopilotApiSpendUsd(0.00018);
      const bullets = params.includeCvBullets && Array.isArray(parsed?.bullets)
        ? parsed.bullets.map((b: unknown) => String(b).trim()).filter(Boolean).slice(0, 3)
        : [];
      return {
        originalQuestion: cleanQuestion,
        translatedQuestionId: String(parsed?.translatedId || cleanQuestion).trim(),
        bullets,
        latencyMs: Date.now() - startedAt,
        model: result.model,
      };
    } catch {}
  }

  return {
    originalQuestion: cleanQuestion,
    translatedQuestionId: cleanQuestion,
    bullets: [],
    latencyMs: Date.now() - startedAt,
    model: 'unavailable',
    error: result.ok ? 'INVALID_JSON' : result.error,
  };
}

export async function translateApplicantSpeech(params: {
  sourceText: string;
  sourceLang: string;
  targetLang: string;
}): Promise<string> {
  const clean = String(params.sourceText || '').trim();
  if (!clean) return '';
  if (sanitizeGroqLang(params.sourceLang) === sanitizeGroqLang(params.targetLang)) {
    return clean;
  }
  const result = await callOmniRouteChat({
    messages: [
      {
        role: 'system',
        content: `Translate live spoken meeting/interview speech from ${params.sourceLang} to natural conversational ${params.targetLang}. Output ONLY the spoken translation text, no quotes or notes.`,
      },
      { role: 'user', content: clean },
    ],
    temperature: 0.25,
    maxTokens: 120,
  });
  if (!result.ok) return clean;
  void recordCopilotApiSpendUsd(0.00012);
  return result.content.replace(/^["']|["']$/g, '') || clean;
}

export async function synthesizeKokoroSpeech(params: {
  text: string;
  embeddingRef?: string;
}): Promise<{
  audioBase64?: string;
  audioMimeType?: string;
  ttsProvider: 'kokoro_82m' | 'openai_tts' | 'browser_fallback';
  fallbackToBrowser: boolean;
}> {
  const cleanText = String(params.text || '').trim();
  if (!cleanText) {
    return { ttsProvider: 'browser_fallback', fallbackToBrowser: true };
  }
  const { voiceRef, speed } = resolveVoicePlaybackParams(params.embeddingRef);

  // 1. Self-hosted / OpenAI-compatible Kokoro-82M FastAPI endpoint
  const kokoroUrl = env.ai.kokoroTtsUrl();
  if (kokoroUrl) {
    try {
      const endpoint = kokoroUrl.endsWith('/audio/speech') ? kokoroUrl : `${kokoroUrl}/v1/audio/speech`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(env.ai.huggingfaceToken() ? { Authorization: `Bearer ${env.ai.huggingfaceToken()}` } : {}),
        },
        body: JSON.stringify({
          model: 'kokoro',
          input: cleanText,
          voice: voiceRef,
          response_format: 'mp3',
          speed,
        }),
      });
      if (res.ok) {
        const arr = Buffer.from(await res.arrayBuffer());
        if (arr.length > 100) {
          return {
            audioBase64: arr.toString('base64'),
            audioMimeType: res.headers.get('content-type') || 'audio/mpeg',
            ttsProvider: 'kokoro_82m',
            fallbackToBrowser: false,
          };
        }
      }
    } catch {}
  }

  // 2. HuggingFace Inference API fallback for hexgrad/Kokoro-82M
  const hfToken = env.ai.huggingfaceToken();
  if (hfToken) {
    try {
      const res = await fetch('https://router.huggingface.co/hf-inference/models/hexgrad/Kokoro-82M', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${hfToken}`,
        },
        body: JSON.stringify({ inputs: cleanText, parameters: { voice: voiceRef } }),
      });
      if (res.ok) {
        const arr = Buffer.from(await res.arrayBuffer());
        if (arr.length > 100) {
          void recordCopilotApiSpendUsd(0.0001);
          return {
            audioBase64: arr.toString('base64'),
            audioMimeType: res.headers.get('content-type') || 'audio/flac',
            ttsProvider: 'kokoro_82m',
            fallbackToBrowser: false,
          };
        }
      }
    } catch {}
  }

  // 3. OpenAI TTS-1 fallback if key exists
  const openaiKey = env.ai.openaiApiKey();
  if (openaiKey) {
    try {
      const voice = KOKORO_TO_OPENAI_VOICE_MAP[voiceRef] || 'nova';
      const res = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: cleanText,
          voice,
          response_format: 'mp3',
        }),
      });
      if (res.ok) {
        const arr = Buffer.from(await res.arrayBuffer());
        void recordCopilotApiSpendUsd(0.0012);
        return {
          audioBase64: arr.toString('base64'),
          audioMimeType: 'audio/mpeg',
          ttsProvider: 'openai_tts',
          fallbackToBrowser: false,
        };
      }
    } catch {}
  }

  // 4. Zero-cost Browser Web Speech / OS speech fallback
  return {
    ttsProvider: 'browser_fallback',
    fallbackToBrowser: true,
  };
}

export async function processApplicantTurn(params: {
  sourceText: string;
  sourceLang: string;
  targetLang: string;
  embeddingRef?: string;
  synthesizeAudio: boolean;
}): Promise<ApplicantDubAiResult> {
  const startedAt = Date.now();
  const translatedText = await translateApplicantSpeech({
    sourceText: params.sourceText,
    sourceLang: params.sourceLang,
    targetLang: params.targetLang,
  });

  if (!params.synthesizeAudio || !translatedText) {
    return {
      sourceText: params.sourceText,
      translatedText,
      ttsProvider: 'browser_fallback',
      fallbackToBrowser: true,
      latencyMs: Date.now() - startedAt,
    };
  }

  const tts = await synthesizeKokoroSpeech({
    text: translatedText,
    embeddingRef: params.embeddingRef,
  });

  return {
    sourceText: params.sourceText,
    translatedText,
    audioBase64: tts.audioBase64,
    audioMimeType: tts.audioMimeType,
    ttsProvider: tts.ttsProvider,
    fallbackToBrowser: tts.fallbackToBrowser,
    latencyMs: Date.now() - startedAt,
  };
}

export async function generateWarmupTurn(params: {
  candidateResponse?: string;
  targetRole?: string;
  cvContextSummary?: string;
  language?: 'id' | 'en';
  turnIndex?: number;
}): Promise<{
  feedback: string;
  nextQuestion: string;
  translatedQuestionId: string;
  latencyMs: number;
  error?: string;
}> {
  const startedAt = Date.now();
  const langLabel = params.language === 'id' ? 'Indonesian' : 'English';
  const result = await callOmniRouteChat({
    messages: [
      {
        role: 'system',
        content: `You are an encouraging senior interviewer running a quick pre-call warm-up in ${langLabel}. Keep audio zero-cost (short text turns only). Return strict JSON with keys:
- "feedback": 1 short actionable sentence reviewing the user's previous response (or warm greeting on turn 0).
- "nextQuestion": 1 realistic role/CV-specific interview question in ${langLabel}.
- "translatedQuestionId": crisp Indonesian translation of nextQuestion.`,
      },
      {
        role: 'user',
        content: `Role: ${params.targetRole || 'Senior Engineer'}\nTurn: ${params.turnIndex || 0}\nCV summary: ${params.cvContextSummary || 'General technical/product background'}\nCandidate last reply: ${params.candidateResponse || '(Starting warm-up session)'}`,
      },
    ],
    temperature: 0.45,
    maxTokens: 140,
    json: true,
  });

  if (result.ok) {
    try {
      const parsed = JSON.parse(result.content);
      void recordCopilotApiSpendUsd(0.0001);
      return {
        feedback: String(parsed?.feedback || '').trim(),
        nextQuestion: String(parsed?.nextQuestion || '').trim(),
        translatedQuestionId: String(parsed?.translatedQuestionId || '').trim(),
        latencyMs: Date.now() - startedAt,
      };
    } catch {}
  }

  return {
    feedback: '',
    nextQuestion: '',
    translatedQuestionId: '',
    latencyMs: Date.now() - startedAt,
    error: result.ok ? 'INVALID_JSON' : result.error,
  };
}
