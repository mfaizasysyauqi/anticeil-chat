import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '@/core/providers/socket-provider';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';

export interface NotePresencePeer {
  userId: string;
  name?: string;
}

interface NoteUpdatedPayload {
  noteId?: string;
  note?: MeetingNote;
  userId?: string;
}

interface NotePresencePayload {
  noteId?: string;
  userId?: string;
  name?: string;
  joined?: boolean;
}

interface NoteUpdateAck {
  success?: boolean;
  version?: number;
  error?: string;
}

interface UseNoteRealtimeOptions {
  noteId: string;
  enabled?: boolean;
  onRemoteNote: (note: MeetingNote) => void;
}

export function useNoteRealtime({
  noteId,
  enabled = true,
  onRemoteNote,
}: UseNoteRealtimeOptions) {
  const [peers, setPeers] = useState<NotePresencePeer[]>([]);
  const onRemoteRef = useRef(onRemoteNote);
  onRemoteRef.current = onRemoteNote;

  useEffect(() => {
    if (!enabled || !noteId) return;

    const socket = getSocket();
    const join = () => socket.emit('NOTE_JOIN', { noteId });

    if (socket.connected) join();
    socket.on('connect', join);

    const handleUpdated = (payload: NoteUpdatedPayload) => {
      if (!payload || payload.noteId !== noteId || !payload.note) return;
      onRemoteRef.current(payload.note);
    };

    const handleConflict = (payload: NoteUpdatedPayload) => {
      if (!payload || payload.noteId !== noteId || !payload.note) return;
      onRemoteRef.current(payload.note);
    };

    const handlePresence = (payload: NotePresencePayload) => {
      if (!payload || payload.noteId !== noteId || !payload.userId) return;

      const userId = payload.userId;
      const name = payload.name;
      const joined = payload.joined !== false;

      setPeers((prev) => {
        if (!joined) return prev.filter((peer) => peer.userId !== userId);
        if (prev.some((peer) => peer.userId === userId)) return prev;
        return [...prev, { userId, name }];
      });
    };

    socket.on('NOTE_UPDATED', handleUpdated);
    socket.on('NOTE_CONFLICT', handleConflict);
    socket.on('NOTE_PRESENCE', handlePresence);

    return () => {
      socket.emit('NOTE_LEAVE', { noteId });
      socket.off('connect', join);
      socket.off('NOTE_UPDATED', handleUpdated);
      socket.off('NOTE_CONFLICT', handleConflict);
      socket.off('NOTE_PRESENCE', handlePresence);
      setPeers([]);
    };
  }, [enabled, noteId]);

  const sendUpdate = useCallback((note: MeetingNote): boolean => {
    const socket = getSocket();
    if (!socket.connected) return false;

    socket.emit('NOTE_UPDATE', { noteId: note.id, note }, (ack?: NoteUpdateAck) => {
      if (ack?.success && typeof ack.version === 'number') {
        onRemoteRef.current({ ...note, version: ack.version });
      }
    });

    return true;
  }, []);

  return { peers, sendUpdate };
}
