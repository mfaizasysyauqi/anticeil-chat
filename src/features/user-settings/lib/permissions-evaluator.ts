import { useEffect, useState } from 'react';
import {
  DEFAULT_PERMISSIONS_SETTINGS,
  DEFAULT_USER_SETTINGS,
  type PermissionsSettings,
  type PrivacySettings,
  userSettingsApi,
} from '@/features/user-settings/data/datasources/user-settings-api';

export type SensitiveLevel = 'mature' | 'graphic';
export type SensitiveAction = 'show' | 'blur' | 'block';

export function getPrivacyFromSettings(): PrivacySettings {
  const cached = userSettingsApi.getCachedSettings();
  return {
    ...DEFAULT_USER_SETTINGS.privacy,
    ...(cached?.privacy || {}),
  };
}

export function usePrivacySettings(): PrivacySettings {
  const [privacy, setPrivacy] = useState<PrivacySettings>(getPrivacyFromSettings);

  useEffect(() => {
    let mounted = true;
    userSettingsApi
      .getSettings()
      .then((s) => {
        if (mounted && s?.privacy) {
          setPrivacy(getPrivacyFromSettings());
        }
      })
      .catch(() => {});

    const onUpdated = () => setPrivacy(getPrivacyFromSettings());
    window.addEventListener('anticeil_user_settings_updated', onUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_user_settings_updated', onUpdated);
    };
  }, []);

  return privacy;
}

export function getPermissionsFromSettings(): PermissionsSettings {
  const cached = userSettingsApi.getCachedSettings();
  return {
    ...DEFAULT_PERMISSIONS_SETTINGS,
    ...(cached?.permissions || {}),
    contentFilterSettings: {
      mature: {
        ...DEFAULT_PERMISSIONS_SETTINGS.contentFilterSettings.mature,
        ...(cached?.permissions?.contentFilterSettings?.mature || {}),
      },
      graphic: {
        ...DEFAULT_PERMISSIONS_SETTINGS.contentFilterSettings.graphic,
        ...(cached?.permissions?.contentFilterSettings?.graphic || {}),
      },
    },
    allowFriendRequestsFrom: {
      ...DEFAULT_PERMISSIONS_SETTINGS.allowFriendRequestsFrom,
      ...(cached?.permissions?.allowFriendRequestsFrom || {}),
    },
    colonyDmOverrides: {
      ...(cached?.permissions?.colonyDmOverrides || {}),
    },
  };
}

export function usePermissionsSettings(): PermissionsSettings {
  const [perms, setPerms] = useState<PermissionsSettings>(getPermissionsFromSettings);

  useEffect(() => {
    let mounted = true;
    userSettingsApi
      .getSettings()
      .then((s) => {
        if (mounted && s?.permissions) {
          setPerms(getPermissionsFromSettings());
        }
      })
      .catch(() => {});

    const onUpdated = () => {
      setPerms(getPermissionsFromSettings());
    };
    window.addEventListener('anticeil_user_settings_updated', onUpdated);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_user_settings_updated', onUpdated);
    };
  }, []);

  return perms;
}

export function detectAttachmentSensitivity(
  att: any,
  message?: any,
  isColonyAgeRestricted?: boolean,
): SensitiveLevel | null {
  const raw = att?.sensitivity || message?.sensitivity;
  if (raw === 'graphic' || raw === 'mature') return raw;

  const label = `${att?.name || ''} ${att?.url || ''}`.toLowerCase();
  if (att?.isGraphic || /\b(gore|graphic|violence)_|_(gore|graphic)\b/i.test(label)) {
    return 'graphic';
  }
  if (
    att?.isMature ||
    att?.isNsfw ||
    att?.isSensitive ||
    /\b(nsfw|mature|explicit|18\+)_|_(nsfw|mature|explicit)\b/i.test(label)
  ) {
    return 'mature';
  }

  if (typeof message?.content === 'string') {
    if (/\[(graphic|gore)\]/i.test(message.content)) return 'graphic';
    if (/\[(nsfw|mature|18\+)\]/i.test(message.content)) return 'mature';
  }

  if (isColonyAgeRestricted && (att?.type === 'image' || att?.type === 'video')) {
    return 'mature';
  }

  return null;
}

export function resolveMediaFilterDecision(params: {
  attachment: any;
  message?: any;
  isDm: boolean;
  isFriendSender: boolean;
  isColonyAgeRestricted?: boolean;
  perms: PermissionsSettings;
  safeDirectMessaging?: 'safe' | 'friends' | 'none';
}): { sensitivity: SensitiveLevel | null; action: SensitiveAction } {
  const sensitivity = detectAttachmentSensitivity(
    params.attachment,
    params.message,
    params.isColonyAgeRestricted,
  );
  const safeDmMode = params.safeDirectMessaging || getPrivacyFromSettings().safeDirectMessaging || 'safe';
  const safeDmApplies =
    params.isDm &&
    (safeDmMode === 'safe' || (safeDmMode === 'friends' && !params.isFriendSender));

  if (!sensitivity) {
    return { sensitivity: null, action: 'show' };
  }

  const scope = params.isFriendSender ? 'friends' : params.isDm ? 'others' : 'server';
  const configured = params.perms.contentFilterSettings?.[sensitivity]?.[scope];
  let action: SensitiveAction =
    configured === 'show' || configured === 'blur' || configured === 'block'
      ? configured
      : 'block';

  if (safeDmApplies && action === 'show') {
    action = 'blur';
  }

  return { sensitivity, action };
}

const DM_SAFE_SUSPICIOUS_RE =
  /(bit\.ly\/|tinyurl\.com\/|grabify|nitro[-_]?free|free[-_]?nectar|steam[-_]?gift|airdrop[-_]?claim|verify[-_]?wallet|discord\.gift)/i;
const DM_SAFE_EXPLICIT_RE = /\b(nsfw|porn|xxx|hentai|nude|onlyfans\.com|18\+)\b/i;

export function resolveSafeDmTextWarning(params: {
  message?: any;
  isDm: boolean;
  isFriendSender: boolean;
  isOwnMessage?: boolean;
  safeDirectMessaging?: 'safe' | 'friends' | 'none';
}): 'explicit' | 'suspicious' | null {
  if (!params.isDm || params.isOwnMessage) return null;
  const mode = params.safeDirectMessaging || getPrivacyFromSettings().safeDirectMessaging || 'safe';
  if (mode === 'none') return null;
  if (mode === 'friends' && params.isFriendSender) return null;

  const flagged = params.message?.dmSafetyFlag;
  if (flagged === 'suspicious' || flagged === 'explicit') return flagged;

  const content = String(params.message?.content || '');
  if (!content) return null;
  if (DM_SAFE_SUSPICIOUS_RE.test(content)) return 'suspicious';
  if (
    params.message?.sensitivity === 'mature' ||
    params.message?.sensitivity === 'graphic' ||
    DM_SAFE_EXPLICIT_RE.test(content) ||
    /\[(nsfw|mature|18\+|graphic|gore)\]/i.test(content)
  ) {
    return 'explicit';
  }
  return null;
}

export function isAgeRestrictedAppOrCommand(item: {
  command?: string;
  description?: string;
  botId?: string;
  ageRestricted?: boolean;
}): boolean {
  if (item.ageRestricted) return true;
  const text = `${item.command || ''} ${item.description || ''} ${item.botId || ''}`.toLowerCase();
  return /\b(nsfw|18\+|age[-_\s]?restricted|mature)\b/.test(text);
}

export function isIosPlatformClient(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS reports MacIntel with touch points
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}
