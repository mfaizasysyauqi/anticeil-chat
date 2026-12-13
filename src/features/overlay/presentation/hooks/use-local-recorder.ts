import { useEffect, useRef, useState } from 'react';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import {
  buildRecordingFileName,
  bytesToBase64,
} from '@/features/overlay/domain/usecases/recording';

const CHUNK_INTERVAL_MS = 10_000;
const VIDEO_BITRATE = 1_500_000;

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
    return 'video/webm;codecs=vp9';
  }
  if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) {
    return 'video/webm;codecs=vp8';
  }
  return 'video/webm';
}

export function useLocalRecorder() {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const fileNameRef = useRef('');
  const [isRecording, setIsRecording] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
    };
  }, []);

  const start = (stream: MediaStream) => {
    if (recorderRef.current || typeof MediaRecorder === 'undefined') return;
    const mimeType = pickMimeType();
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: VIDEO_BITRATE,
    });
    fileNameRef.current = buildRecordingFileName(new Date());
    setSavedPath(null);
    recorder.ondataavailable = (event) => {
      if (event.data.size === 0) return;
      event.data
        .arrayBuffer()
        .then((buffer) => {
          const base64Chunk = bytesToBase64(new Uint8Array(buffer));
          return overlayRepository.appendRecordingChunk(fileNameRef.current, base64Chunk);
        })
        .then((path) => {
          if (path) setSavedPath(path);
        })
        .catch(() => {});
    };
    recorder.onstop = () => {
      setIsRecording(false);
    };
    recorder.start(CHUNK_INTERVAL_MS);
    recorderRef.current = recorder;
    setIsRecording(true);
  };

  const stop = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    recorderRef.current = null;
    recorder.stop();
    setIsRecording(false);
  };

  return { isRecording, savedPath, start, stop };
}
