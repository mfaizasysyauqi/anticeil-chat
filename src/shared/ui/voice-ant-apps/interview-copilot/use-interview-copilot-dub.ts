import React, { useCallback, useRef } from 'react';
import type { CloudLiveAdapter } from '@/shared/api/voice/speech-adapter-cloud';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter';
import { createDubRoomPublisher, type DubRoomPublisher } from '@/shared/utils/dub-room-publisher';
import { livekitRoomRegistry } from '@/shared/utils/livekit-room-registry';
import type { CopilotDubSubtitleEntry } from '@/shared/ui/copilot-hud/CopilotFloatingHud';

export interface UseInterviewCopilotDubParams {
  adapterRef: React.MutableRefObject<CloudLiveAdapter | null>;
  bypassDubRef: React.MutableRefObject<boolean>;
  injectToVirtualMicRef: React.MutableRefObject<boolean>;
  setLatestSubtitle: (entry: CopilotDubSubtitleEntry) => void;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

let decodeContext: AudioContext | null = null;

function getDecodeContext(): AudioContext {
  if (!decodeContext || decodeContext.state === 'closed') {
    decodeContext = new AudioContext();
  }
  return decodeContext;
}

async function decodeAudio(base64: string): Promise<AudioBuffer | null> {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return await getDecodeContext().decodeAudioData(bytes.buffer);
  } catch {
    return null;
  }
}

function audioBufferToMonoPcm(buffer: AudioBuffer): { pcmBase64: string; sampleRate: number } {
  const mono = new Float32Array(buffer.length);
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      mono[i] += data[i] / buffer.numberOfChannels;
    }
  }
  const pcm = new DataView(new ArrayBuffer(mono.length * 4));
  mono.forEach((sample, index) => pcm.setFloat32(index * 4, sample, true));
  return { pcmBase64: bytesToBase64(new Uint8Array(pcm.buffer)), sampleRate: buffer.sampleRate };
}

export function useInterviewCopilotDub({
  adapterRef,
  bypassDubRef,
  injectToVirtualMicRef,
  setLatestSubtitle,
}: UseInterviewCopilotDubParams) {
  const roomPublisherRef = useRef<DubRoomPublisher | null>(null);

  const beginRoomInjection = useCallback(async (): Promise<boolean> => {
    if (roomPublisherRef.current) return true;
    const room = livekitRoomRegistry.get();
    if (!room) return false;
    roomPublisherRef.current = await createDubRoomPublisher(room);
    return Boolean(roomPublisherRef.current);
  }, []);

  const endRoomInjection = useCallback(async (): Promise<void> => {
    const publisher = roomPublisherRef.current;
    roomPublisherRef.current = null;
    if (publisher) {
      await publisher.stop();
    }
  }, []);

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
      const needsPcm =
        Boolean(roomPublisherRef.current) || (isTauriRuntime() && injectToVirtualMicRef.current);
      const buffer = needsPcm && payload.audioBase64 ? await decodeAudio(payload.audioBase64) : null;

      if (buffer && roomPublisherRef.current) {
        roomPublisherRef.current.schedule(buffer);
        return;
      }

      if (buffer && isTauriRuntime() && injectToVirtualMicRef.current) {
        if (await adapter.routePcmToVirtualMic(audioBufferToMonoPcm(buffer))) {
          return;
        }
      }

      if (payload.audioBase64) {
        await adapter.playAudioBase64(payload.audioBase64, payload.audioMimeType || 'audio/mpeg');
      } else {
        await adapter.speakText(payload.subtitle, 'en-US');
      }
    },
    []
  );

  return { handleDubbedAudioOutput, beginRoomInjection, endRoomInjection };
}
