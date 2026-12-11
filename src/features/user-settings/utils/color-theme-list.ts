import type { ColorThemeDefinition } from './color-theme-types';
import { NECTAR_TIER_THEMES } from './color-theme-list-nectar';
import { POLLEN_TIER_THEMES } from './color-theme-list-pollen';
import { ROYAL_TIER_THEMES } from './color-theme-list-royal';

export const COLOR_THEME_LIST: ColorThemeDefinition[] = [
  ...POLLEN_TIER_THEMES,
  ...NECTAR_TIER_THEMES,
  ...ROYAL_TIER_THEMES,
];
