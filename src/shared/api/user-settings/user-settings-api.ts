import { api, hasSessionHint } from '@/core/network/api';
import { hasDraftChanges } from '@/shared/contracts/user-settings/has-draft-changes';
import { mergePartialSettingsPatch, mergeUserSettings } from '@/shared/api/user-settings/user-settings-merge';
import {
  EXTRA_DRAFT_KEYS,
  SETTINGS_STORAGE_KEY,
  captureDraftSnapshot,
  emitDraftChanged,
  emitUserSettingsUpdated,
  readCachedUserSettings,
  safeGetStorage,
  safeSetOrRemoveStorage,
} from '@/shared/api/user-settings/user-settings-storage';
import type {
  SettingsDraftSnapshot,
  UserSettings,
  VoiceVideoSettings,
} from '@/shared/api/user-settings/user-settings-types';
import type { AppearanceSettings } from '@/shared/contracts/user-settings/user-settings';

let draftSessionActive = false;
let draftUserEdited = false;
let draftBaseline: SettingsDraftSnapshot | null = null;
let pendingDraftUpdates: Partial<UserSettings> = {};
let inFlightSettingsFetch: Promise<UserSettings | null> | null = null;
let bootstrapSettings: UserSettings | null = null;

function fetchRemoteSettingsOnce(): Promise<UserSettings | null> {
  if (!hasSessionHint()) {
    return Promise.resolve(null);
  }
  if (!inFlightSettingsFetch) {
    inFlightSettingsFetch = api
      .get<UserSettings>('/v1/users/me/settings')
      .then((remote) => (remote && typeof remote === 'object' ? remote : null))
      .catch(() => null)
      .finally(() => {
        inFlightSettingsFetch = null;
      });
  }
  return inFlightSettingsFetch;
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
    return hasDraftChanges({ current: captureDraftSnapshot(), baseline: draftBaseline });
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

  applyBootstrap: (settings: UserSettings | null): void => {
    if (settings && typeof settings === 'object') {
      bootstrapSettings = settings;
    }
  },

  getSettings: async (): Promise<UserSettings> => {
    const cached = readCachedUserSettings();

    // While user has unsaved edits in the modal, keep their draft intact
    if (draftSessionActive && draftUserEdited) {
      return cached;
    }

    if (bootstrapSettings) {
      const primed = bootstrapSettings;
      bootstrapSettings = null;
      const merged = mergeUserSettings(cached, primed);
      safeSetOrRemoveStorage(SETTINGS_STORAGE_KEY, JSON.stringify(merged));
      emitUserSettingsUpdated(merged);
      return merged;
    }

    // Fetch fresh from backend (concurrent callers share one request)
    try {
      const remote = await fetchRemoteSettingsOnce();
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
    updates: Omit<Partial<UserSettings>, 'voiceVideo' | 'appearance'> & {
      voiceVideo?: Partial<VoiceVideoSettings>;
      appearance?: Partial<AppearanceSettings>;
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

export * from '@/shared/api/user-settings/user-settings-types';
export * from '@/shared/api/user-settings/user-settings-defaults';
