import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SAFE_HREF_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function sanitizeHref(rawUrl?: string | null): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return undefined;

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (!schemeMatch) return undefined;

  try {
    const parsed = new URL(trimmed);
    return SAFE_HREF_PROTOCOLS.has(parsed.protocol) ? trimmed : undefined;
  } catch {
    return undefined;
  }
}

export const OFFICIAL_DEVELOPER_EMAILS = new Set(['anticeil.official@gmail.com']);

export function isOfficialDeveloperUser(user?: { email?: string | null } | null): boolean {
  const cleanEmail = String(user?.email || '').trim().toLowerCase();
  return Boolean(cleanEmail && OFFICIAL_DEVELOPER_EMAILS.has(cleanEmail));
}

export function formatUsername(username?: string | null): string {
  const clean = String(username || '').trim().replace(/^@+/, '');
  return clean ? `@${clean}` : '';
}

export const GAP_SIZE_FOR_STEP_SETTINGS = 'gap-3';
export const DASHBOARD_CONTENT_PADDING_X = 'px-4';

export function parseJwt<T = any>(token: string): T | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload) as T;
  } catch {
    return null;
  }
}
