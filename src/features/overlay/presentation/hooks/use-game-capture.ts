import { useEffect, useRef, useState } from 'react';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';
import type { OverlayGameCaptureFrame } from '@/shared/contracts/overlay/overlay';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';
import { matchRegisteredGame } from '@/features/overlay/domain/usecases/match-registered-game';

const CAPTURE_INTERVAL_MS = 200;
const GAME_MATCH_INTERVAL_MS = 15_000;
const CAPTURE_STREAM_FPS = 5;
const CAPTURE_CANVAS_WIDTH = 480;
const CAPTURE_CANVAS_HEIGHT = 270;

interface UseGameCaptureParams {
  enabled: boolean;
}

export function useGameCapture({ enabled }: UseGameCaptureParams) {
  const [frame, setFrame] = useState<OverlayGameCaptureFrame | null>(null);
  const [processName, setProcessName] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    if (!overlayRepository.isDesktopRuntime()) return;
    let active = true;

    const canvas = document.createElement('canvas');
    canvas.width = CAPTURE_CANVAS_WIDTH;
    canvas.height = CAPTURE_CANVAS_HEIGHT;
    const context = canvas.getContext('2d');
    streamRef.current = context ? canvas.captureStream(CAPTURE_STREAM_FPS) : null;

    let matchedProcess: string | null = null;
    let lastMatchAt = 0;

    const poll = async () => {
      const now = Date.now();
      if (now - lastMatchAt > GAME_MATCH_INTERVAL_MS) {
        const [games, processes] = await Promise.all([
          gamesAppsApi.getRegisteredGames(),
          overlayRepository.listRunningProcesses(),
        ]);
        if (!active) return;
        const match = matchRegisteredGame({ games, processes });
        matchedProcess = match?.processName || null;
        setProcessName(matchedProcess);
        lastMatchAt = now;
      }
      if (!matchedProcess) return;

      const captured = await overlayRepository.captureGameWindowFrame(matchedProcess);
      if (!active || !captured || !context) return;
      setFrame(captured);

      const image = new Image();
      image.onload = () => {
        if (!active) return;
        context.fillStyle = '#000000';
        context.fillRect(0, 0, CAPTURE_CANVAS_WIDTH, CAPTURE_CANVAS_HEIGHT);
        const scale = Math.min(
          CAPTURE_CANVAS_WIDTH / captured.width,
          CAPTURE_CANVAS_HEIGHT / captured.height,
        );
        const drawWidth = captured.width * scale;
        const drawHeight = captured.height * scale;
        context.drawImage(
          image,
          (CAPTURE_CANVAS_WIDTH - drawWidth) / 2,
          (CAPTURE_CANVAS_HEIGHT - drawHeight) / 2,
          drawWidth,
          drawHeight,
        );
      };
      image.src = `data:image/jpeg;base64,${captured.jpegBase64}`;
    };

    poll().catch(() => {});
    const interval = window.setInterval(() => {
      poll().catch(() => {});
    }, CAPTURE_INTERVAL_MS);

    return () => {
      active = false;
      window.clearInterval(interval);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [enabled]);

  return { frame, processName, getStream: () => streamRef.current };
}
