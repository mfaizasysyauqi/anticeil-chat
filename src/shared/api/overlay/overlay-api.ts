import {
  emitTo as emitTauriEventTo,
} from '@tauri-apps/api/event';
import { api } from '@/core/network/api';
import { OVERLAY_WINDOW_QUERY_KEY } from '@/shared/utils/overlay-window';
import type {
  OverlayActionPayload,
  OverlayCommandDetail,
  OverlayContextPayload,
  OverlayGameCaptureFrame,
  OverlayMediaFrame,
  OverlayMonitorInfo,
  OverlayNotificationPayload,
  OverlayReportItem,
} from '@/shared/contracts/overlay/overlay';
import {
  emitTauri,
  getTauriInvoke,
  invokeDesktop,
  isOverlayMonitorInfo,
  readGameCaptureFrame,
  readOverlayAction,
  readOverlayCommand,
  readOverlayContext,
  readOverlayFrame,
  readOverlayNotification,
  subscribeTauriEvent,
} from '@/shared/api/overlay/overlay-ipc';

export type {
  OverlayActionPayload,
  OverlayCallParticipant,
  OverlayChatMessage,
  OverlayCommandDetail,
  OverlayContextPayload,
  OverlayGameCaptureFrame,
  OverlayMediaFrame,
  OverlayMonitorInfo,
  OverlayNotificationCategory,
  OverlayNotificationPayload,
  OverlayReportItem,
} from '@/shared/contracts/overlay/overlay';
export { OVERLAY_WINDOW_QUERY_KEY, isOverlayWindowMode } from '@/shared/utils/overlay-window';

export const OVERLAY_COMMAND_EVENT = 'anticeil_overlay_command';
export const OVERLAY_HOTKEY_EVENT = 'overlay:hotkey';
export const OVERLAY_CONTEXT_EVENT = 'overlay:context';
export const OVERLAY_ACTION_EVENT = 'overlay:action';
export const OVERLAY_COMMAND_IPC_EVENT = 'overlay:command';
export const OVERLAY_NOTIFICATION_EVENT = 'overlay:notification';
export const OVERLAY_FRAME_EVENT = 'overlay:frame';

export function dispatchOverlayCommand(detail: OverlayCommandDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OVERLAY_COMMAND_EVENT, { detail }));
}

export function buildOverlayWindowUrl(): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  if (!url.pathname || url.pathname === '/') {
    url.pathname = '/applications';
  }
  url.searchParams.set(OVERLAY_WINDOW_QUERY_KEY, '1');
  return url.toString();
}

export const overlayApi = {
  async getReports(): Promise<OverlayReportItem[]> {
    try {
      const res = await api.get<{ reports?: OverlayReportItem[] }>(
        '/v1/users/me/overlay/reports',
      );
      return Array.isArray(res?.reports) ? res.reports : [];
    } catch {
      return [];
    }
  },

  async submitReport(payload: {
    category: string;
    title: string;
    description: string;
    diagnostics?: Record<string, unknown>;
  }): Promise<{ success: boolean; report?: OverlayReportItem }> {
    return api.request<{ success: boolean; report?: OverlayReportItem }>(
      'POST',
      '/v1/users/me/overlay/reports',
      payload,
    );
  },
};

export const desktopOverlayBridge = {
  isDesktopRuntime(): boolean {
    return Boolean(getTauriInvoke());
  },

  async setAlwaysOnTop(alwaysOnTop: boolean): Promise<boolean> {
    return invokeDesktop('set_always_on_top', { alwaysOnTop });
  },

  async sendNativeNotification(title: string, body: string): Promise<boolean> {
    return invokeDesktop('show_native_notification', { title, body });
  },

  async showOverlayWindow(url: string): Promise<boolean> {
    return invokeDesktop('show_overlay_window', { url });
  },

  async setOverlayWindowVisible(visible: boolean): Promise<boolean> {
    return invokeDesktop('set_overlay_window_visible', { visible });
  },

  async setClickThrough(clickThrough: boolean): Promise<boolean> {
    return invokeDesktop('set_overlay_click_through', { clickThrough });
  },

  async setOverlayAlwaysOnTop(alwaysOnTop: boolean): Promise<boolean> {
    return invokeDesktop('set_overlay_always_on_top', { alwaysOnTop });
  },

  async setOverlayRegions(regions: number[][], active: boolean): Promise<boolean> {
    return invokeDesktop('set_overlay_regions', { regions, active });
  },

  async registerOverlayShortcut(accelerator: string): Promise<boolean> {
    return invokeDesktop('set_overlay_shortcut', { accelerator });
  },

  async listRunningProcesses(): Promise<string[]> {
    const invoke = getTauriInvoke();
    if (!invoke) return [];
    try {
      const result = await invoke('list_running_processes');
      return Array.isArray(result)
        ? result.filter((name): name is string => typeof name === 'string')
        : [];
    } catch {
      return [];
    }
  },

  async listOverlayMonitors(): Promise<OverlayMonitorInfo[]> {
    const invoke = getTauriInvoke();
    if (!invoke) return [];
    try {
      const result = await invoke('list_overlay_monitors');
      return Array.isArray(result) ? result.filter(isOverlayMonitorInfo) : [];
    } catch {
      return [];
    }
  },

  async setOverlayMonitor(index: number): Promise<boolean> {
    return invokeDesktop('set_overlay_monitor', { index });
  },

  async startGameRecording(processName: string): Promise<string | null> {
    const invoke = getTauriInvoke();
    if (!invoke) return null;
    try {
      const result = await invoke('start_game_recording', { processName });
      return typeof result === 'string' ? result : null;
    } catch {
      return null;
    }
  },

  async stopGameRecording(): Promise<string | null> {
    const invoke = getTauriInvoke();
    if (!invoke) return null;
    try {
      const result = await invoke('stop_game_recording');
      return typeof result === 'string' ? result : null;
    } catch {
      return null;
    }
  },

  async captureGameWindowFrame(
    processName: string,
  ): Promise<OverlayGameCaptureFrame | null> {
    const invoke = getTauriInvoke();
    if (!invoke) return null;
    try {
      const result = await invoke('capture_game_window_frame', { processName });
      return readGameCaptureFrame(result);
    } catch {
      return null;
    }
  },

  async appendRecordingChunk(
    fileName: string,
    base64Chunk: string,
  ): Promise<string | null> {
    const invoke = getTauriInvoke();
    if (!invoke) return null;
    try {
      const result = await invoke('append_overlay_recording_chunk', {
        fileName,
        base64Chunk,
      });
      return typeof result === 'string' ? result : null;
    } catch {
      return null;
    }
  },

  onOverlayHotkey(handler: () => void): () => void {
    return subscribeTauriEvent(OVERLAY_HOTKEY_EVENT, () => handler());
  },

  emitOverlayContext(context: OverlayContextPayload): void {
    emitTauri(OVERLAY_CONTEXT_EVENT, context);
  },

  onOverlayContext(handler: (context: OverlayContextPayload) => void): () => void {
    return subscribeTauriEvent(OVERLAY_CONTEXT_EVENT, (payload) =>
      handler(readOverlayContext(payload)),
    );
  },

  emitOverlayAction(action: OverlayActionPayload): void {
    emitTauri(OVERLAY_ACTION_EVENT, action);
  },

  onOverlayAction(handler: (action: OverlayActionPayload) => void): () => void {
    return subscribeTauriEvent(OVERLAY_ACTION_EVENT, (payload) => {
      const action = readOverlayAction(payload);
      if (action) handler(action);
    });
  },

  emitOverlayCommand(command: OverlayCommandDetail): void {
    emitTauri(OVERLAY_COMMAND_IPC_EVENT, command);
  },

  onOverlayCommand(handler: (command: OverlayCommandDetail) => void): () => void {
    return subscribeTauriEvent(OVERLAY_COMMAND_IPC_EVENT, (payload) => {
      const command = readOverlayCommand(payload);
      if (command) handler(command);
    });
  },

  emitOverlayNotification(notification: OverlayNotificationPayload): void {
    emitTauri(OVERLAY_NOTIFICATION_EVENT, notification);
  },

  onOverlayNotification(
    handler: (notification: OverlayNotificationPayload) => void,
  ): () => void {
    return subscribeTauriEvent(OVERLAY_NOTIFICATION_EVENT, (payload) => {
      const notification = readOverlayNotification(payload);
      if (notification) handler(notification);
    });
  },

  emitOverlayFrame(frame: OverlayMediaFrame): void {
    if (!getTauriInvoke()) return;
    emitTauriEventTo('overlay', OVERLAY_FRAME_EVENT, frame).catch(() => {});
  },

  onOverlayFrame(handler: (frame: OverlayMediaFrame) => void): () => void {
    return subscribeTauriEvent(OVERLAY_FRAME_EVENT, (payload) => {
      const frame = readOverlayFrame(payload);
      if (frame) handler(frame);
    });
  },
};
