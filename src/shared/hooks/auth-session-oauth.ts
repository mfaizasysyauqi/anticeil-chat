import { toast } from 'sonner';
import { Capacitor } from '@capacitor/core';
import { api } from '@/core/network/api';

function oauthRedirectUri(): string {
  const appBase = import.meta.env.BASE_URL.replace(/\/$/, '');
  return new URL(`${appBase}/redirect`, window.location.origin).toString();
}

function federatedLoginUrl(providerName: string): string {
  const params = new URLSearchParams({ providerName, redirectUri: oauthRedirectUri() });
  if (Capacitor.isNativePlatform()) params.set('native', '1');
  return `/v1/authn/federated/login?${params.toString()}`;
}

type Translate = (text: string, params?: Record<string, any>) => string;

export async function startGoogleSignIn({ t }: { t: Translate }): Promise<void> {
  try {
    toast.loading(t('Menghubungkan ke Google OAuth...'), { id: 'google-oauth' });
    let loginUrlStr = '';
    try {
      const res: any = await api.get(federatedLoginUrl('google'));
      if (res && res.loginUrl) {
        loginUrlStr = res.loginUrl;
      }
    } catch (e) {
      console.warn('Backend federated login check returned error, using OAuth client fallback:', e);
    }

    if (!loginUrlStr) {
      const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

      if (!googleClientId) {
        toast.error(t('Google OAuth belum aktif di colony atau gagal terhubung.'), {
          id: 'google-oauth',
        });
        return;
      }

      const redirectUri = oauthRedirectUri();
      const googleUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      googleUrl.searchParams.set('client_id', googleClientId);
      googleUrl.searchParams.set('redirect_uri', redirectUri);
      googleUrl.searchParams.set('response_type', 'code');
      googleUrl.searchParams.set('scope', 'openid email profile');
      loginUrlStr = googleUrl.toString();
    }

    toast.success(t('Membuka Google Sign-In...'), { id: 'google-oauth' });
    const finalUrl = new URL(loginUrlStr);
    finalUrl.searchParams.set('prompt', 'select_account');

    window.location.href = finalUrl.toString();
    return;
  } catch (err: any) {
    console.error('Google OAuth initiation failed:', err);
    toast.error(t('Google OAuth belum aktif di colony atau gagal terhubung.'), { id: 'google-oauth' });
  }
}

export async function startMicrosoftSignIn({ t }: { t: Translate }): Promise<void> {
  try {
    toast.loading(t('Menghubungkan ke Microsoft 365...'), { id: 'ms-oauth' });
    let loginUrlStr = '';
    try {
      const res: any = await api.get(federatedLoginUrl('microsoft'));
      if (res && res.loginUrl) {
        loginUrlStr = res.loginUrl;
      }
    } catch (e) {
      console.warn('Backend federated login check returned error, using direct Microsoft OAuth fallback:', e);
    }

    if (!loginUrlStr) {
      const msClientId =
        (import.meta.env.VITE_MICROSOFT_CLIENT_ID as string) ||
        'a2531019-87ff-46b9-84fd-129b08c5c1a2';
      const redirectUri = oauthRedirectUri();
      const msUrl = new URL('https://login.microsoftonline.com/common/oauth2/v2.0/authorize');
      msUrl.searchParams.set('client_id', msClientId);
      msUrl.searchParams.set('redirect_uri', redirectUri);
      msUrl.searchParams.set('response_type', 'code');
      msUrl.searchParams.set('response_mode', 'query');
      msUrl.searchParams.set('scope', 'openid email profile offline_access User.Read');
      loginUrlStr = msUrl.toString();
    }

    toast.success(t('Membuka Microsoft Sign-In...'), { id: 'ms-oauth' });
    const finalUrl = new URL(loginUrlStr);
    finalUrl.searchParams.set('prompt', 'select_account');
    window.location.href = finalUrl.toString();
    return;
  } catch (err: any) {
    console.error('Microsoft OAuth initiation failed:', err);
    toast.error(t('Microsoft OAuth belum aktif di colony atau gagal terhubung.'), { id: 'ms-oauth' });
  }
}

export async function startOktaSignIn({ t }: { t: Translate }): Promise<void> {
  try {
    toast.loading(t('Menghubungkan ke Okta / Auth0...'), { id: 'okta-oauth' });
    let loginUrlStr = '';
    try {
      const res: any = await api.get(federatedLoginUrl('okta'));
      if (res && res.loginUrl) {
        loginUrlStr = res.loginUrl;
      }
    } catch (e) {
      console.warn('Backend federated login check returned error, using direct Okta OAuth fallback:', e);
    }

    if (!loginUrlStr) {
      const oktaClientId = (import.meta.env.VITE_OKTA_CLIENT_ID as string) || '63rIvt3mhC9iym9CAGZsHQG4p9P03B5u';
      const oktaDomain = (import.meta.env.VITE_OKTA_DOMAIN as string) || 'dev-g1k4gi85svoq1dhj.us.auth0.com';
      const cleanDomain = oktaDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
      const redirectUri = oauthRedirectUri();
      const oktaUrl = new URL(`https://${cleanDomain}/authorize`);
      oktaUrl.searchParams.set('client_id', oktaClientId);
      oktaUrl.searchParams.set('redirect_uri', redirectUri);
      oktaUrl.searchParams.set('response_type', 'code');
      oktaUrl.searchParams.set('scope', 'openid email profile');
      oktaUrl.searchParams.set('prompt', 'login');
      loginUrlStr = oktaUrl.toString();
    }

    toast.success(t('Membuka Okta Sign-In...'), { id: 'okta-oauth' });
    window.location.href = loginUrlStr;
    return;
  } catch (err: any) {
    console.error('Okta OAuth initiation failed:', err);
    toast.error(t('Okta OAuth belum aktif di colony atau gagal terhubung.'), { id: 'okta-oauth' });
  }
}
