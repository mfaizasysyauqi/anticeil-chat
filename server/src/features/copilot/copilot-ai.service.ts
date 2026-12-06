import { env } from '../../config/env';
import { recordCopilotApiSpendUsd } from './copilot-entitlement.service';

export interface CopilotSttResult {
  text: string;
  provider: 'groq_whisper' | 'openai_whisper' | 'mock';
  latencyMs: number;
}

export interface InterviewTurnAiResult {
  originalQuestion: string;
  translatedQuestionId: string;
  bullets: string[];
  latencyMs: number;
  model: string;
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

export async function transcribeCopilotAudio(params: {
  audioBase64: string;
  mimeType?: string;
  fileName?: string;
  language?: string;
}): Promise<CopilotSttResult> {
  const startedAt = Date.now();
  const base64Clean = String(params.audioBase64 || '').replace(/^data:[^;]+;base64,/, '').trim();
  if (!base64Clean) {
    return { text: '', provider: 'mock', latencyMs: 0 };
  }

  const audioBuffer = Buffer.from(base64Clean, 'base64');
  if (audioBuffer.length < 300) {
    return { text: '', provider: 'mock', latencyMs: Date.now() - startedAt };
  }

  const mimeType = params.mimeType || 'audio/webm';
  const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('wav') ? 'wav' : 'webm';
  const fileName = params.fileName || `segment.${ext}`;
  const lang = sanitizeGroqLang(params.language);

  const groqKey = env.ai.groqApiKey();
  if (groqKey) {
    const form = new FormData();
    form.append('file', new Blob([audioBuffer], { type: mimeType }), fileName);
    form.append('model', 'whisper-large-v3-turbo');
    form.append('temperature', '0');
    if (lang) form.append('language', lang);

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    });
    if (res.ok) {
      const data = (await res.json()) as any;
      void recordCopilotApiSpendUsd(0.00025);
      return {
        text: String(data?.text || '').trim(),
        provider: 'groq_whisper',
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  const openaiKey = env.ai.openaiApiKey();
  if (openaiKey) {
    const form = new FormData();
    form.append('file', new Blob([audioBuffer], { type: mimeType }), fileName);
    form.append('model', 'whisper-1');
    if (lang) form.append('language', lang);

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: form,
    });
    if (res.ok) {
      const data = (await res.json()) as any;
      void recordCopilotApiSpendUsd(0.0005);
      return {
        text: String(data?.text || '').trim(),
        provider: 'openai_whisper',
        latencyMs: Date.now() - startedAt,
      };
    }
  }

  return { text: '', provider: 'mock', latencyMs: Date.now() - startedAt };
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

  const groqKey = env.ai.groqApiKey();
  const ansLangLabel = params.answerLanguage === 'en' ? 'English' : 'Indonesian';
  const cvBlock = params.cvContextSummary
    ? `Candidate CV facts: ${params.cvContextSummary.slice(0, 850)}`
    : 'No CV uploaded yet; give strong practical engineering/product STAR points.';

  if (groqKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const sysPrompt = params.includeCvBullets
        ? `You are Atlas Copilot, a real-time interview copilot. Return strict JSON with keys:
- "translatedId": natural Indonesian translation of the interviewer question (1 sentence).
- "bullets": array of 2 to 3 crisp, high-impact spoken talking points in ${ansLangLabel}, tailored strictly to the candidate CV facts (each <= 18 words, concrete metrics/projects first).`
        : `Translate the speaker utterance naturally into crisp Indonesian. Return strict JSON: {"translatedId": "...", "bullets": []}.`;

      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          temperature: 0.3,
          max_tokens: 120,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: sysPrompt },
            {
              role: 'user',
              content: `Role: ${params.targetRole || 'Software / Product'}\n${params.includeCvBullets ? cvBlock + '\n' : ''}Interviewer said: "${cleanQuestion}"`,
            },
          ],
        }),
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as any;
        const content = data?.choices?.[0]?.message?.content;
        const parsed = content ? JSON.parse(content) : {};
        void recordCopilotApiSpendUsd(0.00018);
        const bullets = params.includeCvBullets && Array.isArray(parsed?.bullets)
          ? parsed.bullets.map((b: unknown) => String(b).trim()).filter(Boolean).slice(0, 3)
          : [];
        return {
          originalQuestion: cleanQuestion,
          translatedQuestionId: String(parsed?.translatedId || cleanQuestion).trim(),
          bullets,
          latencyMs: Date.now() - startedAt,
          model: 'llama-3.3-70b-versatile',
        };
      }
    } catch {
      // Fallback below
    }
  }

  return {
    originalQuestion: cleanQuestion,
    translatedQuestionId: cleanQuestion,
    bullets: params.includeCvBullets
      ? [
          'Jawab ringkas menggunakan struktur STAR (Situasi, Tugas, Aksi, Hasil terukur).',
          'Kaitkan langsung dengan proyek utama & metrik berdampak di CV Anda.',
        ]
      : [],
    latencyMs: Date.now() - startedAt,
    model: 'fallback-local',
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
  const groqKey = env.ai.groqApiKey();
  if (!groqKey) return clean;

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.25,
        max_tokens: 120,
        messages: [
          {
            role: 'system',
            content: `Translate live spoken meeting/interview speech from ${params.sourceLang} to natural conversational ${params.targetLang}. Output ONLY the spoken translation text, no quotes or notes.`,
          },
          { role: 'user', content: clean },
        ],
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as any;
      void recordCopilotApiSpendUsd(0.00012);
      const out = String(data?.choices?.[0]?.message?.content || '').trim();
      if (out) return out.replace(/^["']|["']$/g, '');
    }
  } catch {}
  return clean;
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

export async function generateWarmupMockTurn(params: {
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
}> {
  const startedAt = Date.now();
  const groqKey = env.ai.groqApiKey();
  const langLabel = params.language === 'id' ? 'Indonesian' : 'English';

  if (groqKey) {
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile',
          temperature: 0.45,
          max_tokens: 140,
          response_format: { type: 'json_object' },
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
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as any;
        const parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}');
        void recordCopilotApiSpendUsd(0.0001);
        return {
          feedback: String(parsed?.feedback || '').trim() || 'Bagus, pertahankan ritme bicara yang jelas dan terstruktur.',
          nextQuestion:
            String(parsed?.nextQuestion || '').trim() ||
            'Walk me through a technical bottleneck you resolved end-to-end and how you measured the impact.',
          translatedQuestionId:
            String(parsed?.translatedQuestionId || '').trim() ||
            'Ceritakan bottleneck teknis terbesar yang pernah Anda selesaikan dan bagaimana Anda mengukur dampaknya.',
          latencyMs: Date.now() - startedAt,
        };
      }
    } catch {}
  }

  return {
    feedback: params.candidateResponse
      ? 'Jawaban cukup jelas — coba tambahkan satu angka metrik dampak agar makin meyakinkan.'
      : 'Sesi pemanasan siap dimulai! Jawab dengan santai menggunakan suara mikrofon Anda.',
    nextQuestion: 'Can you share a challenging architecture decision from your recent project and why you chose that trade-off?',
    translatedQuestionId: 'Bisakah Anda ceritakan satu keputusan arsitektur tersulit di proyek terbaru Anda dan alasan trade-off-nya?',
    latencyMs: Date.now() - startedAt,
  };
}
