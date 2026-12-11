import {
  DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  DEFAULT_MORE_SOUNDS_STATE,
  DEFAULT_USER_SETTINGS,
} from '@/features/user-settings/data/datasources/user-settings-defaults';
import type { UserSettings } from '@/features/user-settings/data/datasources/user-settings-types';

export const NESTED_SETTING_SECTIONS = [
  'privacy',
  'permissions',
  'accessibility',
  'system',
  'notifications',
  'appearance',
  'voiceVideo',
  'overlay',
  'activityPrivacy',
  'developer',
] as const;

export function mergeUserSettings(
  base: Partial<UserSettings>,
  patch: Partial<UserSettings>,
): UserSettings {
  const merged: any = {
    ...DEFAULT_USER_SETTINGS,
    ...base,
    ...patch,
  };
  for (const section of NESTED_SETTING_SECTIONS) {
    merged[section] = {
      ...(DEFAULT_USER_SETTINGS as any)[section],
      ...((base as any)[section] || {}),
      ...((patch as any)[section] || {}),
    };
  }
  if (merged.privacy) {
    merged.privacy.allowFriendRequestsFrom = {
      ...DEFAULT_USER_SETTINGS.privacy.allowFriendRequestsFrom,
      ...(base.privacy?.allowFriendRequestsFrom || {}),
      ...(patch.privacy?.allowFriendRequestsFrom || {}),
    };
  }
  if (merged.activityPrivacy) {
    merged.activityPrivacy.colonyPrivacyMap = {
      ...(DEFAULT_ACTIVITY_PRIVACY_SETTINGS.colonyPrivacyMap || {}),
      ...(base.activityPrivacy?.colonyPrivacyMap || {}),
      ...(patch.activityPrivacy?.colonyPrivacyMap || {}),
    };
    merged.activityPrivacy.activityJoinOverrides = {
      ...(DEFAULT_ACTIVITY_PRIVACY_SETTINGS.activityJoinOverrides || {}),
      ...(base.activityPrivacy?.activityJoinOverrides || {}),
      ...(patch.activityPrivacy?.activityJoinOverrides || {}),
    };
  }
  if (merged.voiceVideo) {
    const vv = merged.voiceVideo;
    if (typeof vv.noiseSuppression === 'boolean') {
      vv.noiseSuppression = vv.noiseSuppression ? 'standard' : 'none';
    }
    vv.moreSoundsState = {
      ...DEFAULT_MORE_SOUNDS_STATE,
      ...(base.voiceVideo?.moreSoundsState || {}),
      ...(patch.voiceVideo?.moreSoundsState || {}),
    };
    vv.entranceSoundsByColony = {
      ...(base.voiceVideo?.entranceSoundsByColony || {}),
      ...(patch.voiceVideo?.entranceSoundsByColony || {}),
    };
  }
  return merged as UserSettings;
}

export function mergePartialSettingsPatch(
  acc: Partial<UserSettings>,
  updates: Partial<UserSettings>,
): Partial<UserSettings> {
  const next: any = { ...acc, ...updates };
  for (const section of NESTED_SETTING_SECTIONS) {
    if ((acc as any)[section] || (updates as any)[section]) {
      next[section] = {
        ...((acc as any)[section] || {}),
        ...((updates as any)[section] || {}),
      };
    }
  }
  if (next.privacy && (acc.privacy?.allowFriendRequestsFrom || updates.privacy?.allowFriendRequestsFrom)) {
    next.privacy.allowFriendRequestsFrom = {
      ...(acc.privacy?.allowFriendRequestsFrom || {}),
      ...(updates.privacy?.allowFriendRequestsFrom || {}),
    };
  }
  if (next.activityPrivacy) {
    if (acc.activityPrivacy?.colonyPrivacyMap || updates.activityPrivacy?.colonyPrivacyMap) {
      next.activityPrivacy.colonyPrivacyMap = {
        ...(acc.activityPrivacy?.colonyPrivacyMap || {}),
        ...(updates.activityPrivacy?.colonyPrivacyMap || {}),
      };
    }
    if (acc.activityPrivacy?.activityJoinOverrides || updates.activityPrivacy?.activityJoinOverrides) {
      next.activityPrivacy.activityJoinOverrides = {
        ...(acc.activityPrivacy?.activityJoinOverrides || {}),
        ...(updates.activityPrivacy?.activityJoinOverrides || {}),
      };
    }
  }
  if (next.voiceVideo && (acc.voiceVideo?.moreSoundsState || updates.voiceVideo?.moreSoundsState)) {
    next.voiceVideo.moreSoundsState = {
      ...(acc.voiceVideo?.moreSoundsState || {}),
      ...(updates.voiceVideo?.moreSoundsState || {}),
    };
  }
  if (next.voiceVideo && (acc.voiceVideo?.entranceSoundsByColony || updates.voiceVideo?.entranceSoundsByColony)) {
    next.voiceVideo.entranceSoundsByColony = {
      ...(acc.voiceVideo?.entranceSoundsByColony || {}),
      ...(updates.voiceVideo?.entranceSoundsByColony || {}),
    };
  }
  return next;
}
