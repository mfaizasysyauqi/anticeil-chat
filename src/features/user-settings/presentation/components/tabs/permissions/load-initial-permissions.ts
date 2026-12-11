import { PermissionsSettings, DEFAULT_PERMISSIONS_SETTINGS } from '@/features/user-settings/data/datasources/user-settings-api';

export function loadInitialPermissions(): PermissionsSettings {
  try {
    const raw = localStorage.getItem('anticeil_user_settings');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.permissions) {
        return {
          ...DEFAULT_PERMISSIONS_SETTINGS,
          ...parsed.permissions,
          contentFilterSettings: {
            ...DEFAULT_PERMISSIONS_SETTINGS.contentFilterSettings,
            ...(parsed.permissions.contentFilterSettings || {}),
          },
          allowFriendRequestsFrom: {
            ...DEFAULT_PERMISSIONS_SETTINGS.allowFriendRequestsFrom,
            ...(parsed.permissions.allowFriendRequestsFrom || {}),
          },
        };
      }
    }
  } catch {}
  return DEFAULT_PERMISSIONS_SETTINGS;
}
