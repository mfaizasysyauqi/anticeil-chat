import React, { useCallback } from 'react';
import type { CloudLiveAdapter } from '@/features/voice/data/datasources/speech-adapter-cloud';
import { isTauriRuntime } from '@/features/voice/data/datasources/speech-adapter';
import type { CopilotDubSubtitleEntry } from '@/features/copilot/presentation/components/CopilotFloatingHud';

export interface UseAtlasCopilotDubParams {
  adapterRef: React.MutableRefObject<CloudLiveAdapter | null>;
  bypassDubRef: React.MutableRefObject<boolean>;
  setLatestSubtitle: (entry: CopilotDubSubtitleEntry) => void;
}

export function useAtlasCopilotDub({
  adapterRef,
  bypassDubRef,
  setLatestSubtitle,
}: UseAtlasCopilotDubParams) {
  const handleDubbedAudioOutput = useCallback(
    async (payload: {
      subtitle: string;
      audioBase64: string | null;
      audioMimeType: string | null;
      ttsProvider: string;
      fallbackToBrowser: boolean;
    }) => {
      setLatestSubtitle({
        id: `sub_${Date.now()}`,
        sourceText: '',
        translatedText: payload.subtitle,
        ttsProvider: payload.ttsProvider,
        createdAt: new Date().toISOString(),
      });

      if (bypassDubRef.current || !payload.subtitle) return;
      const adapter = adapterRef.current!;
      if (isTauriRuntime() && payload.audioBase64) {
        const routed = await adapter.routeTtsToVirtualMic({
          audioBase64: payload.audioBase64,
          text: payload.subtitle,
        });
        if (routed) return;
      }
      if (payload.audioBase64) {
        await adapter.playAudioBase64(payload.audioBase64, payload.audioMimeType || 'audio/mpeg');
      } else {
        await adapter.speakText(payload.subtitle, 'en-US');
      }
    },
    []
  );

  return { handleDubbedAudioOutput };
}
