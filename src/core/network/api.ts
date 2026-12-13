import { ApiError } from '@/core/errors';
import { eventBus } from '@/core/events/eventBus';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

const LOCAL_ONLY_TOKEN_PREFIXES = ['dev_jwt_', 'guest_jwt_', 'mock_jwt_', 'sso_jwt_'];

export function isLocalOnlySessionToken(token: string | null | undefined): boolean {
  if (!token) return false;
  return LOCAL_ONLY_TOKEN_PREFIXES.some((prefix) => token.startsWith(prefix));
}

let unauthorizedNotifiedForToken: string | null = null;

function notifyUnauthorized(status: number, url: string, token: string): void {
  if (status !== 401 || !token || isLocalOnlySessionToken(token)) return;
  if (unauthorizedNotifiedForToken === token) return;
  unauthorizedNotifiedForToken = token;
  eventBus.emit('auth:unauthorized', { status, path: url });
}

function buildUrl(url: string, config?: any): string {
  let fullUrl = `${API_BASE_URL}/api${url}`;
  if (config?.params && typeof config.params === 'object') {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(config.params)) {
      if (v !== undefined && v !== null && v !== '') {
        query.set(k, String(v));
      }
    }
    const qs = query.toString();
    if (qs) {
      fullUrl += (fullUrl.includes('?') ? '&' : '?') + qs;
    }
  }
  return fullUrl;
}

export const api = {
  request: async <T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data?: any,
    config?: any,
  ): Promise<T> => {
    const token = localStorage.getItem('token') || localStorage.getItem('ap_token') || '';
    const hasBody = method !== 'GET' && method !== 'DELETE';
    const res = await fetch(buildUrl(url, config), {
      method,
      cache: 'no-store',
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(hasBody ? { body: JSON.stringify(data !== undefined ? data : {}) } : {}),
    });
    const parsed = (await res.json().catch(() => ({}))) as any;
    notifyUnauthorized(res.status, url, token);
    if (!res.ok) {
      throw new ApiError({
        message: parsed?.message || parsed?.error || res.statusText || 'Permintaan gagal',
        status: res.status,
      });
    }
    return parsed as T;
  },
  get: async <T = any>(url: string, config?: any): Promise<T> => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('ap_token') || '';
      const res = await fetch(buildUrl(url, config), {
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      notifyUnauthorized(res.status, url, token);
      if (!res.ok) throw new Error(res.statusText);
      return (await res.json()) as T;
    } catch {
      return {} as T;
    }
  },
  post: async <T = any>(url: string, data?: any, _config?: any): Promise<T> => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('ap_token') || '';
      // Ensure a JSON body is sent when Content-Type is application/json to avoid Fastify FST_ERR_CTP_EMPTY_JSON_BODY
      const payload = data !== undefined ? data : {};
      const res = await fetch(`${API_BASE_URL}/api${url}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      notifyUnauthorized(res.status, url, token);
      if (!res.ok) throw new Error(res.statusText);
      return (await res.json()) as T;
    } catch {
      return {} as T;
    }
  },
  put: async <T = any>(url: string, data?: any, _config?: any): Promise<T> => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('ap_token') || '';
      const payload = data !== undefined ? data : {};
      const res = await fetch(`${API_BASE_URL}/api${url}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      notifyUnauthorized(res.status, url, token);
      if (!res.ok) throw new Error(res.statusText);
      return (await res.json()) as T;
    } catch {
      return {} as T;
    }
  },
  patch: async <T = any>(url: string, data?: any, _config?: any): Promise<T> => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('ap_token') || '';
      const payload = data !== undefined ? data : {};
      const res = await fetch(`${API_BASE_URL}/api${url}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      notifyUnauthorized(res.status, url, token);
      if (!res.ok) throw new Error(res.statusText);
      return (await res.json()) as T;
    } catch {
      return {} as T;
    }
  },
  delete: async <T = any>(url: string, config?: any): Promise<T> => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('ap_token') || '';
      const res = await fetch(buildUrl(url, config), {
        method: 'DELETE',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      notifyUnauthorized(res.status, url, token);
      return (await res.json().catch(() => ({}))) as T;
    } catch {
      return {} as T;
    }
  },
};
