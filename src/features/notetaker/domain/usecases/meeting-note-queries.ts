import { listMeetingNotes } from '@/features/notetaker/data/repositories/notetaker-repository';
import { notetakerTime } from '@/features/notetaker/domain/utils/notetaker-time';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';
import type { MeetingNoteContent, MeetingNoteSearchHit } from '@/shared/contracts/atlas-agent/index';

const MAX_SUMMARY_LENGTH = 280;
const MAX_CONTENT_LENGTH = 8000;

function truncate(text: string, maxLength: number): string {
  const trimmed = text.trim();
  return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength).trimEnd()}...` : trimmed;
}

function buildSearchableText(meeting: MeetingNote): string {
  const notes = meeting.notes;
  return [
    meeting.title,
    notes?.summary,
    ...(notes?.topics ?? []),
    ...(notes?.decisions ?? []),
    ...(notes?.actionItems.map((item) => `${item.text} ${item.owner ?? ''} ${item.dueDate ?? ''}`) ?? []),
    ...(notes?.openQuestions ?? []),
    ...meeting.segments.map((segment) => segment.text),
  ]
    .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
    .join('\n')
    .toLowerCase();
}

function buildNoteContent(meeting: MeetingNote, includeTranscript: boolean): string {
  const notes = meeting.notes;
  const lines: string[] = [
    `${notetakerTime.formatMeetingDate(meeting.createdAt)} · ${notetakerTime.formatDuration(meeting.durationMs)}`,
  ];
  if (notes) {
    if (notes.summary) lines.push('', 'Ringkasan:', notes.summary);
    if (notes.topics.length > 0) lines.push('', 'Topik:', ...notes.topics.map((topic) => `- ${topic}`));
    if (notes.decisions.length > 0) lines.push('', 'Keputusan:', ...notes.decisions.map((decision) => `- ${decision}`));
    if (notes.actionItems.length > 0) {
      lines.push(
        '',
        'Action items:',
        ...notes.actionItems.map((item) => {
          const meta = [item.owner, item.dueDate].filter(Boolean).join(', ');
          return `- [${item.done ? 'x' : ' '}] ${item.text}${meta ? ` (${meta})` : ''}`;
        }),
      );
    }
    if (notes.openQuestions.length > 0) {
      lines.push('', 'Pertanyaan terbuka:', ...notes.openQuestions.map((question) => `- ${question}`));
    }
  }
  if (includeTranscript && meeting.segments.length > 0) {
    lines.push(
      '',
      'Transkrip:',
      ...meeting.segments.map(
        (segment) => `[${notetakerTime.formatTimestamp(segment.offsetMs)}] ${segment.text}`,
      ),
    );
  }
  return lines.join('\n');
}

export function searchMeetingNotes({
  query,
  limit = 5,
}: {
  query: string;
  limit?: number;
}): MeetingNoteSearchHit[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const maxResults = Math.max(1, Math.min(limit, 20));
  return listMeetingNotes()
    .filter((meeting) => {
      if (tokens.length === 0) return true;
      const haystack = buildSearchableText(meeting);
      return tokens.every((token) => haystack.includes(token));
    })
    .slice(0, maxResults)
    .map((meeting) => {
      const firstToken = tokens[0] ?? '';
      const matchingSegment = firstToken
        ? meeting.segments.find((segment) => segment.text.toLowerCase().includes(firstToken))
        : undefined;
      const summary = meeting.notes?.summary || matchingSegment?.text || meeting.segments[0]?.text || '';
      return {
        id: meeting.id,
        title: meeting.title,
        summary: truncate(summary, MAX_SUMMARY_LENGTH),
        createdAt: notetakerTime.formatMeetingDate(meeting.createdAt),
      };
    });
}

export function getMeetingNoteForAtlas({
  meetingId,
  includeTranscript = false,
}: {
  meetingId: string;
  includeTranscript?: boolean;
}): MeetingNoteContent | null {
  const meeting = listMeetingNotes().find((item) => item.id === meetingId);
  if (!meeting) return null;
  return {
    title: meeting.title,
    content: truncate(buildNoteContent(meeting, includeTranscript), MAX_CONTENT_LENGTH),
  };
}
