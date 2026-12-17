import { api, persistAuthToken } from '@/core/network/api';
import QRCode from 'qrcode';
import { familyApiMethods } from '@/shared/api/user-settings/security-family-api';
import type {
  AccountStandingResponse,
  SessionDevice,
  TwoFactorSetupData,
  TwoFactorStatus,
} from '@/shared/api/user-settings/security-api-types';

const SESSIONS_STORAGE_KEY = 'anticeil_user_sessions';
const TWO_FACTOR_STORAGE_KEY = 'anticeil_user_2fa';

let bootstrapTwoFactorStatus: TwoFactorStatus | null = null;

export function applyBootstrapTwoFactorStatus(status: TwoFactorStatus | null): void {
  if (status && typeof status === 'object') bootstrapTwoFactorStatus = status;
}

export function detectCurrentDevice(): Omit<SessionDevice, 'id' | 'createdAt'> {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let os = 'Windows 11';
  let platform: SessionDevice['platform'] = 'windows';
  let deviceType: SessionDevice['deviceType'] = 'desktop';

  if (/Windows/i.test(ua)) {
    os = 'Windows 11';
    platform = 'windows';
    deviceType = 'desktop';
  } else if (/Macintosh|Mac OS/i.test(ua)) {
    os = 'macOS';
    platform = 'macos';
    deviceType = 'desktop';
  } else if (/iPhone|iPad/i.test(ua)) {
    os = 'iOS 17.5';
    platform = 'ios';
    deviceType = 'mobile';
  } else if (/Android/i.test(ua)) {
    os = 'Android 14';
    platform = 'android';
    deviceType = 'mobile';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux x86_64';
    platform = 'linux';
    deviceType = 'desktop';
  }

  let browser = 'Chrome';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';

  const deviceName = `${browser} on ${os}`;

  return {
    deviceName,
    deviceType,
    platform,
    browser,
    os,
    ipAddress: 'Deteksi Jaringan Server',
    location: 'Deteksi Lokasi Server',
    lastActive: 'Aktif sekarang',
    isCurrent: true,
  };
}

export const securityApi = {
  // ── Logged-in Devices & Sessions ──────────────────────────────────────
  getSessions: async (): Promise<SessionDevice[]> => {
    try {
      const remote = await api.request<SessionDevice[]>('GET', '/v1/users/me/sessions');
      if (Array.isArray(remote)) {
        try {
          localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(remote));
        } catch {}
        return remote;
      }
    } catch {}
    return [
      {
        id: 'sess_current',
        ...detectCurrentDevice(),
        createdAt: new Date().toISOString(),
      },
    ];
  },

  revokeSession: async (sessionId: string): Promise<boolean> => {
    await api.request('DELETE', `/v1/users/me/sessions/${encodeURIComponent(sessionId)}`);
    try {
      const stored = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (stored) {
        const list: SessionDevice[] = JSON.parse(stored);
        localStorage.setItem(
          SESSIONS_STORAGE_KEY,
          JSON.stringify(list.filter((s) => s.id !== sessionId)),
        );
      }
    } catch {}
    return true;
  },

  revokeAllOtherSessions: async (): Promise<boolean> => {
    await api.request('POST', '/v1/users/me/sessions/revoke-others', {});
    try {
      const stored = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (stored) {
        const list: SessionDevice[] = JSON.parse(stored);
        localStorage.setItem(
          SESSIONS_STORAGE_KEY,
          JSON.stringify(list.filter((s) => s.isCurrent)),
        );
      }
    } catch {}
    return true;
  },

  // ── 2FA Authenticator (Multi-Factor Authentication) ───────────────────
  getTwoFactorStatus: async (): Promise<TwoFactorStatus> => {
    if (bootstrapTwoFactorStatus) {
      const primed = bootstrapTwoFactorStatus;
      bootstrapTwoFactorStatus = null;
      try {
        localStorage.setItem(TWO_FACTOR_STORAGE_KEY, JSON.stringify(primed));
      } catch {}
      return primed;
    }

    try {
      const remote = await api.request<TwoFactorStatus>('GET', '/v1/users/me/2fa/status');
      if (remote && typeof remote === 'object') {
        try {
          localStorage.setItem(TWO_FACTOR_STORAGE_KEY, JSON.stringify(remote));
        } catch {}
        return remote;
      }
    } catch {}

    return {
      isEnabled: false,
      enabledAt: null,
      hasBackupCodes: false,
      backupCodesRemaining: 0,
    };
  },

  setupTwoFactor: async (userEmail: string = 'user@anticeil.com'): Promise<TwoFactorSetupData> => {
    const cleanEmail = userEmail.trim().replace(/\s+/g, '');
    const res = await api.request<{ secret: string; otpauthUrl: string }>(
      'POST',
      '/v1/users/me/2fa/setup',
      { email: cleanEmail },
    );
    const qrCodeUrl = await QRCode.toDataURL(res.otpauthUrl, {
      width: 200,
      margin: 2,
      errorCorrectionLevel: 'M',
    });

    return {
      secret: res.secret,
      otpauthUrl: res.otpauthUrl,
      qrCodeUrl,
    };
  },

  enableTwoFactor: async (
    secret: string,
    verificationCode: string,
  ): Promise<{ success: boolean; backupCodes: string[] }> => {
    const cleanCode = verificationCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      throw new Error('Kode verifikasi harus berupa 6 digit angka');
    }

    const res = await api.request<{
      success: boolean;
      backupCodes: string[];
      enabledAt?: string;
    }>('POST', '/v1/users/me/2fa/enable', {
      secret,
      code: cleanCode,
    });

    const backupCodes = Array.isArray(res?.backupCodes) ? res.backupCodes : [];
    try {
      localStorage.setItem(
        TWO_FACTOR_STORAGE_KEY,
        JSON.stringify({
          isEnabled: true,
          enabledAt: res?.enabledAt || new Date().toISOString(),
          hasBackupCodes: backupCodes.length > 0,
          backupCodesRemaining: backupCodes.length,
        }),
      );
    } catch {}

    return {
      success: true,
      backupCodes,
    };
  },

  disableTwoFactor: async (codeOrPassword?: string): Promise<boolean> => {
    const credential = codeOrPassword ? { code: codeOrPassword } : {};
    await api.request('POST', '/v1/users/me/2fa/disable', credential);
    try {
      localStorage.removeItem(TWO_FACTOR_STORAGE_KEY);
    } catch {}
    return true;
  },

  getBackupCodes: async (): Promise<string[]> => {
    const res = await api.request<{ backupCodes?: string[] }>('GET', '/v1/users/me/2fa/backup-codes');
    return Array.isArray(res?.backupCodes) ? res.backupCodes : [];
  },

  regenerateBackupCodes: async (code?: string): Promise<string[]> => {
    const res = await api.request<{ success?: boolean; backupCodes?: string[] }>(
      'POST',
      '/v1/users/me/2fa/backup-codes/regenerate',
      code ? { code } : {},
    );
    return Array.isArray(res?.backupCodes) ? res.backupCodes : [];
  },

  // ── Password Management ───────────────────────────────────────────────
  changePassword: async (params: { oldPassword?: string; newPassword: string }): Promise<{ success: boolean }> => {
    if (!params.newPassword || params.newPassword.length < 6) {
      throw new Error('Password baru minimal harus 6 karakter');
    }
    const res = await api.request<{ success: boolean; token?: string }>('POST', '/v1/users/me/password', params);
    if (res?.token) {
      try {
        persistAuthToken(res.token);
      } catch {}
    }
    return { success: Boolean(res?.success) };
  },

  // ── Email Management ──────────────────────────────────────────────────
  updateEmail: async (params: { email: string; password?: string }): Promise<{ email: string; success: boolean }> => {
    const cleaned = (params.email || '').toLowerCase().trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      throw new Error('Format email tidak valid');
    }

    const res = await api.request<{ email: string; token?: string }>('PATCH', '/v1/users/me/email', {
      email: cleaned,
      password: params.password,
    });
    try {
      if (res?.token) {
        persistAuthToken(res.token);
      }
      const stored = localStorage.getItem('anticeil_current_user');
      if (stored) {
        const user = JSON.parse(stored);
        user.email = res?.email || cleaned;
        localStorage.setItem('anticeil_current_user', JSON.stringify(user));
      }
    } catch {}
    return { email: res?.email || cleaned, success: true };
  },

  // ── Account Disable & Permanent Deletion ───────────────────────────────
  disableAccount: async (): Promise<{ success: boolean }> => {
    return api.request<{ success: boolean }>('POST', '/v1/users/me/disable', {});
  },

  deleteAccount: async (password?: string): Promise<{ success: boolean }> => {
    return api.request<{ success: boolean }>(
      'DELETE',
      '/v1/users/me',
      password ? { password } : undefined,
    );
  },

  // ── Account Standing ──────────────────────────────────────────────────
  getStanding: async (): Promise<AccountStandingResponse> => {
    try {
      const res = await api.request<AccountStandingResponse>('GET', '/v1/users/me/standing');
      if (res && res.level) return res;
    } catch {}
    return {
      level: 'all_good',
      accountStatus: 'active',
      twoFactorEnabled: false,
      activeBanCount: 0,
      incidents: [],
      checkedAt: new Date().toISOString(),
    };
  },

  ...familyApiMethods,

  // ── Identity: Instagram-Style 14-Day Username & Display Name Rules ──
  getIdentityStatus: async (): Promise<Record<string, any> | null> => {
    try {
      const res = await api.request<any>('GET', '/v1/users/me');
      return res && typeof res === 'object' ? res : null;
    } catch {
      return null;
    }
  },

  checkUsernameAvailability: async (username: string): Promise<{
    status: 'available' | 'revert_available' | 'current' | 'taken' | 'held' | 'held_locked' | 'invalid';
    username: string;
    heldUntil?: string | null;
    message: string;
  }> => {
    return api.request('GET', '/v1/users/username-availability', undefined, {
      params: { username },
    });
  },

  updateUsername: async (username: string): Promise<any> => {
    const res = await api.request<any>('PATCH', '/v1/users/me/username', { username });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_user_identity_updated', { detail: res }));
    }
    return res;
  },

  updateDisplayName: async (displayName: string): Promise<any> => {
    const res = await api.request<any>('PATCH', '/v1/users/me/display-name', { displayName });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_user_identity_updated', { detail: res }));
    }
    return res;
  },
};

export * from '@/shared/api/user-settings/security-api-types';
