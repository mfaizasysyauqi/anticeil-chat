import { api } from '@/core/network/api';

/**
 * Utility to generate SSO Token Handoff URL for Anticeil Platform.
 * Uses ?token=... to seamlessly authenticate the user on the target platform.
 */
export function getPlatformSsoUrl(path: string = '/', token?: string): string {
  const baseUrl = (import.meta.env.VITE_PLATFORM_URL as string) || 'https://anticeil.com';
  const handoffToken =
    token ??
    (typeof window !== 'undefined'
      ? localStorage.getItem('token') || localStorage.getItem('ap_token') || ''
      : '');

  try {
    const url = new URL(path, baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
    if (handoffToken) {
      url.searchParams.set('token', handoffToken);
    }
    return url.toString();
  } catch {
    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const full = `${cleanBase}${cleanPath}`;
    return handoffToken
      ? `${full}${full.includes('?') ? '&' : '?'}token=${encodeURIComponent(handoffToken)}`
      : full;
  }
}

/**
 * Meminta token SSO Flow berumur pendek (payload Principal) lalu menyusun URL
 * handoff. Jika gagal, jatuh ke token sesi biasa.
 */
export async function getFlowSsoUrl(path: string = '/'): Promise<string> {
  try {
    const res = await api.request<{ token?: string }>('POST', '/v1/authn/flow-sso', {});
    return getPlatformSsoUrl(path, res?.token || '');
  } catch {
    return getPlatformSsoUrl(path);
  }
}
