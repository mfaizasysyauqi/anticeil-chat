import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export interface ByokResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
  json: () => Promise<unknown>;
  base64: () => Promise<string | null>;
}

interface TauriByokResponse {
  status: number;
  body: string;
  bodyBase64?: string | null;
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

const DEFAULT_BYOK_FETCH_TIMEOUT_MS = 45_000;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function byokFetch(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal; timeoutMs?: number } = {}
): Promise<ByokResponse> {
  const timeoutMs = init.timeoutMs ?? DEFAULT_BYOK_FETCH_TIMEOUT_MS;
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const res = await Promise.race([
      invoke<TauriByokResponse>('byok_http_request', {
        url,
        method: init.method || 'GET',
        headers: init.headers || {},
        body: init.body ?? null,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Permintaan AI melebihi batas waktu (timeout).')), timeoutMs),
      ),
    ]);
    return {
      ok: res.status >= 200 && res.status < 300,
      status: res.status,
      text: async () => res.body,
      json: async () => JSON.parse(res.body) as unknown,
      base64: async () => res.bodyBase64 ?? null,
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  init.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(url, { credentials: 'include', ...init, signal: controller.signal });
    return {
      ok: res.ok,
      status: res.status,
      text: () => res.text(),
      json: () => res.json() as Promise<unknown>,
      base64: async () => arrayBufferToBase64(await res.arrayBuffer()),
    };
  } catch (err) {
    if (controller.signal.aborted && !init.signal?.aborted) {
      throw new Error('Permintaan AI melebihi batas waktu (timeout).');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    init.signal?.removeEventListener('abort', onExternalAbort);
  }
}
