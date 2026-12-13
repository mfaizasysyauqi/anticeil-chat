import type { ElementType } from 'react';
import { Gamepad2, Sparkles, Tv } from 'lucide-react';

export interface ActivitySectionConfig {
  id: 'productivity' | 'game' | 'entertainment';
  title: string;
  description: string;
  icon: ElementType;
}

export const ACTIVITY_SECTIONS: ActivitySectionConfig[] = [
  {
    id: 'productivity',
    title: 'Utilitas & Produktivitas',
    description: 'Papan tulis kolaboratif, berbagi layar, dan alat pendukung kerja tim.',
    icon: Sparkles,
  },
  {
    id: 'game',
    title: 'Game & Rekreasi',
    description: 'Mainkan berbagai mini-game multiplayer interaktif bersama di channel suara.',
    icon: Gamepad2,
  },
  {
    id: 'entertainment',
    title: 'Hiburan & Co-Watch',
    description: 'Nonton bareng video streaming dan nikmati konten hiburan secara sinkron.',
    icon: Tv,
  },
];

export const CATEGORY_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'productivity', label: 'Utilitas' },
  { id: 'game', label: 'Game' },
  { id: 'entertainment', label: 'Hiburan' },
  { id: 'my-apps', label: 'AntApps Saya' },
] as const;

export const MY_APPS_STORAGE_KEY = 'anticeil_my_ant_apps';

export const RECENT_APPS_STORAGE_KEY = 'anticeil_recent_ant_apps';
export const MAX_RECENT_APPS = 10;
export const DEFAULT_RECENT_IDS = ['atlas-copilot', 'watch-together', 'chess', 'whiteboard', 'screenshare'];

const LEGACY_STORAGE_KEYS: readonly [string, string][] = [
  ['anticeil_my_custom_apps', MY_APPS_STORAGE_KEY],
  ['anticeil_recent_apps', RECENT_APPS_STORAGE_KEY],
];

export function migrateLegacyStorageKeys(): void {
  if (typeof window === 'undefined') return;

  for (const [legacy, current] of LEGACY_STORAGE_KEYS) {
    try {
      const value = window.localStorage.getItem(legacy);
      if (value !== null && window.localStorage.getItem(current) === null) {
        window.localStorage.setItem(current, value);
      }
    } catch {
      return;
    }
  }
}

migrateLegacyStorageKeys();
