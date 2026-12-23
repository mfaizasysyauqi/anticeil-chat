import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';

export interface TranscriptSegment {
  id: string;
  text: string;
  offsetMs: number;
  createdAt: string;
  source: AudioCaptureSource;
}

export interface ActionItem {
  id: string;
  text: string;
  owner?: string;
  dueDate?: string;
  done: boolean;
}

export type NoteBlockType = 'paragraph' | 'heading' | 'checklist' | 'code' | 'quote' | 'divider';

export interface NoteBlock {
  id: string;
  type: NoteBlockType;
  text: string;
  checked?: boolean;
}

export interface MeetingNotes {
  summary: string;
  topics: string[];
  decisions: string[];
  actionItems: ActionItem[];
  openQuestions: string[];
  blocks?: NoteBlock[];
}

export type MeetingNotesStatus = 'idle' | 'generating' | 'error';

export interface MeetingNote {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  durationMs: number;
  language: string;
  segments: TranscriptSegment[];
  notes: MeetingNotes | null;
  notesStatus: MeetingNotesStatus;
  notesError?: string;
  version?: number;
}

export type NotetakerLanguage = 'id' | 'en' | 'auto';
