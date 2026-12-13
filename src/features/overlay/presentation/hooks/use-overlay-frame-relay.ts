import { useEffect } from 'react';
import { useCallMediaEntries, type CallMediaEntry } from '@/shared/hooks/call-media-registry';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';

const FRAME_INTERVAL_MS = 600;
const FRAME_MAX_WIDTH = 280;
const FRAME_QUALITY = 0.5;
const MAX_RELAY_STREAMS = 4;

interface FrameCapture {
  video: HTMLVideoElement;
  timer: number;
}

interface UseOverlayFrameRelayParams {
  enabled: boolean;
  isOverlayWindow: boolean;
}

export function useOverlayFrameRelay({
  enabled,
  isOverlayWindow,
}: UseOverlayFrameRelayParams) {
  const entries = useCallMediaEntries();
  const streamKey = entries.map((entry) => `${entry.id}:${entry.stream.id}`).join('|');

  useEffect(() => {
    if (!enabled || isOverlayWindow || typeof document === 'undefined') return;
    const captures: FrameCapture[] = [];
    let cancelled = false;

    const captureEntry = (entry: CallMediaEntry) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.srcObject = entry.stream;
      video
        .play()
        .then(() => {
          if (cancelled) {
            video.pause();
            video.srcObject = null;
            return;
          }
          const canvas = document.createElement('canvas');
          const sourceWidth = video.videoWidth || 320;
          const sourceHeight = video.videoHeight || 180;
          const width = Math.min(FRAME_MAX_WIDTH, sourceWidth);
          const height = Math.max(1, Math.round(width * (sourceHeight / sourceWidth)));
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          if (!context) return;
          const timer = window.setInterval(() => {
            if (video.readyState < 2) return;
            context.drawImage(video, 0, 0, width, height);
            overlayRepository.emitOverlayFrame({
              id: entry.id,
              kind: entry.kind,
              userName: entry.userName,
              dataUrl: canvas.toDataURL('image/jpeg', FRAME_QUALITY),
              width,
              height,
            });
          }, FRAME_INTERVAL_MS);
          captures.push({ video, timer });
        })
        .catch(() => {
          video.srcObject = null;
        });
    };

    for (const entry of entries.slice(0, MAX_RELAY_STREAMS)) {
      captureEntry(entry);
    }

    return () => {
      cancelled = true;
      for (const capture of captures) {
        window.clearInterval(capture.timer);
        capture.video.pause();
        capture.video.srcObject = null;
      }
    };
  }, [enabled, isOverlayWindow, streamKey]);
}
