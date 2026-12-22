import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';
import type {
  ActionItem,
  MeetingNote,
  MeetingNotes,
  MeetingNotesStatus,
  TranscriptSegment,
} from '@/features/notetaker/domain/entities/meeting-note';
import { meetingNotesApi } from '@/features/notetaker/data/services/meeting-notes-api';

const STORAGE_KEY = 'anticeil_notetaker_meetings_v1';
const MAX_STORED_MEETINGS = 40;
const SYNC_DEBOUNCE_MS = 2000;

const pendingUpserts = new Map<string, number>();

function queueUpsert(note: MeetingNote): void {
  const existing = pendingUpserts.get(note.id);
  if (existing !== undefined) window.clearTimeout(existing);

  const timer = window.setTimeout(() => {
    pendingUpserts.delete(note.id);
    meetingNotesApi.upsert(note).catch(() => undefined);
  }, SYNC_DEBOUNCE_MS);

  pendingUpserts.set(note.id, timer);
}

function cancelUpsert(id: string): void {
  const existing = pendingUpserts.get(id);
  if (existing !== undefined) {
    window.clearTimeout(existing);
    pendingUpserts.delete(id);
  }
}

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

function toCaptureSource(value: unknown): AudioCaptureSource {
  return value === 'tab' || value === 'peers' ? value : 'mic';
}

function toSegment(value: unknown): TranscriptSegment | null {
  if (!isRecord(value)) return null;
  const text = toText(value.text);
  if (!text) return null;
  return {
    id: toText(value.id) || `seg_${Math.random().toString(36).slice(2, 9)}`,
    text,
    offsetMs: typeof value.offsetMs === 'number' && Number.isFinite(value.offsetMs) ? value.offsetMs : 0,
    createdAt: toText(value.createdAt) || new Date().toISOString(),
    source: toCaptureSource(value.source),
  };
}

function toActionItem(value: unknown, index: number): ActionItem | null {
  const record = isRecord(value) ? value : null;
  const text = record ? toText(record.text) : toText(value);
  if (!text) return null;
  const owner = record ? toText(record.owner) : '';
  const dueDate = record ? toText(record.dueDate) : '';
  return {
    id: (record && toText(record.id)) || `act_${index}_${Math.random().toString(36).slice(2, 7)}`,
    text,
    owner: owner || undefined,
    dueDate: dueDate || undefined,
    done: record?.done === true,
  };
}

function toMeetingNotes(value: unknown): MeetingNotes | null {
  if (!isRecord(value)) return null;
  const summary = toText(value.summary);
  const topics = toTextList(value.topics);
  const decisions = toTextList(value.decisions);
  const openQuestions = toTextList(value.openQuestions);
  const actionItems = Array.isArray(value.actionItems)
    ? value.actionItems.map(toActionItem).filter((item): item is ActionItem => item !== null)
    : [];
  if (!summary && topics.length === 0 && decisions.length === 0 && actionItems.length === 0 && openQuestions.length === 0) {
    return null;
  }
  return { summary, topics, decisions, actionItems, openQuestions };
}

function toNotesStatus(value: unknown): MeetingNotesStatus {
  return value === 'generating' || value === 'error' ? value : 'idle';
}

function toMeetingNote(value: unknown): MeetingNote | null {
  if (!isRecord(value)) return null;
  const id = toText(value.id);
  if (!id) return null;
  const createdAt = toText(value.createdAt) || new Date().toISOString();
  const segments = Array.isArray(value.segments)
    ? value.segments.map(toSegment).filter((segment): segment is TranscriptSegment => segment !== null)
    : [];
  const notesError = toText(value.notesError);
  return {
    id,
    title: toText(value.title) || 'Meeting',
    createdAt,
    updatedAt: toText(value.updatedAt) || createdAt,
    durationMs: typeof value.durationMs === 'number' && Number.isFinite(value.durationMs) ? value.durationMs : 0,
    language: toText(value.language) || 'id',
    segments,
    notes: toMeetingNotes(value.notes),
    notesStatus: toNotesStatus(value.notesStatus),
    notesError: notesError || undefined,
  };
}

function sortNewestFirst(meetings: MeetingNote[]): MeetingNote[] {
  return [...meetings].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function writeMeetingNotes(meetings: MeetingNote[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meetings));
    window.dispatchEvent(new CustomEvent('anticeil_notetaker_changed'));
  } catch (error) {
    console.warn('Failed to persist notetaker meetings', error);
  }
}

export function createMeetingNote({ language }: { language: string }): MeetingNote {
  const now = new Date().toISOString();
  return {
    id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: new Date().toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
    createdAt: now,
    updatedAt: now,
    durationMs: 0,
    language,
    segments: [],
    notes: null,
    notesStatus: 'idle',
  };
}

export function listMeetingNotes(): MeetingNote[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortNewestFirst(parsed.map(toMeetingNote).filter((meeting): meeting is MeetingNote => meeting !== null));
  } catch (error) {
    console.warn('Failed to read notetaker meetings', error);
    return [];
  }
}

export function saveMeetingNote(meeting: MeetingNote): MeetingNote[] {
  const next = sortNewestFirst([meeting, ...listMeetingNotes().filter((item) => item.id !== meeting.id)]).slice(
    0,
    MAX_STORED_MEETINGS,
  );
  writeMeetingNotes(next);
  queueUpsert(meeting);
  return next;
}

export function deleteMeetingNote(id: string): MeetingNote[] {
  const next = listMeetingNotes().filter((meeting) => meeting.id !== id);
  writeMeetingNotes(next);
  cancelUpsert(id);
  meetingNotesApi.remove(id).catch(() => undefined);
  return next;
}

export async function syncMeetingNotes(): Promise<MeetingNote[]> {
  const local = listMeetingNotes();
  const remote = await meetingNotesApi.list();
  const byId = new Map<string, MeetingNote>();

  for (const note of [...remote, ...local]) byId.set(note.id, note);

  const merged = sortNewestFirst([...byId.values()]).slice(0, MAX_STORED_MEETINGS);
  writeMeetingNotes(merged);

  const remoteIds = new Set(remote.map((note) => note.id));
  for (const note of local) {
    if (!remoteIds.has(note.id)) queueUpsert(note);
  }

  return merged;
}
