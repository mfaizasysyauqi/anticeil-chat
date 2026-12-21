import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import { ANT_APPS } from '@/shared/contracts/voice/voice-ant-apps';
import { ANTAPP_SOURCE_SIZES } from '@/shared/contracts/voice/antapp-source-sizes';

const NATIVE_TIER = 0;
const VERIFIED_TIER = 1;
const PROMOTED_TIER = 2;
const OFFICIAL_TIER = 3;
const COMMUNITY_TIER = 4;

const BADGE_WEIGHT = 10;
const BRANDING_WEIGHT = 8;
const SCREENSHOT_WEIGHT = 4;
const MAX_SCREENSHOT_SCORE = 3;
const OVERVIEW_WEIGHT = 4;
const HOW_TO_WEIGHT = 4;
const MAX_LANGUAGE_SCORE = 3;
const STANDALONE_WEIGHT = 2;

function nativeIndex(app: AntAppDefinition): number {
  const index = ANT_APPS.findIndex((nativeApp) => nativeApp.id === app.id);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function isOfficialDeveloper(developer: string | undefined): boolean {
  return (developer || '').toLowerCase().includes('anticeil');
}

function tierOf(app: AntAppDefinition): number {
  if (nativeIndex(app) !== Number.MAX_SAFE_INTEGER) return NATIVE_TIER;
  if (app.isVerified) return VERIFIED_TIER;
  if (app.isPromoted) return PROMOTED_TIER;
  if (isOfficialDeveloper(app.developer)) return OFFICIAL_TIER;
  return COMMUNITY_TIER;
}

function completenessScore(app: AntAppDefinition): number {
  let score = 0;

  if (app.badge) score += BADGE_WEIGHT;
  if (app.bannerImage || app.logoUrl) score += BRANDING_WEIGHT;
  score += Math.min(app.screenshots?.length ?? 0, MAX_SCREENSHOT_SCORE) * SCREENSHOT_WEIGHT;
  if (app.overviewLong) score += OVERVIEW_WEIGHT;
  if (app.howToPlay) score += HOW_TO_WEIGHT;
  score += Math.min(app.supportedLanguages?.length ?? 0, MAX_LANGUAGE_SCORE);
  if (app.supportsStandalone) score += STANDALONE_WEIGHT;

  return score;
}

function sourceSize(app: AntAppDefinition): number {
  return ANTAPP_SOURCE_SIZES[app.id] ?? 0;
}

function compareApps(a: AntAppDefinition, b: AntAppDefinition): number {
  const tierDelta = tierOf(a) - tierOf(b);
  if (tierDelta !== 0) return tierDelta;

  const sizeDelta = sourceSize(b) - sourceSize(a);
  if (sizeDelta !== 0) return sizeDelta;

  if (tierOf(a) === NATIVE_TIER) return nativeIndex(a) - nativeIndex(b);

  const popularityDelta = (Number(b.colonyCount) || 0) - (Number(a.colonyCount) || 0);
  if (popularityDelta !== 0) return popularityDelta;

  const completenessDelta = completenessScore(b) - completenessScore(a);
  if (completenessDelta !== 0) return completenessDelta;

  return a.title.localeCompare(b.title);
}

export function rankAntApps(apps: AntAppDefinition[]): AntAppDefinition[] {
  return [...apps].sort(compareApps);
}
