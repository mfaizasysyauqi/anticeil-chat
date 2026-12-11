import { recordCopilotApiSpendUsd } from './copilot-entitlement.service';
import { callOmniRouteChat, InterviewTurnAiResult } from './copilot-ai.shared';
import { sanitizeGroqLang } from '../../domain/usecases/sanitize-groq-lang';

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
    maxTokens: 700,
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
    maxTokens: 400,
  });
  if (!result.ok) return clean;
  void recordCopilotApiSpendUsd(0.00012);
  return result.content.replace(/^["']|["']$/g, '') || clean;
}
