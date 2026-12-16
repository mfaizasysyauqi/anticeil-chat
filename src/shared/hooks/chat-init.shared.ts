import { clearMemoryToken, getAuthToken } from '@/core/network/auth-token';
import { hasSessionHint } from '@/core/network/api';
export const SERVER_UNREAD_COUNTS_ENABLED =
  import.meta.env.VITE_ENABLE_SERVER_UNREAD_COUNTS !== 'false';

export const authenticationSession: any = {
  getToken: () =>
    getAuthToken(),
  hasSession: () => hasSessionHint(),
  getProjectId: () => localStorage.getItem('projectId') || 'default',
  clearSession: () => {
    clearMemoryToken();
    try {
      for (const key of ['token', 'ap_token', 'user', 'currentUser', 'anticeil_current_user']) {
        localStorage.removeItem(key);
      }
    } catch {}
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_logout'));
    }
  },
  getUser: () => {
    try {
      const raw =
        localStorage.getItem('user') ||
        localStorage.getItem('currentUser') ||
        localStorage.getItem('anticeil_current_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
};
