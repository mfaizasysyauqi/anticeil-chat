import { emit as emitTauriEvent, listen as listenTauriEvent } from '@tauri-apps/api/event';
import type {
  OverlayActionPayload,
  OverlayCallParticipant,
  OverlayChatMessage,
  OverlayCommandDetail,
  OverlayContextPayload,
  OverlayGameCaptureFrame,
  OverlayMediaFrame,
  OverlayMonitorInfo,
  OverlayNotificationPayload,
} from '@/shared/contracts/overlay/overlay';

export type TauriInvoke = (command: string, args?: Record<string, unknown>) => Promise<unknown>;

export interface TauriWindowApi {
  invoke?: TauriInvoke;
}

export function getTauriWindowApi(): TauriWindowApi | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as {
    __TAURI__?: TauriWindowApi;
    __TAURI_INTERNALS__?: TauriWindowApi;
  };
  const invoke = scope.__TAURI__?.invoke || scope.__TAURI_INTERNALS__?.invoke;
  return invoke ? { invoke } : null;
}

export function getTauriInvoke(): TauriInvoke | null {
  return getTauriWindowApi()?.invoke || null;
}

export function emitTauri(eventName: string, payload?: unknown): void {
  if (!getTauriInvoke()) return;
  emitTauriEvent(eventName, payload).catch(() => {});
}

export async function invokeDesktop(
  command: string,
  args?: Record<string, unknown>,
): Promise<boolean> {
  const invoke = getTauriInvoke();
  if (!invoke) return false;
  try {
    await invoke(command, args);
    return true;
  } catch {
    return false;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function readId(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function readBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

export function readNotificationCategory(
  value: unknown,
): OverlayNotificationPayload['category'] | undefined {
  if (
    value === 'messages' ||
    value === 'welcome' ||
    value === 'go-live' ||
    value === 'game-activity' ||
    value === 'now-playing'
  ) {
    return value;
  }
  return undefined;
}

export function readParticipant(value: unknown): OverlayCallParticipant | null {
  if (!isRecord(value)) return null;
  return {
    socketId: readId(value.socketId) ?? undefined,
    userId: readId(value.userId) ?? undefined,
    userName: readId(value.userName) ?? undefined,
    userAvatar: readId(value.userAvatar),
    hasVideo: readBoolean(value.hasVideo),
    hasAudio: readBoolean(value.hasAudio),
    isScreenSharing: readBoolean(value.isScreenSharing),
    isSpeaking: readBoolean(value.isSpeaking),
  };
}

export function readParticipants(value: unknown): OverlayCallParticipant[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map(readParticipant)
    .filter((participant): participant is OverlayCallParticipant => participant !== null);
}

export function readChatMessage(value: unknown): OverlayChatMessage | null {
  if (!isRecord(value)) return null;
  const id = readId(value.id);
  if (!id) return null;
  return {
    id,
    senderId: readId(value.senderId) ?? undefined,
    senderName: readId(value.senderName) ?? undefined,
    content: readId(value.content) ?? '',
  };
}

export function readChatMessages(value: unknown): OverlayChatMessage[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .map(readChatMessage)
    .filter((message): message is OverlayChatMessage => message !== null);
}

export function readOverlayContext(value: unknown): OverlayContextPayload {
  if (!isRecord(value)) return {};
  return {
    colonyId: readId(value.colonyId),
    channelId: readId(value.channelId),
    callChannelId: readId(value.callChannelId),
    isMuted: readBoolean(value.isMuted),
    isDeafened: readBoolean(value.isDeafened),
    participants: readParticipants(value.participants),
    recentMessages: readChatMessages(value.recentMessages),
  };
}

export function readOverlayNotification(value: unknown): OverlayNotificationPayload | null {
  if (!isRecord(value)) return null;
  const category = readNotificationCategory(value.category);
  const title = readId(value.title);
  const body = readId(value.body);
  if (!category || title === null || body === null) return null;
  return {
    category,
    title,
    body,
    channelId: readId(value.channelId) ?? undefined,
  };
}

export function readOverlayFrame(value: unknown): OverlayMediaFrame | null {
  if (!isRecord(value)) return null;
  const id = readId(value.id);
  const dataUrl = readId(value.dataUrl);
  const kind = value.kind === 'camera' || value.kind === 'screen' ? value.kind : null;
  if (!id || !dataUrl || !kind) return null;
  return {
    id,
    kind,
    userName: readId(value.userName) ?? undefined,
    dataUrl,
    width: typeof value.width === 'number' ? value.width : 0,
    height: typeof value.height === 'number' ? value.height : 0,
  };
}

export function isOverlayMonitorInfo(value: unknown): value is OverlayMonitorInfo {
  return (
    isRecord(value) &&
    typeof value.index === 'number' &&
    typeof value.name === 'string' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number'
  );
}

export function readGameCaptureFrame(value: unknown): OverlayGameCaptureFrame | null {
  if (!isRecord(value)) return null;
  const jpegBase64 = readId(value.jpegBase64);
  const processName = readId(value.processName);
  const windowTitle = readId(value.windowTitle);
  if (!jpegBase64 || processName === null || windowTitle === null) return null;
  return {
    width: typeof value.width === 'number' ? value.width : 0,
    height: typeof value.height === 'number' ? value.height : 0,
    jpegBase64,
    windowTitle,
    processName,
    source: value.source === 'wgc' || value.source === 'bitblt' ? value.source : undefined,
  };
}

export function readOverlayCommand(value: unknown): OverlayCommandDetail | null {
  if (!isRecord(value)) return null;
  const type = readId(value.type);
  if (
    type === 'toggle-lock' ||
    type === 'open-unlocked' ||
    type === 'lock-hud' ||
    type === 'close-hud' ||
    type === 'focus-chat'
  ) {
    return { type };
  }
  if (type === 'test-notification') {
    return {
      type,
      category: readNotificationCategory(value.category),
      title: readId(value.title) ?? undefined,
      body: readId(value.body) ?? undefined,
    };
  }
  return null;
}

export function readOverlayAction(value: unknown): OverlayActionPayload | null {
  if (!isRecord(value)) return null;
  const type = readId(value.type);
  if (
    type === 'toggle-mute' ||
    type === 'toggle-deafen' ||
    type === 'end-call' ||
    type === 'return-to-call' ||
    type === 'open-registered-games' ||
    type === 'open-overlay-settings' ||
    type === 'overlay-ready'
  ) {
    return { type };
  }
  if (type === 'select-channel') {
    const channelId = readId(value.channelId);
    if (channelId) return { type, channelId };
  }
  if (type === 'send-chat') {
    const content = readId(value.content);
    if (content) return { type, content };
  }
  return null;
}

export function subscribeTauriEvent<T>(
  eventName: string,
  handler: (payload: T) => void,
): () => void {
  if (!getTauriInvoke()) return () => {};
  let disposed = false;
  let unlisten: (() => void) | null = null;
  listenTauriEvent<T>(eventName, (event) => handler(event.payload))
    .then((stop) => {
      if (disposed) {
        stop();
      } else {
        unlisten = stop;
      }
    })
    .catch(() => {});
  return () => {
    disposed = true;
    unlisten?.();
  };
}

