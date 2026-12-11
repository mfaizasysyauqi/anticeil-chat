import type { FastifyInstance } from 'fastify';
import { requireAuthUserId } from '../../../../core/infrastructure/db';
import { getCopilotSession, upsertCopilotSession } from '../../data/repositories/copilot-db';
import {
  authorizeCopilotModeStart,
  buildCopilotEntitlementState,
  meterCopilotHeartbeat,
} from '../../data/repositories/copilot-entitlement.service';
import { getCachedUserCv } from '../../data/repositories/cv-parser.service';
import {
  generateWarmupTurn,
  processApplicantTurn,
  processInterviewerTurn,
  transcribeCopilotAudio,
} from '../../data/repositories/copilot-ai.service';
import { sanitizeMode, sanitizeTargetApp } from '../../data/repositories/copilot.constants';

export function registerCopilotSessionRoutes(app: FastifyInstance, prefix: string): void {
  app.post(`${prefix}/v1/copilot/sessions/start`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as {
      mode?: string;
      targetApp?: string;
      deviceHash?: string;
      cvContextSummary?: string;
    };
    const mode = sanitizeMode(body.mode);
    const targetApp = sanitizeTargetApp(body.targetApp);
    const cachedCv = await getCachedUserCv(userId);
    const cvSummary = String(body.cvContextSummary || cachedCv?.summaryText || '').trim();

    const authRes = await authorizeCopilotModeStart({
      userId,
      mode,
      targetApp,
      cvContextSummary: cvSummary,
      deviceHash: body.deviceHash,
    });

    if (!authRes.allowed) {
      const status =
        authRes.code === 'GLOBAL_CIRCUIT_BREAKER'
          ? 503
          : authRes.code === 'VERIFICATION_REQUIRED'
          ? 403
          : 402;
      return reply.status(status).send({
        ok: false,
        code: authRes.code,
        message: authRes.message,
        cooldownUntil: authRes.cooldownUntil || null,
      });
    }

    const state = await buildCopilotEntitlementState(userId, body.deviceHash);
    return reply.send({
      ok: true,
      session: authRes.session,
      isTrial: authRes.isTrial,
      remainingSeconds: authRes.remainingSeconds,
      state,
    });
  });

  app.post(`${prefix}/v1/copilot/sessions/:id/heartbeat`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = (req.params || {}) as { id: string };
    const body = (req.body || {}) as { deltaSeconds?: number; mode?: string; deviceHash?: string };
    const meter = await meterCopilotHeartbeat({
      userId,
      sessionId: id,
      deltaSeconds: Number(body.deltaSeconds || 5),
      mode: body.mode ? sanitizeMode(body.mode) : undefined,
      deviceHash: body.deviceHash,
    });
    return reply.send(meter);
  });

  app.post(`${prefix}/v1/copilot/sessions/:id/end`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { id } = (req.params || {}) as { id: string };
    const session = await getCopilotSession(id);
    if (!session || session.userId !== userId) {
      return reply.status(404).send({ ok: false, message: 'Session not found' });
    }
    session.status = 'ended';
    session.endedAt = new Date().toISOString();
    await upsertCopilotSession(session);
    return reply.send({ ok: true, session });
  });

  app.post(`${prefix}/v1/copilot/warmup/turn`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as {
      candidateResponse?: string;
      targetRole?: string;
      language?: 'id' | 'en';
      turnIndex?: number;
      deviceHash?: string;
    };
    const state = await buildCopilotEntitlementState(userId, body.deviceHash);
    if (state.wallet.planTier === 'free' && (state.warmupSecondsRemaining ?? 0) <= 0) {
      return reply.status(402).send({
        ok: false,
        code: 'WARMUP_QUOTA_EXHAUSTED',
        message: 'Kuota gratis Warm-up 15 menit hari ini telah habis.',
      });
    }
    const cv = await getCachedUserCv(userId);
    const turn = await generateWarmupTurn({
      candidateResponse: body.candidateResponse,
      targetRole: body.targetRole || cv?.headline,
      cvContextSummary: cv?.summaryText,
      language: body.language || 'en',
      turnIndex: Number(body.turnIndex || 0),
    });
    return reply.send({ ok: true, ...turn });
  });

  app.post(`${prefix}/v1/copilot/turn/interviewer`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
      text?: string;
      mode?: string;
      answerLanguage?: 'id' | 'en';
      targetRole?: string;
    };
    const mode = sanitizeMode(body.mode);
    let questionText = String(body.text || '').trim();
    if (!questionText && body.audioBase64) {
      const stt = await transcribeCopilotAudio({
        audioBase64: body.audioBase64,
        mimeType: body.mimeType,
        language: body.language,
      });
      questionText = stt.text;
    }
    if (!questionText) {
      return reply.send({ ok: true, empty: true, originalQuestion: '', translatedQuestionId: '', bullets: [] });
    }
    const cv = await getCachedUserCv(userId);
    const res = await processInterviewerTurn({
      questionText,
      cvContextSummary: cv?.summaryText,
      includeCvBullets: mode === 'interview' || mode === 'full_assist',
      answerLanguage: body.answerLanguage || 'id',
      targetRole: body.targetRole || cv?.headline,
    });
    return reply.send({ ok: true, ...res });
  });

  app.post(`${prefix}/v1/copilot/turn/applicant`, async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const body = (req.body || {}) as {
      audioBase64?: string;
      mimeType?: string;
      text?: string;
      sourceLang?: string;
      targetLang?: string;
      voiceId?: string;
      dubEnabled?: boolean;
    };
    let sourceText = String(body.text || '').trim();
    if (!sourceText && body.audioBase64) {
      const stt = await transcribeCopilotAudio({
        audioBase64: body.audioBase64,
        mimeType: body.mimeType,
        language: body.sourceLang || 'id',
      });
      sourceText = stt.text;
    }
    if (!sourceText) {
      return reply.send({ ok: true, empty: true, sourceText: '', translatedText: '' });
    }

    const state = await buildCopilotEntitlementState(userId);
    const selectedVoice = state.voices.find((v) => v.id === body.voiceId);
    const embeddingRef =
      selectedVoice && selectedVoice.unlocked ? selectedVoice.embeddingRef : 'af_heart';

    const dub = await processApplicantTurn({
      sourceText,
      sourceLang: body.sourceLang || 'id',
      targetLang: body.targetLang || 'en',
      embeddingRef,
      synthesizeAudio: body.dubEnabled !== false,
    });
    return reply.send({ ok: true, ...dub });
  });
}
