import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { toast } from 'sonner';
import { api, clearMemoryToken, getAuthToken, hasSessionHint, persistAuthToken } from '@/core/network/api';
import { useMutation } from '@tanstack/react-query';
import { applyBootstrapFamilyState } from '@/shared/api/user-settings/security-family-api';
import { applyBootstrapTwoFactorStatus } from '@/shared/api/user-settings/security-api';
import { userSettingsApi } from '@/shared/api/user-settings/user-settings-api';
import { parseJwt } from '@/shared/utils';
import { colonyApi, extractInviteCode } from '@/shared/api/colonies/colonies-api';
import { copilotApi } from '@/shared/api/copilot/copilot-api';
import { isDevLoginEnabled } from '@/shared/hooks/auth-session-config';
import { pendingTopup } from '@/shared/utils/pending-topup';
import { getOAuthRedirectUri } from '@/shared/utils/oauth-redirect-uri';

type Translate = (text: string, params?: Record<string, any>) => string;

let oauthClaimStarted = false;

const API_BASE_URL =
  ((typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_API_URL) as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

function resolveImageUrl(value?: string | null): string | null {
  if (!value) return null;
  if (value.startsWith('/')) return `${API_BASE_URL.replace(/\/+$/, '')}${value}`;
  return value;
}

interface UseAuthSessionBootstrapParams {
  t: Translate;
  setCurrentUser: Dispatch<SetStateAction<any>>;
  setIsAuthRequiredOpen: Dispatch<SetStateAction<boolean>>;
  setAuthFeatureInfo: Dispatch<SetStateAction<{ title?: string; desc?: string }>>;
  handleDevMockLogin: (userIndex?: number) => void;
}

export function useAuthSessionBootstrap({
  t,
  setCurrentUser,
  setIsAuthRequiredOpen,
  setAuthFeatureInfo,
  handleDevMockLogin,
}: UseAuthSessionBootstrapParams) {
  const ssoJoinMutation = useMutation({
    mutationFn: (params: Parameters<typeof colonyApi.checkAndAutoJoinSSO>) =>
      colonyApi.checkAndAutoJoinSSO(...params),
  });
  const checkAndAutoJoinSSO = (
    ...args: Parameters<typeof colonyApi.checkAndAutoJoinSSO>
  ): ReturnType<typeof colonyApi.checkAndAutoJoinSSO> => ssoJoinMutation.mutateAsync(args);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (isDevLoginEnabled) {
      const devParam = params.get('dev_login');
      if (devParam) {
        let idx = 0;
        if (devParam === '2' || devParam === 'agent_2' || devParam === 'beta') idx = 1;
        if (devParam === 'admin' || devParam === '3') idx = 2;
        handleDevMockLogin(idx);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('dev_login');
        window.history.replaceState({}, document.title, cleanUrl.toString());
        return;
      }
    }

    const guestParam = params.get('guest');
    const guestNameParam = params.get('guest_name');
    const inviteParam = params.get('invite') || extractInviteCode(window.location.href);
    const activityParam = params.get('activity');
    const familyCodeParam =
      params.get('family_code') ||
      (window.location.pathname.toLowerCase().startsWith('/family-pair') ? params.get('code') : null);

    if (inviteParam) {
      try {
        sessionStorage.setItem('anticeil_pending_invite', inviteParam);
      } catch {}
    }

    if (familyCodeParam && familyCodeParam.trim()) {
      try {
        sessionStorage.setItem('anticeil_pending_family_code', familyCodeParam.trim().toUpperCase());
      } catch {}
    }

    if (guestParam || guestNameParam) {
      setAuthFeatureInfo({
        title: t('Login Diperlukan'),
        desc: t('Mode Tamu dinonaktifkan untuk keamanan. Silakan masuk menggunakan akun Google, Microsoft, atau Okta.'),
      });
      setIsAuthRequiredOpen(true);
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('guest');
      cleanUrl.searchParams.delete('guest_name');
      window.history.replaceState({}, document.title, cleanUrl.toString());
      return;
    }

    const tokenFromUrl = params.get('token');
    if (tokenFromUrl) {
      if (isTrustedTokenSource()) {
        persistAuthToken(tokenFromUrl);
        api.post('/v1/authn/session/exchange', { token: tokenFromUrl });
        window.dispatchEvent(new Event('storage'));
        toast.success(t('Berhasil masuk!'));
      }
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('token');
      window.history.replaceState({}, document.title, cleanUrl.toString());
    }

    const verifyEmailParam = params.get('verify_email');
    if (verifyEmailParam) {
      api
        .request('POST', '/v1/authn/verify-email', { token: verifyEmailParam })
        .then(() => toast.success(t('Email berhasil dikonfirmasi. Silakan masuk.')))
        .catch((err: any) =>
          toast.error(err?.message || t('Tautan verifikasi tidak valid atau sudah kedaluwarsa.'))
        );
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('verify_email');
      window.history.replaceState({}, document.title, cleanUrl.toString());
    }

    if (params.get('reset_password')) {
      setAuthFeatureInfo({
        title: t('Reset Password'),
        desc: t('Masukkan password baru untuk akun Anda.'),
      });
      setIsAuthRequiredOpen(true);
    }

    const storedToken = getAuthToken();
    const hasStoredSession = Boolean(storedToken) || hasSessionHint();

    const settleTopup = (orderId: string) => {
      void copilotApi
        .topupVerify({ orderId })
        .then((res) => {
          if (res.ok && res.status === 'settlement') {
            pendingTopup.clear();
            toast.success(t('Saldo Dew berhasil ditambahkan!'));
            window.dispatchEvent(new CustomEvent('anticeil_balance_changed'));
          } else if (res.status !== 'pending') {
            pendingTopup.clear();
            toast.info(res.message || t('Pembayaran masih menunggu penyelesaian.'));
          }
        })
        .catch((err: any) => {
          if (err?.status === 404) pendingTopup.clear();
        });
    };

    const topupOrderParam = params.get('topup_order');
    if (hasStoredSession) {
      if (topupOrderParam) {
        settleTopup(topupOrderParam);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('topup_order');
        window.history.replaceState({}, document.title, cleanUrl.toString());
      } else {
        const pendingTopupOrder = pendingTopup.read();
        if (pendingTopupOrder) settleTopup(pendingTopupOrder.orderId);
      }
    }

    if (!hasStoredSession && familyCodeParam && !inviteParam) {
      setAuthFeatureInfo({
        title: t('Hubungkan Family Center Anticeil'),
        desc: t('Masuk ke akun Anticeil Anda untuk melanjutkan proses pairing Family Center.'),
      });
      setIsAuthRequiredOpen(true);
    } else if (!hasStoredSession && activityParam && !inviteParam) {
      setAuthFeatureInfo({
        title: t('Gabung Aktivitas & Panggilan Anticeil'),
        desc: t('Masuk dengan akun Google, Microsoft, atau Okta untuk langsung bergabung ke aktivitas bersama kawan.'),
      });
      setIsAuthRequiredOpen(true);
    }

    const fetchLiveUser = async (customToken?: string) => {
      const token =
        customToken || getAuthToken() || '';
      if (!token && !hasSessionHint()) {
        setCurrentUser(null);
        return;
      }
      if (token.startsWith('guest_jwt_') || token.startsWith('mock_jwt_') || token.startsWith('sso_jwt_')) {
        localStorage.removeItem('token');
        localStorage.removeItem('ap_token');
        localStorage.removeItem('anticeil_current_user');
        clearMemoryToken();
        setCurrentUser(null);
        setIsAuthRequiredOpen(true);
        return;
      }
      const payload = parseJwt(token) || {};
      if (!payload.id && !payload.sub && !payload.email && token.startsWith('dev_jwt_')) {
        return;
      }
      try {
        let user: any = null;
        let profile: any = null;

        try {
          const boot: any = await api.request('GET', '/v1/users/me/bootstrap');
          user = boot?.user;
          profile = boot?.profile;

          userSettingsApi.applyBootstrap(boot?.settings || null);
          applyBootstrapFamilyState(boot?.family || null);
          applyBootstrapTwoFactorStatus(boot?.twoFactor || null);
        } catch {
          [user, profile] = await Promise.all([
            api.request('GET', '/v1/users/me'),
            api.get('/v1/users/me/profile').catch(() => null),
          ]);
        }

        if (user && (user.id || user.email)) {
          const rawImg = resolveImageUrl(
            profile?.avatarUrl || profile?.avatar || user.imageUrl || user.avatar || payload.imageUrl,
          );
          const validImg =
            rawImg &&
            !rawImg.includes('unsplash.com') &&
            !rawImg.includes('53994a69daeb') &&
            !rawImg.includes('logo.png') &&
            !rawImg.includes('logo.svg') &&
            !rawImg.includes('brand-assets')
              ? rawImg
              : null;
          const formatted = {
            ...payload,
            ...user,
            id: user.id || payload.id || payload.sub,
            name:
              user.displayName ||
              profile?.displayName ||
              `${user.firstName || payload.firstName || ''} ${user.lastName || payload.lastName || ''}`.trim() ||
              user.username ||
              user.email,
            avatar: validImg,
            imageUrl: validImg,
          };
          setCurrentUser(formatted);
          localStorage.setItem('anticeil_current_user', JSON.stringify(formatted));

          if (formatted.email && formatted.email.includes('@')) {
            const sessionKey = `anticeil_domain_captured_${formatted.email}`;
            if (!sessionStorage.getItem(sessionKey)) {
              sessionStorage.setItem(sessionKey, 'true');
              colonyApi.checkAndAutoJoinSSO(formatted.email, formatted).then((joined) => {
                if (joined.length > 0) {
                  toast.success(
                    t('Domain Auto-Capture: Anda tergabung ke Colony: {{colonies}}', {
                      colonies: joined.map((c) => c.name).join(', '),
                    })
                  );
                }
              }).catch(() => {});
            }
          }
        }
      } catch (err: any) {
        if (err?.status === 401 && !token.startsWith('dev_jwt_')) {
          api.post('/v1/authn/sign-out');
          localStorage.removeItem('token');
          localStorage.removeItem('ap_token');
          localStorage.removeItem('anticeil_current_user');
          clearMemoryToken();
          window.dispatchEvent(new Event('storage'));
          setCurrentUser(null);
          setIsAuthRequiredOpen(true);
        }
      }
    };

    const codeFromUrl = params.get('code');
    const claimCode = async () => {
      try {
        toast.loading(t('Memverifikasi autentikasi...'), { id: 'oauth-claim' });
          const stateParam = params.get('state') || undefined;
          const claimRes: any = await api.request('POST', '/v1/authn/federated/claim', {
            code: codeFromUrl,
            state: stateParam,
            redirectUri: getOAuthRedirectUri(),
          });

          if (claimRes?.nativeHandoff) {
            const deepLinkUrl = `anticeil://auth?handoff=${encodeURIComponent(claimRes.nativeHandoff)}`;
            toast.success(t('Membuka aplikasi Anticeil...'), {
              id: 'oauth-claim',
              duration: 30000,
              action: {
                label: t('Buka Aplikasi'),
                onClick: () => {
                  window.location.href = deepLinkUrl;
                },
              },
            });
            window.location.href = deepLinkUrl;
            return;
          }

          if (claimRes && claimRes.token) {
            persistAuthToken(claimRes.token);
            if (claimRes.projectId) {
              localStorage.setItem('projectId', claimRes.projectId);
            }
            window.dispatchEvent(new Event('storage'));

            const jwt = parseJwt(claimRes.token) || {};
            const rawImg = resolveImageUrl(claimRes.imageUrl || claimRes.avatar || jwt.imageUrl);
            const validImg =
              rawImg && !rawImg.includes('unsplash.com') && !rawImg.includes('53994a69daeb')
                ? rawImg
                : null;
            const formatted = {
              ...jwt,
              ...claimRes,
              name:
                `${claimRes.firstName || jwt.firstName || ''} ${claimRes.lastName || jwt.lastName || ''}`.trim() ||
                claimRes.username ||
                claimRes.email,
              avatar: validImg,
              imageUrl: validImg,
            };
            setCurrentUser(formatted);
            localStorage.setItem('anticeil_current_user', JSON.stringify(formatted));

            await fetchLiveUser(claimRes.token);

            const finalEmail = formatted.email || claimRes.email;
            if (finalEmail && finalEmail.includes('@')) {
              try {
                const joined = await checkAndAutoJoinSSO(finalEmail, formatted);
                if (joined.length > 0) {
                  toast.success(
                    t('Domain Auto-Capture: Anda otomatis tergabung ke Colony: {{colonies}}', {
                      colonies: joined.map((c) => c.name).join(', '),
                    }),
                    { duration: 5000 }
                  );
                }
              } catch {}
            }

            toast.success(t('Berhasil masuk!'), { id: 'oauth-claim' });

            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('code');
            cleanUrl.searchParams.delete('state');
            window.history.replaceState({}, document.title, cleanUrl.toString());
            window.location.replace(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/antapps`);
          }
        } catch (err: any) {
          console.error('Failed to claim auth code:', err);
          toast.error(
            err?.message
              ? t('Gagal memverifikasi sesi login: {{reason}}', { reason: err.message })
              : t('Gagal memverifikasi sesi login.'),
            { id: 'oauth-claim' }
          );
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('code');
          cleanUrl.searchParams.delete('state');
          window.history.replaceState({}, document.title, cleanUrl.toString());
        }
    };

    if (codeFromUrl && !oauthClaimStarted) {
      oauthClaimStarted = true;
      claimCode();
    } else if (!codeFromUrl) {
      fetchLiveUser();
    }
  }, []);
}

const TRUSTED_TOKEN_HOSTS = ['anticeil.com', 'localhost', '127.0.0.1'];

function isTrustedTokenSource(): boolean {
  if (isDevLoginEnabled) return true;
  if (typeof document === 'undefined' || !document.referrer) return false;
  try {
    const referrerHost = new URL(document.referrer).hostname;
    return TRUSTED_TOKEN_HOSTS.some(
      (host) => referrerHost === host || referrerHost.endsWith(`.${host}`)
    );
  } catch {
    return false;
  }
}

