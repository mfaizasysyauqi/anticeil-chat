import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export interface ByokResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
  json: () => Promise<unknown>;
}

interface TauriByokResponse {
  status: number;
  body: string;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readJsonError(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  const error = payload.error;
  if (typeof error === 'string') return error;
  if (isRecord(error) && typeof error.message === 'string') return error.message;
  return undefined;
}

export async function byokFetch(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {}
): Promise<ByokResponse> {
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const res = await invoke<TauriByokResponse>('byok_http_request', {
      url,
      method: init.method || 'GET',
      headers: init.headers || {},
      body: init.body ?? null,
    });
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      text: async () => res.body,
      json: async () => JSON.parse(res.body) as unknown,
    };
  }

  const res = await fetch(url, init);
  return {
    ok: res.ok,
    status: res.status,
    text: () => res.text(),
    json: () => res.json() as Promise<unknown>,
  };
}
