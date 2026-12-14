export const ATLAS_ADDONS_BASE_PATH = '/ai/addons';

export const ATLAS_ADDONS_SECTIONS = [
  'skills',
  'connectors',
  'notetaker',
  'voice',
  'byok',
  'ai-credits',
  'memory',
  'schedule',
] as const;

export type AtlasAddonsSection = (typeof ATLAS_ADDONS_SECTIONS)[number];

export const DEFAULT_ATLAS_ADDONS_SECTION: AtlasAddonsSection = 'connectors';

function isAtlasAddonsSection(value: string): value is AtlasAddonsSection {
  return (ATLAS_ADDONS_SECTIONS as readonly string[]).includes(value);
}

export function parseAtlasAddonsSection(pathname: string): AtlasAddonsSection | null {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '');
  if (normalized === ATLAS_ADDONS_BASE_PATH) return DEFAULT_ATLAS_ADDONS_SECTION;
  if (!normalized.startsWith(`${ATLAS_ADDONS_BASE_PATH}/`)) return null;
  const segment = normalized.slice(ATLAS_ADDONS_BASE_PATH.length + 1).split('/')[0];
  return isAtlasAddonsSection(segment) ? segment : DEFAULT_ATLAS_ADDONS_SECTION;
}

export function isAtlasAddonsPath(pathname: string): boolean {
  return parseAtlasAddonsSection(pathname) !== null;
}

export function atlasAddonsPath(section: AtlasAddonsSection = DEFAULT_ATLAS_ADDONS_SECTION): string {
  return `${ATLAS_ADDONS_BASE_PATH}/${section}`;
}
