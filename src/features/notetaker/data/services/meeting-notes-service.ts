import { translate } from '@/core/i18n';
import { executeAtlasAgentCommand } from '@/shared/api/atlas-agent/atlas-agent-service';
import { getStoredAiConfig } from '@/shared/api/atlas-agent/ai-storage';
import type { AiMessage, AiSystemContext } from '@/shared/contracts/atlas-agent/index';
import type { ActionItem, MeetingNote, MeetingNotes } from '@/features/notetaker/domain/entities/meeting-note';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';

const MAX_CHUNK_CHARS = 14000;
const EMPTY_CONTEXT: AiSystemContext = { colonies: [], channels: [], friends: [], apps: [] };

const NOTES_SYSTEM_PROMPT = [
  'Kamu adalah Atlas Notetaker, pencatat rapat yang teliti.',
  'Ubah transkrip rapat menjadi catatan terstruktur.',
  'Aturan:',
  '- Gunakan hanya informasi dari transkrip. Jangan menambah fakta baru.',
  '- Pertahankan nama orang, istilah teknis, dan angka seperti aslinya.',
  '- Tulis dalam bahasa dominan transkrip.',
  '- Sertakan timestamp [mm:ss] pada poin penting bila tersedia.',
  '- actionItems hanya berisi tugas nyata; owner dan dueDate hanya jika disebut jelas.',
  '- Balas HANYA dengan JSON valid, tanpa markdown, dengan skema:',
  '{"summary":"...","topics":["..."],"decisions":["..."],"actionItems":[{"text":"...","owner":"...","dueDate":"..."}],"openQuestions":["..."]}',
].join('\n');

const CHUNK_SYSTEM_PROMPT = [
  'Kamu adalah Atlas Notetaker, pencatat rapat yang teliti.',
  'Ringkas bagian transkrip rapat ini secara padat, maksimal 250 kata.',
  'Pertahankan: topik, keputusan, action item (beserta owner/deadline bila disebut), pertanyaan terbuka, nama orang, angka, dan timestamp.',
  'Gunakan hanya isi transkrip. Jangan mengarang.',
  'Tulis dalam bahasa dominan transkrip.',
  'Balas berupa poin-poin singkat, bukan JSON.',
].join('\n');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function toTextList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(toText).filter((entry) => entry.length > 0);
}

function toActionItems(value: unknown): ActionItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry, index): ActionItem[] => {
    const record = isRecord(entry) ? entry : null;
    const text = record ? toText(record.text) : toText(entry);
    if (!text) return [];
    const owner = record ? toText(record.owner) : '';
    const dueDate = record ? toText(record.dueDate) : '';
    return [
      {
        id: `act_${Date.now()}_${index}`,
        text,
        owner: owner || undefined,
        dueDate: dueDate || undefined,
        done: false,
      },
    ];
  });
}

function parseMeetingNotes(raw: string): MeetingNotes | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;
  const summary = toText(parsed.summary);
  const topics = toTextList(parsed.topics);
  const decisions = toTextList(parsed.decisions);
  const actionItems = toActionItems(parsed.actionItems);
  const openQuestions = toTextList(parsed.openQuestions);
  if (!summary && topics.length === 0 && decisions.length === 0 && actionItems.length === 0 && openQuestions.length === 0) {
    return null;
  }
  return { summary, topics, decisions, actionItems, openQuestions };
}

function chunkTranscript(lines: string[]): string[] {
  const chunks: string[] = [];
  let current = '';
  for (const line of lines) {
    if (current && current.length + line.length + 1 > MAX_CHUNK_CHARS) {
      chunks.push(current);
      current = line;
    } else {
      current = current ? `${current}\n${line}` : line;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function buildFinalUserPrompt({
  meeting,
  transcript,
  partialSummaries,
}: {
  meeting: MeetingNote;
  transcript: string;
  partialSummaries: string[];
}): string {
  const header = `Judul meeting: ${meeting.title}\nTanggal: ${notetakerTime.formatMeetingDate(meeting.createdAt)}`;
  if (partialSummaries.length === 0) {
    return `${header}\n\nTranskrip rapat:\n\n${transcript}`;
  }
  const sections = partialSummaries.map((summary, index) => `Bagian ${index + 1}:\n${summary}`);
  return [
    header,
    'Ringkasan bertahap dari transkrip rapat (berurutan):',
    ...sections,
    'Susun catatan akhir dari ringkasan bertahap di atas. Jangan menambah fakta yang tidak ada di ringkasan.',
  ].join('\n\n');
}

async function askAtlas({
  systemPrompt,
  userPrompt,
}: {
  systemPrompt: string;
  userPrompt: string;
}): Promise<{ text: string; error?: string }> {
  const message: AiMessage = {
    id: `msg_${Date.now()}`,
    role: 'user',
    content: userPrompt,
    createdAt: new Date().toISOString(),
  };
  const result = await executeAtlasAgentCommand({
    messages: [message],
    context: EMPTY_CONTEXT,
    config: getStoredAiConfig(),
    systemPromptOverride: systemPrompt,
    disableTools: true,
  });
  if (result.errorStatus) {
    return { text: '', error: result.replyText || translate('Atlas AI sedang tidak tersedia.') };
  }
  return { text: result.replyText.trim() };
}

export async function generateMeetingNotes({
  meeting,
}: {
  meeting: MeetingNote;
}): Promise<GenerateMeetingNotesResult> {
  const lines = meeting.segments
    .map((segment) => `[${notetakerTime.formatTimestamp(segment.offsetMs)}] ${segment.text}`)
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return { notes: null, error: translate('Transkrip masih kosong. Rekam meeting terlebih dahulu.') };
  }

  const chunks = chunkTranscript(lines);
  const partialSummaries: string[] = [];
  if (chunks.length > 1) {
    for (const chunk of chunks) {
      const mapped = await askAtlas({
        systemPrompt: CHUNK_SYSTEM_PROMPT,
        userPrompt: `Transkrip bagian rapat:\n\n${chunk}`,
      });
      if (mapped.error) return { notes: null, error: mapped.error };
      partialSummaries.push(mapped.text);
    }
  }

  const finalPrompt = buildFinalUserPrompt({
    meeting,
    transcript: lines.join('\n'),
    partialSummaries,
  });
  const first = await askAtlas({ systemPrompt: NOTES_SYSTEM_PROMPT, userPrompt: finalPrompt });
  if (first.error) return { notes: null, error: first.error };
  const firstNotes = parseMeetingNotes(first.text);
  if (firstNotes) return { notes: firstNotes };

  const retry = await askAtlas({
    systemPrompt: NOTES_SYSTEM_PROMPT,
    userPrompt: `${finalPrompt}\n\nBalasan sebelumnya tidak valid sebagai JSON. Balas ulang HANYA dengan JSON valid sesuai skema.`,
  });
  if (retry.error) return { notes: null, error: retry.error };
  const retryNotes = parseMeetingNotes(retry.text);
  if (retryNotes) return { notes: retryNotes };
  return { notes: null, error: translate('Atlas gagal menyusun catatan. Coba lagi.') };
}

export interface GenerateMeetingNotesResult {
  notes: MeetingNotes | null;
  error?: string;
}
