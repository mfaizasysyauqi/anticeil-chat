import { Capacitor } from '@capacitor/core';
import { api } from '@/core/network/api';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter';

export type AppUpdatePlatform = 'mobile' | 'desktop';

export interface AppUpdateInfo {
  platform: AppUpdatePlatform;
  version: string;
  url: string;
  notes?: string;
}

interface AppVersionEntry {
  version?: string;
  url?: string;
  notes?: string;
}

interface NativeAppBridge {
  getVersion?: () => string;
  getVersionCode?: () => number;
}

const DISMISSED_KEY = 'anticeil_dismissed_app_update';

function currentPlatform(): AppUpdatePlatform | null {
  if (Capacitor.isNativePlatform()) return 'mobile';
  if (isTauriRuntime()) return 'desktop';
  return null;
}

export async function getShellVersion(): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const bridge = (window as unknown as { AnticeilNativeApp?: NativeAppBridge })
      .AnticeilNativeApp;
    const raw = bridge?.getVersion ? String(bridge.getVersion()) : '';
    return raw.trim() || null;
  }

  if (isTauriRuntime()) {
    try {
      const { getVersion } = await import('@tauri-apps/api/app');
      return (await getVersion()) || null;
    } catch {
      return null;
    }
  }

  return null;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  const parse = (value: string) =>
    value.split('.').map((part) => {
      const number = parseInt(part, 10);
      return Number.isFinite(number) ? number : 0;
    });

  const next = parse(candidate);
  const now = parse(current);
  const length = Math.max(next.length, now.length);

  for (let index = 0; index < length; index += 1) {
    const a = next[index] ?? 0;
    const b = now[index] ?? 0;
    if (a > b) return true;
    if (a < b) return false;
  }

  return false;
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  const platform = currentPlatform();
  if (!platform) return null;

  const current = await getShellVersion();
  if (!current) return null;

  let versions: Record<string, AppVersionEntry> | null = null;
  try {
    versions = await api.get<Record<string, AppVersionEntry>>('/v1/app/versions');
  } catch {
    return null;
  }

  const entry = versions?.[platform];
  if (!entry?.version || !entry.url) return null;
  if (!isNewerVersion(entry.version, current)) return null;

  try {
    if (localStorage.getItem(DISMISSED_KEY) === entry.version) return null;
  } catch {
    return null;
  }

  return { platform, version: entry.version, url: entry.url, notes: entry.notes };
}

export function dismissAppUpdate(version: string): void {
  try {
    localStorage.setItem(DISMISSED_KEY, version);
  } catch {}
}
