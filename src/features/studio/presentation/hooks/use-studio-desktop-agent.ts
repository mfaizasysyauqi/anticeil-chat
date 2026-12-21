import { useEffect } from 'react';
import { api } from '@/core/network/api';
import { useSocket } from '@/core/providers/socket-provider';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export interface StudioStepEvent {
  runId: string;
  stepId: string;
  stepRunId: string;
  command?: string;
  params?: Record<string, unknown>;
}

type TauriInvoke = (command: string, args?: Record<string, unknown>) => Promise<unknown>;

function getInvoke(): TauriInvoke | null {
  const scope = window as typeof window & {
    __TAURI_INTERNALS__?: { invoke?: TauriInvoke };
    __TAURI__?: { invoke?: TauriInvoke };
  };

  return scope.__TAURI_INTERNALS__?.invoke || scope.__TAURI__?.invoke || null;
}

async function reportResult(event: StudioStepEvent, output: Record<string, unknown>) {
  await api.request(
    'POST',
    `/v1/studio/runs/${event.runId}/steps/${event.stepId}/result`,
    { output }
  );
}

export function useStudioDesktopAgent(): void {
  const socket = useSocket();

  useEffect(() => {
    if (!isTauriRuntime()) return;

    const invoke = getInvoke();
    if (!invoke) return;

    const handler = async (event: StudioStepEvent) => {
      if (!event?.runId || !event?.stepId) return;

      try {
        const result = await invoke('run_studio_step', {
          command: event.command || '',
          params: event.params || {},
        });
        await reportResult(event, { desktopResult: result });
      } catch (error: any) {
        await reportResult(event, {
          desktopError: String(error?.message || error),
        }).catch(() => undefined);
      }
    };

    socket.on('studio_step', handler);

    return () => {
      socket.off('studio_step', handler);
    };
  }, [socket]);
}

export function StudioDesktopAgent() {
  useStudioDesktopAgent();
  return null;
}
