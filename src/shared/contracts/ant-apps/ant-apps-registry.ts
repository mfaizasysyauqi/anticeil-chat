import { ANT_APPS } from '@/shared/contracts/voice/voice-ant-apps';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';

export { ANT_APPS };

export const ANT_APP_IDS: readonly string[] = ANT_APPS.map((app) => app.id);

export const DEFAULT_RECENT_ANT_APP_IDS: readonly string[] = [
  'interview-copilot',
  'watch-together',
  'chess',
  'whiteboard',
  'screenshare',
];

export const ANT_APP_ALIASES: Readonly<Record<string, string>> = {
  'atlas-interview': 'interview-copilot',
  'atlas-live-dub': 'interview-copilot',
};

export function normalizeAntAppId(id?: string | null): string | undefined {
  if (!id) return undefined;
  const clean = id.trim();
  return ANT_APP_ALIASES[clean] ?? clean;
}

export function getAntApp(id?: string | null): AntAppDefinition | undefined {
  const normalized = normalizeAntAppId(id);
  if (!normalized) return undefined;
  return ANT_APPS.find((app) => app.id === normalized);
}

export function isAntAppId(id?: string | null): boolean {
  return getAntApp(id) !== undefined;
}
