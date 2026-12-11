import { api } from '@/core/network/api';
import {
  DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  DEFAULT_MORE_SOUNDS_STATE,
  DEFAULT_USER_SETTINGS,
} from './user-settings-defaults';
import type {
  SettingsDraftSnapshot,
  UserSettings,
  VoiceVideoSettings,
} from './user-settings-types';

const SETTINGS_STORAGE_KEY = 'anticeil_user_settings';

const NESTED_SETTING_SECTIONS = [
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

const EXTRA_DRAFT_KEYS = {
  colorTheme: 'anticeil_color_theme',
  customThemeConfig: 'anticeil_custom_theme_config',
  appIcon: 'anticeil_app_icon',
  themeMode: 'anticeil_theme',
  locale: 'anticeil_locale',
  timeFormat: 'anticeil_time_format',
  voiceSettings: 'anticeil_voice_settings_v1',
  voiceE2ee: 'anticeil_voice_e2ee_enabled',
} as const;

function mergeUserSettings(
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

function mergePartialSettingsPatch(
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

function readCachedUserSettings(): UserSettings {
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (stored) {
      return mergeUserSettings(JSON.parse(stored), {});
    }
  } catch {}
  return mergeUserSettings({}, {});
}

function safeGetStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetOrRemoveStorage(key: string, value: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {}
}

let draftSessionActive = false;
let draftUserEdited = false;
let draftBaseline: SettingsDraftSnapshot | null = null;
let pendingDraftUpdates: Partial<UserSettings> = {};

function captureDraftSnapshot(): SettingsDraftSnapshot {
  return {
    settingsJson: JSON.stringify(readCachedUserSettings()),
    colorTheme: safeGetStorage(EXTRA_DRAFT_KEYS.colorTheme) || 'default_dark',
    customThemeConfig: safeGetStorage(EXTRA_DRAFT_KEYS.customThemeConfig),
    appIcon: safeGetStorage(EXTRA_DRAFT_KEYS.appIcon) || 'default',
    themeMode: safeGetStorage(EXTRA_DRAFT_KEYS.themeMode) || 'dark',
    locale: safeGetStorage(EXTRA_DRAFT_KEYS.locale) || 'id',
    timeFormat: safeGetStorage(EXTRA_DRAFT_KEYS.timeFormat) || 'auto',
    voiceSettings: safeGetStorage(EXTRA_DRAFT_KEYS.voiceSettings),
    voiceE2ee: safeGetStorage(EXTRA_DRAFT_KEYS.voiceE2ee),
  };
}

function emitUserSettingsUpdated(settings?: UserSettings): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('anticeil_user_settings_updated', {
        detail: settings || readCachedUserSettings(),
      }),
    );
  }
}

function emitDraftChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('anticeil_settings_draft_changed'));
  }
}

export const userSettingsApi = {
  getCachedSettings: readCachedUserSettings,

  beginDraftSession: () => {
    draftSessionActive = true;
    draftUserEdited = false;
    pendingDraftUpdates = {};
    draftBaseline = captureDraftSnapshot();
    emitDraftChanged();
  },

  endDraftSession: () => {
    draftSessionActive = false;
    draftUserEdited = false;
    pendingDraftUpdates = {};
    draftBaseline = null;
  },

  syncVoiceBaseline: () => {
    if (draftSessionActive && !draftUserEdited && draftBaseline) {
      draftBaseline = {
        ...draftBaseline,
        voiceSettings: safeGetStorage(EXTRA_DRAFT_KEYS.voiceSettings),
      };
    }
  },

  isDraftDirty: (): boolean => {
    if (!draftSessionActive || !draftBaseline) return false;
    const current = captureDraftSnapshot();
    return (
      current.settingsJson !== draftBaseline.settingsJson ||
      current.colorTheme !== draftBaseline.colorTheme ||
      current.customThemeConfig !== draftBaseline.customThemeConfig ||
      current.appIcon !== draftBaseline.appIcon ||
      current.themeMode !== draftBaseline.themeMode ||
      current.locale !== draftBaseline.locale ||
      current.timeFormat !== draftBaseline.timeFormat ||
      current.voiceSettings !== draftBaseline.voiceSettings ||
      current.voiceE2ee !== draftBaseline.voiceE2ee
    );
  },

  commitDraftSession: async (): Promise<UserSettings> => {
    const patch = pendingDraftUpdates;
    const current = readCachedUserSettings();
    let finalSettings = current;

    if (Object.keys(patch).length > 0) {
      try {
        const res = await api.put<UserSettings>('/v1/users/me/settings', patch);
        if (res && typeof res === 'object') {
          finalSettings = mergeUserSettings(current, res);
          safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(finalSettings));
        }
      } catch {}
    }

    pendingDraftUpdates = {};
    draftUserEdited = false;
    draftBaseline = captureDraftSnapshot();
    emitDraftChanged();
    emitUserSettingsUpdated(finalSettings);
    return finalSettings;
  },

  revertDraftSession: (): SettingsDraftSnapshot | null => {
    if (!draftBaseline) return null;
    const snap = draftBaseline;
    safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, snap.settingsJson);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.colorTheme, snap.colorTheme);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.customThemeConfig, snap.customThemeConfig);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.appIcon, snap.appIcon);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.themeMode, snap.themeMode);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.locale, snap.locale);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.timeFormat, snap.timeFormat);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.voiceSettings, snap.voiceSettings);
    safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.voiceE2ee, snap.voiceE2ee);

    pendingDraftUpdates = {};
    draftUserEdited = false;
    emitDraftChanged();
    emitUserSettingsUpdated();
    return snap;
  },

  getSettings: async (): Promise<UserSettings> => {
    const cached = readCachedUserSettings();

    // While user has unsaved edits in the modal, keep their draft intact
    if (draftSessionActive && draftUserEdited) {
      return cached;
    }

    // Fetch fresh from backend
    try {
      const remote = await api.get<UserSettings>('/v1/users/me/settings');
      if (remote && typeof remote === 'object' && !(draftSessionActive && draftUserEdited)) {
        const merged = mergeUserSettings(cached, remote);
        safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
        if (merged.timeFormat) {
          safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.timeFormat, merged.timeFormat);
        }
        if (typeof merged.privacy?.voiceE2eeEnabled === 'boolean') {
          safeSetOrRemoveStorage(
            EXTRA_DRAFT_KEYS.voiceE2ee,
            merged.privacy.voiceE2eeEnabled ? 'true' : 'false',
          );
        }
        if (merged.appearance?.selectedAppIcon) {
          safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.appIcon, merged.appearance.selectedAppIcon);
        }
        if (merged.appearance?.selectedColorTheme) {
          safeSetOrRemoveStorage(EXTRA_DRAFT_KEYS.colorTheme, merged.appearance.selectedColorTheme);
        }
        if (merged.appearance?.customTheme) {
          safeSetOrRemoveStorage(
            EXTRA_DRAFT_KEYS.customThemeConfig,
            JSON.stringify(merged.appearance.customTheme),
          );
        }
        if (draftSessionActive && !draftUserEdited && draftBaseline) {
          draftBaseline = {
            ...draftBaseline,
            settingsJson: JSON.stringify(merged),
            voiceE2ee: safeGetStorage(EXTRA_DRAFT_KEYS.voiceE2ee),
          };
        }
        emitUserSettingsUpdated(merged);
        return merged;
      }
    } catch {}

    return cached;
  },

  updateSettings: async (
    updates: Omit<Partial<UserSettings>, 'voiceVideo'> & {
      voiceVideo?: Partial<VoiceVideoSettings>;
    },
  ): Promise<UserSettings> => {
    const current = readCachedUserSettings();
    const updated = mergeUserSettings(current, updates as Partial<UserSettings>);
    safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(updated));
    if (typeof updates.privacy?.voiceE2eeEnabled === 'boolean') {
      safeSetOrRemoveStorage(
        EXTRA_DRAFT_KEYS.voiceE2ee,
        updates.privacy.voiceE2eeEnabled ? 'true' : 'false',
      );
    }
    emitUserSettingsUpdated(updated);

    if (draftSessionActive) {
      pendingDraftUpdates = mergePartialSettingsPatch(
        pendingDraftUpdates,
        updates as Partial<UserSettings>,
      );
      draftUserEdited = true;
      emitDraftChanged();
      return updated;
    }

    // Persist to backend immediately when outside User Settings draft session
    try {
      const res = await api.put<UserSettings>('/v1/users/me/settings', updates);
      if (res && typeof res === 'object') {
        const finalMerged = mergeUserSettings(updated, res);
        safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(finalMerged));
        emitUserSettingsUpdated(finalMerged);
        return finalMerged;
      }
    } catch {}

    return updated;
  },

  exportAccountData: async (): Promise<{ blob: Blob; filename: string; data: any }> => {
    const remote = await api.get<any>('/v1/users/me/data-export');
    const json = JSON.stringify(remote, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const dateTag = new Date().toISOString().slice(0, 10);
    return {
      blob,
      filename: `anticeil-data-package-${dateTag}.json`,
      data: remote,
    };
  },
};

export * from './user-settings-types';
export * from './user-settings-defaults';
