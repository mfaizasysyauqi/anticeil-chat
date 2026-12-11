import { api } from '@/core/network/api';

export interface OverlayReportItem {
  id: string;
  userId: string;
  category: string;
  title: string;
  description: string;
  diagnostics: Record<string, unknown>;
  status: string;
  createdAt: string;
}

export const OVERLAY_COMMAND_EVENT = 'anticeil_overlay_command';

export type OverlayCommandDetail =
  | { type: 'toggle-lock' }
  | { type: 'open-unlocked' }
  | { type: 'lock-hud' }
  | { type: 'close-hud' }
  | { type: 'focus-chat' }
  | {
      type: 'test-notification';
      category?: 'messages' | 'welcome' | 'go-live' | 'game-activity' | 'now-playing';
      title?: string;
      body?: string;
    };

export function dispatchOverlayCommand(detail: OverlayCommandDetail): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OVERLAY_COMMAND_EVENT, { detail }));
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

function getTauriInvoke(): ((cmd: string, args?: Record<string, unknown>) => Promise<any>) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return (
    w?.__TAURI__?.core?.invoke ||
    w?.__TAURI_INTERNALS__?.invoke ||
    null
  );
}

export const desktopOverlayBridge = {
  isDesktopRuntime(): boolean {
    return Boolean(getTauriInvoke());
  },

  async setAlwaysOnTop(alwaysOnTop: boolean): Promise<boolean> {
    const invoke = getTauriInvoke();
    if (!invoke) return false;
    try {
      await invoke('set_always_on_top', { alwaysOnTop });
      return true;
    } catch {
      return false;
    }
  },

  async sendNativeNotification(title: string, body: string): Promise<boolean> {
    const invoke = getTauriInvoke();
    if (!invoke) return false;
    try {
      await invoke('show_native_notification', { title, body });
      return true;
    } catch {
      return false;
    }
  },
};
