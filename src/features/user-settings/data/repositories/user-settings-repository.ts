import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import type { UserSettingsRepository } from '@/shared/contracts/user-settings/user-settings-repository';

export const userSettingsRepository: UserSettingsRepository = {
  getCachedSettings: () => userSettingsApi.getCachedSettings(),
  beginDraftSession: () => userSettingsApi.beginDraftSession(),
  endDraftSession: () => userSettingsApi.endDraftSession(),
  syncVoiceBaseline: () => userSettingsApi.syncVoiceBaseline(),
  isDraftDirty: () => userSettingsApi.isDraftDirty(),
  commitDraftSession: () => userSettingsApi.commitDraftSession(),
  revertDraftSession: () => userSettingsApi.revertDraftSession(),
  getSettings: () => userSettingsApi.getSettings(),
  updateSettings: (updates) => userSettingsApi.updateSettings(updates),
  exportAccountData: () => userSettingsApi.exportAccountData(),
};
