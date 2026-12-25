import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { translate } from '@/core/i18n';
import { useAudioCaptureRecorder } from '@/shared/hooks/use-audio-capture-recorder';
import type { AudioCaptureSource } from '@/shared/contracts/voice/audio-capture';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { transcribeAudioWithActiveProvider } from '@/features/voice/data/services/whisper-service';
import {
  applyServerMeetingNote,
  createMeetingNote,
  deleteMeetingNote,
  listMeetingNotes,
  saveMeetingNote,
  syncMeetingNotes,
} from '@/features/notetaker/data/repositories/notetaker-repository';
import { generateMeetingNotes } from '@/features/notetaker/data/services/meeting-notes-service';
import type {
  MeetingNote,
  NotetakerLanguage,
  NoteBlock,
  TranscriptSegment,
} from '@/features/notetaker/domain/entities/meeting-note';

export function useNotetaker({
  participants = [],
  defaultSource = 'tab',
  defaultLanguage = 'id',
}: UseNotetakerOptions = {}) {
  const [meetings, setMeetings] = useState<MeetingNote[]>(() => listMeetingNotes());
  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [source, setSource] = useState<AudioCaptureSource>(defaultSource);
  const [language, setLanguage] = useState<NotetakerLanguage>(defaultLanguage);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [pendingSegments, setPendingSegments] = useState(0);
  const [isStarting, setIsStarting] = useState(false);

  const meetingsRef = useRef(meetings);
  meetingsRef.current = meetings;
  const languageRef = useRef(language);
  languageRef.current = language;
  const activeMeetingIdRef = useRef<string | null>(activeMeetingId);
  activeMeetingIdRef.current = activeMeetingId;
  const startedAtRef = useRef(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const isStartingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    syncMeetingNotes()
      .then((merged) => {
        if (!cancelled) setMeetings(merged);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  const persistMeeting = useCallback((meeting: MeetingNote) => {
    setMeetings(saveMeetingNote(meeting));
  }, []);

  const appendSegment = useCallback(
    ({
      meetingId,
      text,
      captureSource,
      offsetMs,
    }: {
      meetingId: string;
      text: string;
      captureSource: AudioCaptureSource;
      offsetMs: number;
    }) => {
      const meeting = meetingsRef.current.find((item) => item.id === meetingId);
      if (!meeting) return;
      const segment: TranscriptSegment = {
        id: `seg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text,
        offsetMs,
        createdAt: new Date().toISOString(),
        source: captureSource,
      };
      persistMeeting({
        ...meeting,
        segments: [...meeting.segments, segment],
        durationMs: Math.max(meeting.durationMs, segment.offsetMs),
        updatedAt: new Date().toISOString(),
      });
    },
    [persistMeeting],
  );

  const handleSegmentReady = useCallback(
    (blob: Blob, captureSource: AudioCaptureSource): Promise<void> => {
      const meetingId = activeMeetingIdRef.current;
      if (!meetingId) return Promise.resolve();
      const offsetMs = Date.now() - startedAtRef.current;
      const run = async (): Promise<void> => {
        setPendingSegments((count) => count + 1);
        try {
          const activeLanguage = languageRef.current === 'auto' ? '' : languageRef.current;
          const text = await transcribeAudioWithActiveProvider(blob, activeLanguage);
          if (text) {
            appendSegment({ meetingId, text, captureSource, offsetMs });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : translate('Gagal mentranskrip potongan audio.');
          toast.error(message);
        } finally {
          setPendingSegments((count) => Math.max(0, count - 1));
        }
      };
      const task = queueRef.current.then(run);
      queueRef.current = task;
      return task;
    },
    [appendSegment],
  );

  const {
    isRecording,
    audioLevel,
    startRecording: startCapture,
    stopRecording: stopCapture,
  } = useAudioCaptureRecorder({
    participants,
    autoVad: true,
    onSegmentReady: handleSegmentReady,
    onError: (message) => toast.error(message),
  });

  const wasRecordingRef = useRef(false);
  useEffect(() => {
    if (wasRecordingRef.current && !isRecording) {
      const meetingId = activeMeetingIdRef.current;
      const meeting = meetingId ? meetingsRef.current.find((item) => item.id === meetingId) : null;
      if (meeting) {
        persistMeeting({ ...meeting, durationMs: Date.now() - startedAtRef.current });
      }
    }
    wasRecordingRef.current = isRecording;
  }, [isRecording, persistMeeting]);

  useEffect(() => {
    if (!isRecording) return;
    const interval = window.setInterval(() => {
      setElapsedMs(Date.now() - startedAtRef.current);
    }, 500);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  const createBlankMeeting = useCallback(() => {
    const meeting = createMeetingNote({ language });
    persistMeeting(meeting);
    setActiveMeetingId(meeting.id);
    return meeting;
  }, [language, persistMeeting]);

  const startRecording = useCallback(async () => {
    if (isRecording || isStartingRef.current) return;
    isStartingRef.current = true;
    setIsStarting(true);
    try {
      const meeting = createMeetingNote({ language });
      startedAtRef.current = Date.now();
      setElapsedMs(0);
      persistMeeting(meeting);
      setActiveMeetingId(meeting.id);
      const started = await startCapture(source);
      if (!started) {
        setMeetings(deleteMeetingNote(meeting.id));
        setActiveMeetingId(null);
      }
    } finally {
      isStartingRef.current = false;
      setIsStarting(false);
    }
  }, [isRecording, language, persistMeeting, source, startCapture]);

  const stopRecording = useCallback(() => {
    stopCapture();
  }, [stopCapture]);

  const generateNotes = useCallback(
    async (meetingId: string) => {
      const meeting = meetingsRef.current.find((item) => item.id === meetingId);
      if (!meeting) return;
      if (meeting.segments.length === 0) {
        toast.error(translate('Transkrip masih kosong. Rekam meeting terlebih dahulu.'));
        return;
      }
      persistMeeting({ ...meeting, notesStatus: 'generating', notesError: undefined });
      const result = await generateMeetingNotes({ meeting });
      const latest = meetingsRef.current.find((item) => item.id === meetingId) ?? meeting;
      persistMeeting({
        ...latest,
        notes: result.notes ?? latest.notes,
        notesStatus: result.notes ? 'idle' : 'error',
        notesError: result.error,
        updatedAt: new Date().toISOString(),
      });
      if (result.notes) {
        toast.success(translate('Catatan meeting siap.'));
      } else if (result.error) {
        toast.error(result.error);
      }
    },
    [persistMeeting],
  );

  const renameMeeting = useCallback(
    (meetingId: string, title: string) => {
      const trimmed = title.trim();
      const meeting = meetingsRef.current.find((item) => item.id === meetingId);
      if (!meeting || !trimmed || trimmed === meeting.title) return;
      persistMeeting({ ...meeting, title: trimmed, updatedAt: new Date().toISOString() });
    },
    [persistMeeting],
  );

  const toggleActionItem = useCallback(
    (meetingId: string, actionId: string) => {
      const meeting = meetingsRef.current.find((item) => item.id === meetingId);
      if (!meeting?.notes) return;
      const actionItems = meeting.notes.actionItems.map((item) =>
        item.id === actionId ? { ...item, done: !item.done } : item,
      );
      persistMeeting({
        ...meeting,
        notes: { ...meeting.notes, actionItems },
        updatedAt: new Date().toISOString(),
      });
    },
    [persistMeeting],
  );

  const updateNoteBlocks = useCallback(
    (meetingId: string, blocks: NoteBlock[]) => {
      const meeting = meetingsRef.current.find((item) => item.id === meetingId);
      if (!meeting) return;
      const notes = meeting.notes;
      persistMeeting({
        ...meeting,
        notes: {
          summary: notes?.summary || '',
          topics: notes?.topics || [],
          decisions: notes?.decisions || [],
          actionItems: notes?.actionItems || [],
          openQuestions: notes?.openQuestions || [],
          blocks,
        },
        updatedAt: new Date().toISOString(),
      });
    },
    [persistMeeting],
  );

  const applyServerNote = useCallback((note: MeetingNote) => {
    setMeetings(applyServerMeetingNote(note));
  }, []);

  const deleteMeeting = useCallback(
    (meetingId: string) => {
      if (meetingId === activeMeetingIdRef.current && isRecording) {
        stopCapture();
      }
      setMeetings(deleteMeetingNote(meetingId));
      if (activeMeetingIdRef.current === meetingId) {
        setActiveMeetingId(null);
      }
    },
    [isRecording, stopCapture],
  );

  const activeMeeting = activeMeetingId
    ? meetings.find((meeting) => meeting.id === activeMeetingId) ?? null
    : null;

  return {
    meetings,
    activeMeeting,
    activeMeetingId,
    setActiveMeetingId,
    source,
    setSource,
    language,
    setLanguage,
    isRecording,
    isStarting,
    audioLevel,
    elapsedMs,
    pendingSegments,
    createBlankMeeting,
    startRecording,
    stopRecording,
    generateNotes,
    renameMeeting,
    toggleActionItem,
    updateNoteBlocks,
    applyServerNote,
    deleteMeeting,
  };
}

export type NotetakerController = ReturnType<typeof useNotetaker>;

export interface UseNotetakerOptions {
  participants?: CallParticipant[];
  defaultSource?: AudioCaptureSource;
  defaultLanguage?: NotetakerLanguage;
}
