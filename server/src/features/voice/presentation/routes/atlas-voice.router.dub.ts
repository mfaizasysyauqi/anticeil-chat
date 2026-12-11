import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { callServerLlm, synthesizeTtsAudio } from '../../data/repositories/atlas-voice.ai';
import { insertDubEntry, listDubEntries, removeDubEntry } from '../../data/repositories/atlas-voice.data';
import {
  AtlasDubEntry,
  AtlasDubPreferences,
  BCP47_MAP,
  DEFAULT_DUB_PREFS,
  LANG_LABELS,
} from '../../data/repositories/atlas-voice.types';
import { sendErrorReply } from './atlas-voice.router.errors';

export function registerAtlasVoiceDubRoutes(app: FastifyInstance, dp: string): void {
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
}
