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
      ? localStorage.getItem('token') || localStorage.getItem('ap_token') || ''
      : '';
  const hasBody = init.body !== undefined;
  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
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

export function extractInviteCode(raw?: string | null): string | null {
  const input = String(raw || '').trim();
  if (!input) return null;
  if (/^https?:\/\//i.test(input) || input.startsWith('/')) {
    try {
      const parsed = new URL(input, 'https://anticeil.com');
      const queryInvite = parsed.searchParams.get('invite');
      if (queryInvite) return queryInvite.trim() || null;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const invIdx = parts.findIndex((p) => p.toLowerCase() === 'invite');
      if (invIdx >= 0 && parts[invIdx + 1]) {
        return decodeURIComponent(parts[invIdx + 1]).trim() || null;
      }
      return null;
    } catch {
      return null;
    }
  }
  if (input.includes('invite=')) {
    return input.split('invite=')[1].split('&')[0].trim() || null;
  }
  if (input.includes('/')) {
    return input.split('/').filter(Boolean).pop()?.trim() || null;
  }
  return input;
}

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
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.anticeil.com';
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
