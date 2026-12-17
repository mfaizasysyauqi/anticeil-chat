import {
  cleanupLegacyTokenStorage,
  clearMemoryToken,
  getAuthToken,
  persistAuthToken,
} from '@/core/network/auth-token';
import { hasSessionHint } from '@/core/network/api';
import { parseJwt } from '@/shared/utils';
import { extractInviteCode } from '@/shared/api/colonies/colonies-api';

export function getInitialAuthRequiredOpen(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get('token');
  const urlCode = params.get('code');
  const urlInvite = extractInviteCode(window.location.href);
  const existingToken = urlToken || getAuthToken();
  const existingUser = localStorage.getItem('anticeil_current_user');
  return !existingToken && !existingUser && !urlCode && !urlInvite && !hasSessionHint();
}

export function getInitialCurrentUser(): any {
  cleanupLegacyTokenStorage();
  try {
    const urlToken = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('token') : null;
    if (urlToken) {
      persistAuthToken(urlToken);
    }
    const token = urlToken || getAuthToken();
    if (!token && !hasSessionHint()) return null;
    const stored = localStorage.getItem('anticeil_current_user');
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed && (parsed.id || parsed.email)) {
        return parsed;
      }
    }
    const jwt = token ? parseJwt(token) : null;
    if (jwt && (jwt.id || jwt.sub || jwt.email)) {
      return {
        ...jwt,
        id: jwt.id || jwt.sub,
        name: `${jwt.firstName || ''} ${jwt.lastName || ''}`.trim() || jwt.username || jwt.email,
        avatar: jwt.imageUrl || null,
        imageUrl: jwt.imageUrl || null,
      };
    }
  } catch {}
  return null;
}

export function clearAuthSessionStorage(): void {
  clearMemoryToken();
  const preserved: Record<string, string> = {};
  const PRESERVED_KEYS = [
    'theme',
    'vite-ui-theme',
    'anticeil_theme',
    'locale',
    'anticeil_language',
    'i18nextLng',
    'anticeil_desktop_sidebar_collapsed',
    'anticeil_rail_mode',
    'anticeil_time_format',
    'anticeil_voice_input_device',
    'anticeil_voice_output_device',
  ];

  try {
    for (const key of PRESERVED_KEYS) {
      const val = localStorage.getItem(key);
      if (val !== null) {
        preserved[key] = val;
      }
    }
  } catch {}

  try {
    localStorage.clear();
    for (const [key, val] of Object.entries(preserved)) {
      localStorage.setItem(key, val);
    }
  } catch {}

  try {
    sessionStorage.clear();
  } catch {}

  try {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i];
      const eqPos = cookie.indexOf('=');
      const name = eqPos > -1 ? cookie.substring(0, eqPos).trim() : cookie.trim();
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${window.location.hostname}`;
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=.anticeil.com`;
    }
  } catch {}

  try {
    if ('caches' in window) {
      caches.keys().then((names) => {
        names.forEach((name) => caches.delete(name));
      }).catch(() => {});
    }
  } catch {}
}

