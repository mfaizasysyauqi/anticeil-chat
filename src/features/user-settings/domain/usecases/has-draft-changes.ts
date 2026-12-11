import type { SettingsDraftSnapshot } from '../entities/user-settings';

interface HasDraftChangesParams {
  current: SettingsDraftSnapshot;
  baseline: SettingsDraftSnapshot;
}

function hasDraftChanges({ current, baseline }: HasDraftChangesParams): boolean {
  return (
    current.settingsJson !== baseline.settingsJson ||
    current.colorTheme !== baseline.colorTheme ||
    current.customThemeConfig !== baseline.customThemeConfig ||
    current.appIcon !== baseline.appIcon ||
    current.themeMode !== baseline.themeMode ||
    current.locale !== baseline.locale ||
    current.timeFormat !== baseline.timeFormat ||
    current.voiceSettings !== baseline.voiceSettings ||
    current.voiceE2ee !== baseline.voiceE2ee
  );
}

export { hasDraftChanges };
export type { HasDraftChangesParams };
