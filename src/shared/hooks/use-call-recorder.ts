import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type { Socket } from 'socket.io-client';
import type { CallParticipant } from '@/shared/contracts/voice/index';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';
import { desktopOverlayBridge } from '@/shared/api/overlay/overlay-api';

export interface CallRecorderControls {
  isSupported: boolean;
  isRecording: boolean;
  elapsedSeconds: number;
  recordedCount: number;
  savedFiles: string[];
  peerRecordingNames: string[];
  error: string | null;
  start: () => void;
  stop: () => void;
}

export interface UseCallRecorderOptions {
  participants: CallParticipant[];
  channelId: string;
  channelName: string;
  socket: Socket | null;
  currentUserId?: string;
  currentUserName?: string;
}

interface ActiveRecorder {
  recorder: MediaRecorder;
  fileName: string;
  mimeType: string;
  stream: MediaStream;
  chunks: Blob[];
  pending: Promise<void>;
}

const CHUNK_INTERVAL_MS = 2000;
const MIME_CANDIDATES = [
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
  'audio/webm;codecs=opus',
  'audio/webm',
];

function pickMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  return MIME_CANDIDATES.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? null;
}

function isRecorderSupported(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return false;
  return isTauriRuntime() || Capacitor.isNativePlatform();
}

function sanitizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'peserta';
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function downloadBlobToDevice(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function useCallRecorder({
  participants,
  channelId,
  channelName,
  socket,
  currentUserId,
  currentUserName,
}: UseCallRecorderOptions): CallRecorderControls {
  const isSupported = isRecorderSupported();
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [savedFiles, setSavedFiles] = useState<string[]>([]);
  const [peerRecordingNames, setPeerRecordingNames] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const recordersRef = useRef<Map<string, ActiveRecorder>>(new Map());
  const sessionRef = useRef<string>('');
  const startedAtRef = useRef<number>(0);
  const savedFilesRef = useRef<string[]>([]);

  const trackSavedFile = useCallback((fileName: string) => {
    savedFilesRef.current = [...savedFilesRef.current, fileName];
    setSavedFiles(savedFilesRef.current);
  }, []);

  const finalizeRecorder = useCallback(
    async (entry: ActiveRecorder) => {
      await entry.pending;
      if (!isTauriRuntime() && entry.chunks.length > 0) {
        downloadBlobToDevice(entry.fileName, new Blob(entry.chunks, { type: entry.mimeType }));
      }
      trackSavedFile(entry.fileName);
    },
    [trackSavedFile],
  );

  const startRecorderForParticipant = useCallback(
    (participant: CallParticipant) => {
      const stream = participant.stream;
      if (!stream || stream.getTracks().length === 0) return;
      const existing = recordersRef.current.get(participant.socketId);
      if (existing && existing.stream === stream) return;
      if (existing) {
        existing.recorder.onstop = () => {
          void finalizeRecorder(existing);
        };
        existing.recorder.stop();
        recordersRef.current.delete(participant.socketId);
      }
      const mimeType = pickMimeType();
      if (!mimeType) {
        setError('Format rekaman tidak didukung browser ini.');
        return;
      }
      try {
        const recorder = new MediaRecorder(stream, { mimeType });
        const fileName = `call-${sanitizeName(channelName)}-${sessionRef.current}-${sanitizeName(participant.userName)}.webm`;
        const entry: ActiveRecorder = {
          recorder,
          fileName,
          mimeType,
          stream,
          chunks: [],
          pending: Promise.resolve(),
        };
        recorder.ondataavailable = (event) => {
          if (event.data.size === 0) return;
          entry.pending = entry.pending.then(async () => {
            if (isTauriRuntime()) {
              await desktopOverlayBridge.appendRecordingChunk(entry.fileName, await blobToBase64(event.data));
            } else {
              entry.chunks.push(event.data);
            }
          }).catch((err: unknown) => {
            setError(err instanceof Error ? err.message : 'Gagal menyimpan rekaman.');
          });
        };
        recorder.start(CHUNK_INTERVAL_MS);
        recordersRef.current.set(participant.socketId, entry);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memulai rekaman.');
      }
    },
    [channelName, finalizeRecorder],
  );

  const emitRecordingState = useCallback(
    (next: boolean) => {
      socket?.emit('COMMUNITY_CALL_RECORDING_STATE', {
        channelId,
        isRecording: next,
        userName: currentUserName,
      });
    },
    [socket, channelId, currentUserName],
  );

  useEffect(() => {
    if (!socket) return;
    const handlePeerRecording = (data: {
      channelId?: string;
      userId?: string;
      userName?: string;
      isRecording?: boolean;
    }) => {
      if (!data || data.channelId !== channelId) return;
      if (data.userId && currentUserId && data.userId === currentUserId) return;
      const name = data.userName || 'Peserta';
      setPeerRecordingNames((prev) => {
        if (data.isRecording) return prev.includes(name) ? prev : [...prev, name];
        return prev.filter((item) => item !== name);
      });
    };
    socket.on('COMMUNITY_CALL_RECORDING_STATE', handlePeerRecording);
    return () => {
      socket.off('COMMUNITY_CALL_RECORDING_STATE', handlePeerRecording);
    };
  }, [socket, channelId, currentUserId]);

  const start = useCallback(() => {
    if (!isSupported || isRecording) return;
    sessionRef.current = String(Date.now());
    startedAtRef.current = Date.now();
    savedFilesRef.current = [];
    setSavedFiles([]);
    setError(null);
    setElapsedSeconds(0);
    setIsRecording(true);
    emitRecordingState(true);
  }, [emitRecordingState, isRecording, isSupported]);

  const stop = useCallback(() => {
    if (!isRecording) return;
    setIsRecording(false);
    emitRecordingState(false);
    const entries = Array.from(recordersRef.current.values());
    recordersRef.current.clear();
    entries.forEach((entry) => {
      entry.recorder.onstop = () => {
        void finalizeRecorder(entry);
      };
      try {
        entry.recorder.stop();
      } catch {
        void finalizeRecorder(entry);
      }
    });
  }, [emitRecordingState, finalizeRecorder, isRecording]);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording) return;
    participants.forEach(startRecorderForParticipant);
    recordersRef.current.forEach((entry, socketId) => {
      const stillPresent = participants.some((participant) => participant.socketId === socketId);
      if (stillPresent) return;
      recordersRef.current.delete(socketId);
      entry.recorder.onstop = () => {
        void finalizeRecorder(entry);
      };
      try {
        entry.recorder.stop();
      } catch {
        void finalizeRecorder(entry);
      }
    });
  }, [participants, isRecording, startRecorderForParticipant, finalizeRecorder]);

  useEffect(() => {
    return () => {
      emitRecordingState(false);
      recordersRef.current.forEach((entry) => {
        try {
          entry.recorder.stop();
        } catch {
          return;
        }
      });
      recordersRef.current.clear();
    };
  }, [channelId, emitRecordingState]);

  return {
    isSupported,
    isRecording,
    elapsedSeconds,
    recordedCount: isRecording ? recordersRef.current.size : 0,
    savedFiles,
    peerRecordingNames,
    error,
    start,
    stop,
  };
}
