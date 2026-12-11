import { recordCopilotApiSpendUsd } from './copilot-entitlement.service';
import { ApplicantDubAiResult, callOmniRouteChat } from './copilot-ai.shared';
import { translateApplicantSpeech } from './copilot-ai.interview';
import { synthesizeKokoroSpeech } from './copilot-ai.tts';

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
    maxTokens: 700,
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
