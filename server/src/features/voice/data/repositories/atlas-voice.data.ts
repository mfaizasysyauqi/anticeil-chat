import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { ensureAtlasVoiceTables } from './atlas-voice.tables';
import { AtlasDubEntry, AtlasInterviewEntry } from './atlas-voice.types';

export async function listDubEntries(userId: string, channelId?: string): Promise<AtlasDubEntry[]> {
  await ensureAtlasVoiceTables();
  try {
    const rows = channelId
      ? await dbQuery<any>(
          `SELECT id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at
           FROM anticeil_atlas_dub_entries
           WHERE user_id = $1 AND channel_id = $2
           ORDER BY created_at DESC LIMIT 100`,
          [userId, channelId]
        )
      : await dbQuery<any>(
          `SELECT id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at
           FROM anticeil_atlas_dub_entries
           WHERE user_id = $1
           ORDER BY created_at DESC LIMIT 100`,
          [userId]
        );
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      channelId: r.channel_id,
      sourceLang: r.source_lang,
      targetLang: r.target_lang,
      sourceText: r.source_text,
      translatedText: r.translated_text,
      speakerName: r.speaker_name || undefined,
      ttsEngine: r.tts_engine || undefined,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  } catch {
    const list = await kvGet<AtlasDubEntry[]>(`atlas_dub_history_${userId}`, []);
    const filtered = channelId ? list.filter((e) => e.channelId === channelId) : list;
    return filtered.slice(0, 100);
  }
}

export async function insertDubEntry(entry: AtlasDubEntry): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    await dbQuery(
      `INSERT INTO anticeil_atlas_dub_entries
         (id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO NOTHING`,
      [
        entry.id,
        entry.userId,
        entry.channelId,
        entry.sourceLang,
        entry.targetLang,
        entry.sourceText,
        entry.translatedText,
        entry.speakerName || null,
        entry.ttsEngine || null,
        entry.createdAt,
      ]
    );
    return;
  } catch {
    const existing = await kvGet<AtlasDubEntry[]>(`atlas_dub_history_${entry.userId}`, []);
    await kvSet(`atlas_dub_history_${entry.userId}`, [entry, ...existing.filter((i) => i.id !== entry.id)].slice(0, 200));
  }
}

export async function removeDubEntry(userId: string, id?: string, channelId?: string): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    if (id) {
      await dbQuery('DELETE FROM anticeil_atlas_dub_entries WHERE id = $1 AND user_id = $2', [id, userId]);
    } else if (channelId) {
      await dbQuery('DELETE FROM anticeil_atlas_dub_entries WHERE user_id = $1 AND channel_id = $2', [userId, channelId]);
    } else {
      await dbQuery('DELETE FROM anticeil_atlas_dub_entries WHERE user_id = $1', [userId]);
    }
    return;
  } catch {
    const existing = await kvGet<AtlasDubEntry[]>(`atlas_dub_history_${userId}`, []);
    const next = id
      ? existing.filter((e) => e.id !== id)
      : channelId
        ? existing.filter((e) => e.channelId !== channelId)
        : [];
    await kvSet(`atlas_dub_history_${userId}`, next);
  }
}

export async function listInterviewEntries(userId: string, channelId?: string): Promise<AtlasInterviewEntry[]> {
  await ensureAtlasVoiceTables();
  try {
    const rows = channelId
      ? await dbQuery<any>(
          `SELECT id, user_id, channel_id, speaker, question, answer, role_title, created_at
           FROM anticeil_atlas_interview_entries
           WHERE user_id = $1 AND channel_id = $2
           ORDER BY created_at DESC LIMIT 100`,
          [userId, channelId]
        )
      : await dbQuery<any>(
          `SELECT id, user_id, channel_id, speaker, question, answer, role_title, created_at
           FROM anticeil_atlas_interview_entries
           WHERE user_id = $1
           ORDER BY created_at DESC LIMIT 100`,
          [userId]
        );
    return rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      channelId: r.channel_id,
      speaker: r.speaker === 'Kandidat' ? 'Kandidat' : 'Interviewer',
      question: r.question,
      answer: r.answer,
      roleTitle: r.role_title || undefined,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  } catch {
    const list = await kvGet<AtlasInterviewEntry[]>(`atlas_interview_history_${userId}`, []);
    const filtered = channelId ? list.filter((e) => e.channelId === channelId) : list;
    return filtered.slice(0, 100);
  }
}

export async function insertInterviewEntry(entry: AtlasInterviewEntry): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    await dbQuery(
      `INSERT INTO anticeil_atlas_interview_entries
         (id, user_id, channel_id, speaker, question, answer, role_title, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO NOTHING`,
      [
        entry.id,
        entry.userId,
        entry.channelId,
        entry.speaker,
        entry.question,
        entry.answer,
        entry.roleTitle || null,
        entry.createdAt,
      ]
    );
    return;
  } catch {
    const existing = await kvGet<AtlasInterviewEntry[]>(`atlas_interview_history_${entry.userId}`, []);
    await kvSet(
      `atlas_interview_history_${entry.userId}`,
      [entry, ...existing.filter((i) => i.id !== entry.id)].slice(0, 200)
    );
  }
}

export async function removeInterviewEntry(userId: string, id?: string, channelId?: string): Promise<void> {
  await ensureAtlasVoiceTables();
  try {
    if (id) {
      await dbQuery('DELETE FROM anticeil_atlas_interview_entries WHERE id = $1 AND user_id = $2', [id, userId]);
    } else if (channelId) {
      await dbQuery('DELETE FROM anticeil_atlas_interview_entries WHERE user_id = $1 AND channel_id = $2', [userId, channelId]);
    } else {
      await dbQuery('DELETE FROM anticeil_atlas_interview_entries WHERE user_id = $1', [userId]);
    }
    return;
  } catch {
    const existing = await kvGet<AtlasInterviewEntry[]>(`atlas_interview_history_${userId}`, []);
    const next = id
      ? existing.filter((e) => e.id !== id)
      : channelId
        ? existing.filter((e) => e.channelId !== channelId)
        : [];
    await kvSet(`atlas_interview_history_${userId}`, next);
  }
}
