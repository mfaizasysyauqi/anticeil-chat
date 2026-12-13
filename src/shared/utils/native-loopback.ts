import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export interface LoopbackSegmentPayload {
  audioBase64: string;
  mimeType: string;
  durationMs: number;
}

export type NativeUnlisten = () => void;

async function invokeCommand<T>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<T>(cmd, args);
  } catch {
    return null;
  }
}

async function listenEvent<T>(event: string, handler: (payload: T) => void): Promise<NativeUnlisten> {
  if (!isTauriRuntime()) return () => {};
  try {
    const { listen } = await import('@tauri-apps/api/event');
    return await listen<T>(event, (evt) => handler(evt.payload));
  } catch {
    return () => {};
  }
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export const nativeLoopback = {
  base64ToBlob,

  async start(deviceId?: string): Promise<boolean> {
    const res = await invokeCommand<{ started?: boolean }>('start_system_loopback', {
      deviceId: deviceId ?? null,
    });
    return Boolean(res?.started);
  },

  async stop(): Promise<void> {
    await invokeCommand('stop_system_loopback');
  },

  async onSegment(handler: (payload: LoopbackSegmentPayload) => void): Promise<NativeUnlisten> {
    return listenEvent<LoopbackSegmentPayload>('copilot://loopback-segment', handler);
  },

  async onLevel(handler: (level: number) => void): Promise<NativeUnlisten> {
    return listenEvent<number>('copilot://loopback-level', handler);
  },
};
