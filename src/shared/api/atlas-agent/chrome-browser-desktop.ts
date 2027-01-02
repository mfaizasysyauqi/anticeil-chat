import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export interface ChromeConnectInfo {
  connected: boolean;
  browserName: string;
  port: number;
  url: string;
  title: string;
}

export interface ChromeActionInput {
  action: 'open_url' | 'navigate' | 'click' | 'type' | 'scroll' | 'read_page' | 'screenshot';
  url?: string;
  selector?: string;
  text?: string;
  x?: number;
  y?: number;
  deltaY?: number;
}

export interface ChromeActionResult {
  success: boolean;
  action: string;
  url: string;
  title: string;
  frameBase64: string;
  cursorX: number;
  cursorY: number;
  viewportWidth: number;
  viewportHeight: number;
  summary: string;
}

export interface ChromeLivePreviewState {
  url: string;
  title: string;
  frameBase64: string;
  cursorX: number;
  cursorY: number;
  viewportWidth: number;
  viewportHeight: number;
  actionLabel: string;
  clicking: boolean;
  paused: boolean;
  steps: string[];
  updatedAt: number;
}

type TauriInvoke = <T = unknown>(command: string, args?: Record<string, unknown>) => Promise<T>;

function getTauriInvoke(): TauriInvoke | null {
  if (typeof window === 'undefined' || !isTauriRuntime()) return null;
  const scope = window as typeof window & {
    __TAURI_INTERNALS__?: { invoke?: TauriInvoke };
    __TAURI__?: { invoke?: TauriInvoke };
  };
  return scope.__TAURI_INTERNALS__?.invoke || scope.__TAURI__?.invoke || null;
}

let livePreviewState: ChromeLivePreviewState | null = null;
const previewListeners = new Set<(state: ChromeLivePreviewState | null) => void>();

export function getChromeLivePreviewState(): ChromeLivePreviewState | null {
  return livePreviewState;
}

export function subscribeChromeLivePreview(
  listener: (state: ChromeLivePreviewState | null) => void,
): () => void {
  previewListeners.add(listener);
  return () => {
    previewListeners.delete(listener);
  };
}

function emitLivePreview(next: ChromeLivePreviewState | null) {
  livePreviewState = next;
  previewListeners.forEach((cb) => cb(next));
}

export async function connectLocalChrome(): Promise<ChromeConnectInfo> {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('Konektor Chrome Browser hanya tersedia di aplikasi Anticeil Desktop.');
  }
  return invoke<ChromeConnectInfo>('chrome_browser_connect');
}

export async function disconnectLocalChrome(): Promise<void> {
  const invoke = getTauriInvoke();
  if (!invoke) return;
  await invoke('chrome_browser_disconnect');
  emitLivePreview(null);
}

export async function setLocalChromePaused(paused: boolean): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return paused;
  const next = await invoke<boolean>('chrome_browser_set_paused', { paused });
  if (livePreviewState) {
    emitLivePreview({
      ...livePreviewState,
      paused: next,
      actionLabel: next ? 'Dijeda oleh pengguna' : 'Dilanjutkan',
    });
  }
  return next;
}

export async function runLocalChromeAction(input: ChromeActionInput): Promise<ChromeActionResult> {
  const invoke = getTauriInvoke();
  if (!invoke) {
    throw new Error('Konektor Chrome Browser hanya tersedia di aplikasi Anticeil Desktop.');
  }
  const res = await invoke<ChromeActionResult>('chrome_browser_action', { input });
  const prevSteps = livePreviewState?.steps || [];
  const nextSteps = res.summary ? [...prevSteps.slice(-7), res.summary] : prevSteps;
  emitLivePreview({
    url: res.url,
    title: res.title,
    frameBase64: res.frameBase64,
    cursorX: res.cursorX,
    cursorY: res.cursorY,
    viewportWidth: res.viewportWidth || 1280,
    viewportHeight: res.viewportHeight || 800,
    actionLabel: res.summary || res.action,
    clicking: input.action === 'click' || input.action === 'type',
    paused: livePreviewState?.paused ?? false,
    steps: nextSteps,
    updatedAt: Date.now(),
  });
  return res;
}
