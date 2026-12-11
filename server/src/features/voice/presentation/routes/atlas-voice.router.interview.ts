import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { callServerLlm } from '../../data/repositories/atlas-voice.ai';
import { insertInterviewEntry, listInterviewEntries, removeInterviewEntry } from '../../data/repositories/atlas-voice.data';
import {
  AtlasInterviewContext,
  AtlasInterviewEntry,
  DEFAULT_INTERVIEW_CONTEXT,
} from '../../data/repositories/atlas-voice.types';
import { sendErrorReply } from './atlas-voice.router.errors';

export function registerAtlasVoiceInterviewRoutes(app: FastifyInstance, dp: string): void {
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
