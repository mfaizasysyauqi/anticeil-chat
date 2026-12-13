import { useState } from 'react';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';

export function useGameRecorder(processName: string | null) {
  const [isRecording, setIsRecording] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);

  const start = async () => {
    if (!processName || isRecording) return;
    const path = await overlayRepository.startGameRecording(processName);
    if (path) {
      setSavedPath(path);
      setIsRecording(true);
    }
  };

  const stop = async () => {
    if (!isRecording) return;
    const path = await overlayRepository.stopGameRecording();
    setIsRecording(false);
    if (path) setSavedPath(path);
  };

  return { isRecording, savedPath, start, stop };
}
