import type {
  AccountDataExport,
  SettingsDraftSnapshot,
  UserSettings,
  UserSettingsUpdate,
} from '../entities/user-settings';

export interface UserSettingsRepository {
  getCachedSettings: () => UserSettings;
  beginDraftSession: () => void;
  endDraftSession: () => void;
  syncVoiceBaseline: () => void;
  isDraftDirty: () => boolean;
  commitDraftSession: () => Promise<UserSettings>;
  revertDraftSession: () => SettingsDraftSnapshot | null;
  getSettings: () => Promise<UserSettings>;
  updateSettings: (updates: UserSettingsUpdate) => Promise<UserSettings>;
  exportAccountData: () => Promise<AccountDataExport>;
}
