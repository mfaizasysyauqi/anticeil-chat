import { getAuthToken } from '@/core/network/auth-token';
import { csrfHeaders } from '@/core/network/api';
import { extractInviteCode } from '@/shared/contracts/colonies/extract-invite-code';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  data?: any;
  constructor(message: string, status: number, code?: string, data?: any) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export async function inviteRequest<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? getAuthToken() || ''
      : '';
  const hasBody = init.body !== undefined;
  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    cache: 'no-store',
    credentials: 'include',
    ...init,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...csrfHeaders(),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.message || data?.error || res.statusText || 'Permintaan gagal';
    throw new ApiRequestError(msg, res.status, data?.code || data?.errorCode || data?.error, data);
  }
  return data as T;
}

const RESERVED_ROUTE_INVITE_SLUGS = new Set([
  'ai',
  'ai-center',
  'command-center',
  'antapps',
  'applications',
  'applications&activities',
  'apps',
  'app-directory',
  'shop',
  'store',
  'quests',
  'quest',
  'friends',
  'message-requests',
  'notifications',
  'calendar',
  'assignments',
  'calls',
  'colonies',
  'messages',
  'channels',
  'invite',
]);

export { extractInviteCode };

export function getSafeStoredPendingInvite(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem('anticeil_pending_invite');
    if (!raw) return null;
    const code = raw.trim();
    if (
      !code ||
      RESERVED_ROUTE_INVITE_SLUGS.has(code.toLowerCase()) ||
      code.includes('.') ||
      code.includes('/')
    ) {
      sessionStorage.removeItem('anticeil_pending_invite');
      sessionStorage.removeItem('anticeil_auto_join_invite');
      return null;
    }
    return code;
  } catch {
    return null;
  }
}

export function buildInviteUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com/chat';
  return `${origin}/invite/${encodeURIComponent(code)}`;
}

export function getCurrentAuthUser() {
  try {
    const raw =
      typeof window !== 'undefined'
        ? localStorage.getItem('anticeil_current_user') ||
          localStorage.getItem('user') ||
          localStorage.getItem('currentUser')
        : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
