import { ApiError } from '@/core/errors';
import { eventBus } from '@/core/events/eventBus';
import { getAuthToken } from '@/core/network/auth-token';

export { clearMemoryToken, cleanupLegacyTokenStorage, getAuthToken, hasSessionHint, persistAuthToken, setMemoryToken } from '@/core/network/auth-token';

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

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const prefix = `${name}=`;
  const row = document.cookie.split('; ').find((entry) => entry.startsWith(prefix));
  return row ? decodeURIComponent(row.slice(prefix.length)) : '';
}

export function csrfHeaders(): Record<string, string> {
  const csrf = readCookie('anticeil_csrf');
  return csrf ? { 'X-CSRF-Token': csrf } : {};
}

export const api = {
  request: async <T = any>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    data?: any,
    config?: any,
  ): Promise<T> => {
    const token = getAuthToken() || '';
    const hasBody = method !== 'GET' && method !== 'DELETE';
    const res = await fetch(buildUrl(url, config), {
      method,
      cache: 'no-store',
      credentials: 'include',
      headers: {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...csrfHeaders(),
      },
      ...(hasBody ? { body: JSON.stringify(data !== undefined ? data : {}) } : {}),
    });
    const parsed = (await res.json().catch(() => ({}))) as any;
    notifyUnauthorized(res.status, url, token);
    if (!res.ok) {
      throw new ApiError({
        message: parsed?.message || parsed?.error || res.statusText || 'Permintaan gagal',
        status: res.status,
        code: parsed?.code,
      });
    }
    return parsed as T;
  },
  blob: async (url: string): Promise<Blob> => {
    const token = getAuthToken() || '';
    const res = await fetch(`${API_BASE_URL}/api${url}`, {
      cache: 'no-store',
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...csrfHeaders(),
      },
    });
    if (!res.ok) {
      throw new ApiError({ message: res.statusText || 'Permintaan gagal', status: res.status });
    }
    return res.blob();
  },
  uploadWithProgress: <T = any>(
    url: string,
    formData: FormData,
    onProgress?: (percent: number) => void,
  ): Promise<T> =>
    new Promise((resolve, reject) => {
      const token = getAuthToken() || '';
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/api${url}`);
      xhr.withCredentials = true;
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      for (const [key, value] of Object.entries(csrfHeaders())) xhr.setRequestHeader(key, value);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        let parsed: any = {};
        try {
          parsed = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {}
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(parsed as T);
        } else {
          reject(
            new ApiError({
              message: parsed?.message || parsed?.error || xhr.statusText || 'Upload gagal',
              status: xhr.status,
              code: parsed?.code,
            }),
          );
        }
      };
      xhr.onerror = () => reject(new ApiError({ message: 'Upload gagal' }));
      xhr.send(formData);
    }),
  upload: async <T = any>(url: string, formData: FormData): Promise<T> => {
    const token = getAuthToken() || '';
    const res = await fetch(`${API_BASE_URL}/api${url}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...csrfHeaders(),
      },
      body: formData,
    });
    const parsed = (await res.json().catch(() => ({}))) as any;
    if (!res.ok) {
      throw new ApiError({
        message: parsed?.message || parsed?.error || res.statusText || 'Upload gagal',
        status: res.status,
      });
    }
    return parsed as T;
  },
  get: async <T = any>(url: string, config?: any): Promise<T> => {
    try {
      const token = getAuthToken() || '';
      const res = await fetch(buildUrl(url, config), {
        cache: 'no-store',
      credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...csrfHeaders(),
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
      const token = getAuthToken() || '';
      // Ensure a JSON body is sent when Content-Type is application/json to avoid Fastify FST_ERR_CTP_EMPTY_JSON_BODY
      const payload = data !== undefined ? data : {};
      const res = await fetch(`${API_BASE_URL}/api${url}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...csrfHeaders(),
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
      const token = getAuthToken() || '';
      const payload = data !== undefined ? data : {};
      const res = await fetch(`${API_BASE_URL}/api${url}`, {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...csrfHeaders(),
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
      const token = getAuthToken() || '';
      const payload = data !== undefined ? data : {};
      const res = await fetch(`${API_BASE_URL}/api${url}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...csrfHeaders(),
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
      const token = getAuthToken() || '';
      const res = await fetch(buildUrl(url, config), {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...csrfHeaders(),
        },
      });
      notifyUnauthorized(res.status, url, token);
      return (await res.json().catch(() => ({}))) as T;
    } catch {
      return {} as T;
    }
  },
};
