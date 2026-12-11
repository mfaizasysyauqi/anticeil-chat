import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../config/env';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, requireAuthUserId } from '../../infrastructure/db';
import { GROQ_CHAT_BASE, OPENAI_CHAT_BASE, callServerLlm, getServerFallbackAiTarget, resolveSafeAiEndpointBase, synthesizeTtsAudio } from './atlas-voice.ai';
import { insertDubEntry, insertInterviewEntry, listDubEntries, listInterviewEntries, removeDubEntry, removeInterviewEntry } from './atlas-voice.data';
import { AtlasDubEntry, AtlasDubPreferences, AtlasInterviewContext, AtlasInterviewEntry, BCP47_MAP, DEFAULT_DUB_PREFS, DEFAULT_INTERVIEW_CONTEXT, HttpUpstreamError, LANG_LABELS } from './atlas-voice.types';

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
