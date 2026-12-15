export const ATLAS_ADDONS_BASE_PATH = '/atlas/addons';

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

const ATLAS_ADDONS_BASE_PATHS = [ATLAS_ADDONS_BASE_PATH, '/ai/addons'] as const;

function isAtlasAddonsSection(value: string): value is AtlasAddonsSection {
  return (ATLAS_ADDONS_SECTIONS as readonly string[]).includes(value);
}

export function parseAtlasAddonsSection(pathname: string): AtlasAddonsSection | null {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '');
  const basePath = ATLAS_ADDONS_BASE_PATHS.find(
    (base) => normalized === base || normalized.startsWith(`${base}/`),
  );
  if (!basePath) return null;
  if (normalized === basePath) return DEFAULT_ATLAS_ADDONS_SECTION;
  const segment = normalized.slice(basePath.length + 1).split('/')[0];
  return isAtlasAddonsSection(segment) ? segment : DEFAULT_ATLAS_ADDONS_SECTION;
}

export function isAtlasAddonsPath(pathname: string): boolean {
  return parseAtlasAddonsSection(pathname) !== null;
}

export function atlasAddonsPath(section: AtlasAddonsSection = DEFAULT_ATLAS_ADDONS_SECTION): string {
  return `${ATLAS_ADDONS_BASE_PATH}/${section}`;
}
