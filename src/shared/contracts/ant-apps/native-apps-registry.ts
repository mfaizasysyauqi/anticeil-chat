import { ANTICEIL_APPS } from '@/shared/contracts/voice/voice-activities';
import type { NativeAppDescriptor } from '@/shared/contracts/ant-apps/native-app';

/**
 * Satu-satunya sumber daftar aplikasi native Anticeil. Fitur lain mengambil
 * descriptor dari sini, bukan menulis ulang id/nama/ikon.
 */
export const NATIVE_APPS: readonly NativeAppDescriptor[] = ANTICEIL_APPS;

export const NATIVE_APP_IDS: readonly string[] = NATIVE_APPS.map((app) => app.id);

export const DEFAULT_RECENT_APP_IDS: readonly string[] = [
  'atlas-copilot',
  'watch-together',
  'chess',
  'whiteboard',
  'screenshare',
];

export function getNativeApp(id?: string | null): NativeAppDescriptor | undefined {
  if (!id) return undefined;
  return NATIVE_APPS.find((app) => app.id === id);
}

export function isNativeAppId(id?: string | null): boolean {
  return getNativeApp(id) !== undefined;
}
