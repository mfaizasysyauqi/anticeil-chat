import type { CustomThemePreference } from '@/features/user-settings/data/datasources/user-settings-api';

export interface ColorThemeDefinition {
  id: string;
  name: string;
  tier: 'free' | 'pollen' | 'nectar' | 'royal';
  gradient: string;
  badge?: string;
  isLimitedTime?: boolean;
  isLight?: boolean;
  cssVars: Record<string, string>;
}

export const CUSTOM_THEME_ID = 'custom';
export const MAX_CUSTOM_THEME_COLORS = 5;

export const DEFAULT_CUSTOM_THEME_CONFIG: CustomThemePreference = {
  appearance: 'dark',
  colors: ['#026fe4'],
  intensity: 74,
};
