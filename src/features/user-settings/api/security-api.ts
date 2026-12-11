import { api } from '@/core/network/api';
import QRCode from 'qrcode';

export interface SessionDevice {
  id: string;
  deviceName: string;
  deviceType: 'desktop' | 'mobile' | 'web';
  platform: 'windows' | 'macos' | 'linux' | 'ios' | 'android' | 'browser';
  browser: string;
  os: string;
  ipAddress: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
  createdAt: string;
}

export interface TwoFactorStatus {
  isEnabled: boolean;
  enabledAt: string | null;
  hasBackupCodes: boolean;
  backupCodesRemaining: number;
}

export interface TwoFactorSetupData {
  secret: string;
  otpauthUrl: string;
  qrCodeUrl: string;
}

export interface AccountStandingIncident {
  id: string;
  colonyId: string;
  colonyName: string;
  reason: string;
  createdAt: string;
}

export interface AccountStandingResponse {
  level: 'all_good' | 'limited' | 'very_limited' | 'at_risk' | 'suspended';
  accountStatus: string;
  twoFactorEnabled: boolean;
  activeBanCount: number;
  incidents: AccountStandingIncident[];
  checkedAt: string;
}

export interface FamilyScreenTimeConfig {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  allowedDays: number[];
  timezone: string;
}

export interface FamilySpendingCapConfig {
  enabled: boolean;
  monthlyCapIdr: number;
  alertGuardianOnPurchase: boolean;
}

export interface FamilySafeguardsConfig {
  lockSensitiveFilters: boolean;
  blockMatureMedia: boolean;
  blockGraphicMedia: boolean;
  restrictDmsToFriendsOnly: boolean;
  restrictFriendRequests: boolean;
  blockAgeRestrictedCommands: boolean;
  blockNsfwColonies: boolean;
}

export interface FamilyConnection {
  id: string;
  targetUserId?: string | null;
  name: string;
  username?: string;
  avatarUrl?: string | null;
  role: 'teen' | 'guardian';
  pairedAt: string;
  pairedAtIso?: string;
  createdAt?: string;
  screenTime?: FamilyScreenTimeConfig;
  spendingCap?: FamilySpendingCapConfig;
  safeguards?: FamilySafeguardsConfig;
  monthlySpentIdr?: number;
  usedMinutesToday?: number;
}

export interface FamilyPendingRequest {
  id: string;
  partnerId: string;
  name: string;
  username?: string;
  avatarUrl?: string | null;
  requestedRole: 'teen' | 'guardian';
  initiatedByMe: boolean;
  createdAt: string;
}

export interface ActiveTeenRestrictions {
  isSupervised: boolean;
  guardianCount: number;
  isScreenTimeBlocked: boolean;
  screenTimeReason: string | null;
  screenTimeUnlockLabel: string | null;
  usedMinutesToday: number;
  dailyLimitMinutes: number | null;
  bedtimeRange: { start: string; end: string } | null;
  blockedByGuardianName: string | null;
  spendingCap: {
    enabled: boolean;
    monthlyCapIdr: number | null;
    monthlySpentIdr: number;
    remainingCapIdr: number | null;
  };
  enforcedSafeguards: FamilySafeguardsConfig;
}

export interface FamilyStateResponse {
  connections: FamilyConnection[];
  teens: FamilyConnection[];
  guardians: FamilyConnection[];
  pendingIncoming: FamilyPendingRequest[];
  pendingOutgoing: FamilyPendingRequest[];
  familyTabEnabled: boolean;
  familyEmailsEnabled: boolean;
  myInviteCode: string;
  lastDigestSentAt?: string | null;
  activeRestrictions?: ActiveTeenRestrictions;
}

export interface FamilyActivitySummary {
  ok: boolean;
  member: {
    id: string;
    name: string;
    username: string;
    avatarUrl?: string | null;
  };
  days: number;
  sinceIso: string;
  isGuardianView: boolean;
  transparentNotice: string;
  controls: {
    linkId: string;
    screenTime: FamilyScreenTimeConfig;
    spendingCap: FamilySpendingCapConfig;
    safeguards: FamilySafeguardsConfig;
  } | null;
  activeRestrictions: ActiveTeenRestrictions;
  totals: {
    newFriendsCount: number;
    activeColoniesCount: number;
    messagedOrCalledCount: number;
    voiceVideoMinutes: number;
    dmVoiceMinutes: number;
    colonyVoiceMinutes: number;
    totalCallsCount: number;
    totalPurchasesCount: number;
    totalSpentIdr: number;
    monthlySpentIdr: number;
    giftsReceivedCount: number;
    sharedReportsCount: number;
  };
  newFriends: Array<{ id: string; name: string; username: string; avatarUrl?: string | null; addedAt: string }>;
  colonies: Array<{
    id: string;
    name: string;
    iconUrl?: string | null;
    color?: string | null;
    initials: string;
    membersCount: number;
    recentMessageCount: number;
    joinedAt?: string | null;
    isRecentJoin?: boolean;
  }>;
  messagedOrCalled: Array<{
    peerId: string;
    name: string;
    username: string;
    avatarUrl?: string | null;
    messageCount: number;
    callCount: number;
    callMinutes: number;
    lastInteractionAt: string;
  }>;
  purchases: Array<{
    id: string;
    title: string;
    planId: string;
    amount: number;
    currency: string;
    isSubscription: boolean;
    purchasedAt: string;
  }>;
  giftsReceived: Array<{
    id: string;
    title: string;
    type: string;
    senderName: string;
    receivedAt: string;
  }>;
  sharedReports: Array<{
    id: string;
    reporterTeenId: string;
    category: string;
    targetSummary: string;
    reason: string;
    shareWithGuardian: boolean;
    status: string;
    createdAt: string;
  }>;
}

export interface FamilyWeeklyDigestResponse {
  success: boolean;
  sentAt: string;
  recipientEmail?: string | null;
  emailDispatched: boolean;
  familyEmailsEnabled: boolean;
  subject: string;
  summaries: Array<{
    teen: { id: string; name: string; username: string; avatarUrl?: string | null };
    totals: FamilyActivitySummary['totals'];
  }>;
}

const SESSIONS_STORAGE_KEY = 'anticeil_user_sessions';
const TWO_FACTOR_STORAGE_KEY = 'anticeil_user_2fa';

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

  disableTwoFactor: async (_codeOrPassword?: string): Promise<boolean> => {
    await api.request('POST', '/v1/users/me/2fa/disable', {});
    try {
      localStorage.removeItem(TWO_FACTOR_STORAGE_KEY);
    } catch {}
    return true;
  },

  getBackupCodes: async (): Promise<string[]> => {
    const res = await api.request<{ backupCodes?: string[] }>('GET', '/v1/users/me/2fa/backup-codes');
    return Array.isArray(res?.backupCodes) ? res.backupCodes : [];
  },

  regenerateBackupCodes: async (): Promise<string[]> => {
    const res = await api.request<{ success?: boolean; backupCodes?: string[] }>(
      'POST',
      '/v1/users/me/2fa/backup-codes/regenerate',
      {},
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
        localStorage.setItem('token', res.token);
        localStorage.setItem('ap_token', res.token);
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
        localStorage.setItem('token', res.token);
        localStorage.setItem('ap_token', res.token);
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

  // ── Family Center CRUD & Safeguards ───────────────────────────────────
  getFamilyState: async (): Promise<FamilyStateResponse> => {
    try {
      const res = await api.request<FamilyStateResponse>('GET', '/v1/users/me/family');
      if (res && Array.isArray(res.connections)) {
        try {
          localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
          localStorage.setItem('anticeil_family_tab_enabled', String(res.familyTabEnabled));
          localStorage.setItem('anticeil_family_emails_enabled', String(res.familyEmailsEnabled));
        } catch {}
        return {
          ...res,
          teens: Array.isArray(res.teens) ? res.teens : res.connections.filter((c) => c.role === 'teen'),
          guardians: Array.isArray(res.guardians) ? res.guardians : res.connections.filter((c) => c.role === 'guardian'),
          pendingIncoming: Array.isArray(res.pendingIncoming) ? res.pendingIncoming : [],
          pendingOutgoing: Array.isArray(res.pendingOutgoing) ? res.pendingOutgoing : [],
        };
      }
    } catch {}
    return {
      connections: [],
      teens: [],
      guardians: [],
      pendingIncoming: [],
      pendingOutgoing: [],
      familyTabEnabled: true,
      familyEmailsEnabled: true,
      myInviteCode: '',
    };
  },

  regenerateFamilyInviteCode: async (): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>('POST', '/v1/users/me/family/invite-code/regenerate', {});
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  connectFamilyMember: async (payload: {
    username?: string;
    inviteCode?: string;
    role?: 'teen' | 'guardian';
  }): Promise<FamilyStateResponse & { autoAccepted?: boolean }> => {
    const res = await api.request<FamilyStateResponse & { autoAccepted?: boolean }>(
      'POST',
      '/v1/users/me/family/connect',
      payload,
    );
    if (res && Array.isArray(res.connections)) {
      try {
        localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  respondFamilyRequest: async (
    linkId: string,
    action: 'accept' | 'decline' | 'cancel',
  ): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>(
      'POST',
      `/v1/users/me/family/requests/${encodeURIComponent(linkId)}/respond`,
      { action },
    );
    if (res && Array.isArray(res.connections)) {
      try {
        localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  updateFamilySettings: async (payload: {
    familyTabEnabled?: boolean;
    familyEmailsEnabled?: boolean;
  }): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>('PUT', '/v1/users/me/family/settings', payload);
    if (res) {
      try {
        localStorage.setItem('anticeil_family_tab_enabled', String(res.familyTabEnabled));
        localStorage.setItem('anticeil_family_emails_enabled', String(res.familyEmailsEnabled));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  disconnectFamilyMember: async (connectionId: string): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>(
      'DELETE',
      `/v1/users/me/family/connections/${encodeURIComponent(connectionId)}`,
    );
    if (res && Array.isArray(res.connections)) {
      try {
        localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  getFamilyMemberActivity: async (memberId: string = 'me', days: number = 7): Promise<FamilyActivitySummary> => {
    return api.request<FamilyActivitySummary>(
      'GET',
      `/v1/users/me/family/activity/${encodeURIComponent(memberId)}?days=${days}`,
    );
  },

  updateTeenControls: async (
    teenId: string,
    payload: {
      screenTime?: Partial<FamilyScreenTimeConfig>;
      spendingCap?: Partial<FamilySpendingCapConfig>;
      safeguards?: Partial<FamilySafeguardsConfig>;
    },
  ): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>(
      'PUT',
      `/v1/users/me/family/controls/${encodeURIComponent(teenId)}`,
      payload,
    );
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  pingScreenTime: async (minutes: number = 1): Promise<{ success: boolean; activeRestrictions: ActiveTeenRestrictions }> => {
    return api.request<{ success: boolean; activeRestrictions: ActiveTeenRestrictions }>(
      'POST',
      '/v1/users/me/family/screen-time/ping',
      { minutes },
    );
  },

  createSharedSafetyReport: async (payload: {
    category: string;
    targetSummary: string;
    reason: string;
    shareWithGuardian: boolean;
  }) => {
    const res = await api.request<{ success: boolean; report: any }>(
      'POST',
      '/v1/users/me/family/reports',
      payload,
    );
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  sendWeeklyFamilyDigest: async (): Promise<FamilyWeeklyDigestResponse> => {
    return api.request<FamilyWeeklyDigestResponse>('POST', '/v1/users/me/family/digest/send', {});
  },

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
