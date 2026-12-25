import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { eventBus } from '@/core/events/eventBus';
import { api, getAuthToken, isLocalOnlySessionToken, persistAuthToken } from '@/core/network/api';
import { colonyApi } from '@/shared/api/colonies/colonies-api';
import { isDevLoginEnabled, MOCK_DEV_USERS } from '@/shared/hooks/auth-session-config';
import {
  clearAuthSessionStorage,
  getInitialAuthRequiredOpen,
  getInitialCurrentUser,
} from '@/shared/hooks/auth-session-storage';
import {
  startGoogleSignIn,
  startMicrosoftSignIn,
  startOktaSignIn,
} from '@/shared/hooks/auth-session-oauth';
import { useAuthSessionBootstrap } from '@/shared/hooks/use-auth-session-bootstrap';

export { isDevLoginEnabled, MOCK_DEV_USERS } from '@/shared/hooks/auth-session-config';

interface UseAuthSessionOptions {
  t: (text: string, params?: Record<string, any>) => string;
  onResetAppState?: () => void;
}

export function useAuthSession({ t, onResetAppState }: UseAuthSessionOptions) {
  const [isAuthRequiredOpen, setIsAuthRequiredOpen] = useState<boolean>(getInitialAuthRequiredOpen);
  const [authFeatureInfo, setAuthFeatureInfo] = useState<{ title?: string; desc?: string }>(() => ({
    title: t('Login ke Anticeil'),
    desc: t('Pilih akun atau pindai kode QR untuk melanjutkan ke percakapan, colony, dan aktivitas.'),
  }));

  useEffect(() => {
    const handleOpenAuth = (e?: Event) => {
      const detail = (e as CustomEvent)?.detail;
      setAuthFeatureInfo({
        title: detail?.title || t('Login ke Anticeil'),
        desc: detail?.desc || t('Masuk dengan Google OAuth atau Single Sign-On (SSO) perusahaan untuk mengakses seluruh fitur.'),
      });
      setIsAuthRequiredOpen(true);
    };
    window.addEventListener('anticeil_open_auth_dialog', handleOpenAuth);
    return () => {
      window.removeEventListener('anticeil_open_auth_dialog', handleOpenAuth);
    };
  }, [t]);

  const [currentUser, setCurrentUser] = useState<any>(getInitialCurrentUser);

  useEffect(() => {
    const syncFromStorage = () => {
      setCurrentUser(getInitialCurrentUser());
    };
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const requireAuth = (action: () => void, title?: string, desc?: string) => {
    if (!currentUser) {
      setAuthFeatureInfo({ title, desc });
      setIsAuthRequiredOpen(true);
      return;
    }
    action();
  };

  useEffect(() => {
    if (currentUser) {
      setIsAuthRequiredOpen(false);
    }
  }, [currentUser]);

  useEffect(() => {
    eventBus.emit('auth:session-changed', { userId: currentUser?.id ?? null });
  }, [currentUser]);

  useEffect(() => {
    return eventBus.on('auth:unauthorized', () => {
      const token = getAuthToken();
      if (isLocalOnlySessionToken(token)) return;
      setAuthFeatureInfo({
        title: t('Sesi berakhir'),
        desc: t('Silakan masuk kembali untuk melanjutkan.'),
      });
      setIsAuthRequiredOpen(true);
    });
  }, [t]);

  const handleLogout = () => {
    const finishLogout = () => {
      window.location.href = new URL(import.meta.env.BASE_URL || '/', window.location.origin).toString();
    };

    const fallbackTimer = setTimeout(finishLogout, 5000);
    api.post('/v1/authn/sign-out').then(() => {
      clearTimeout(fallbackTimer);
      finishLogout();
    });

    clearAuthSessionStorage();
    setCurrentUser(null);
    onResetAppState?.();

    try {
      window.dispatchEvent(new Event('storage'));
      window.dispatchEvent(new CustomEvent('anticeil_logout'));
    } catch {}

    toast.success(t('Berhasil keluar dari akun.'));
  };

  const handleDevMockLogin = (userIndex = 0) => {
    if (!isDevLoginEnabled) return;
    const selected = MOCK_DEV_USERS[userIndex] || MOCK_DEV_USERS[0];
    const mockToken = `dev_jwt_${selected.id}_${Date.now()}`;
    persistAuthToken(mockToken);
    localStorage.setItem('anticeil_current_user', JSON.stringify(selected));
    setCurrentUser(selected);
    setIsAuthRequiredOpen(false);
    window.dispatchEvent(new Event('storage'));
    toast.success(t('[DEV MODE] Masuk sebagai {{name}}', { name: selected.name }));

    if (selected.email && selected.email.includes('@')) {
      colonyApi.checkAndAutoJoinSSO(selected.email, selected).then((joined) => {
        if (joined.length > 0) {
          toast.success(
            t('Domain Auto-Capture: Otomatis tergabung ke Colony: {{colonies}}', {
              colonies: joined.map((c) => c.name).join(', '),
            })
          );
        }
      }).catch(() => {});
    }
  };

  const handleGuestLogin = () => {
    setAuthFeatureInfo({
      title: t('Login Diperlukan'),
      desc: t('Masuk dengan akun Google, Microsoft, atau Okta untuk mengakses fitur Anticeil.'),
    });
    setIsAuthRequiredOpen(true);
  };

  const handleSsoLogin = async (corporateEmail: string, _displayName?: string, idpProvider?: string) => {
    const cleanEmail = (corporateEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      toast.error(t('Format email perusahaan tidak valid. Contoh: user@perusahaan.com'));
      return null;
    }

    if (idpProvider && /okta/i.test(idpProvider)) {
      await handleOktaSignIn();
      return null;
    }
    await handleMicrosoftSignIn();
    return null;
  };

  const handleGoogleSignIn = () => startGoogleSignIn({ t });
  const handleMicrosoftSignIn = () => startMicrosoftSignIn({ t });
  const handleOktaSignIn = () => startOktaSignIn({ t });

  useAuthSessionBootstrap({
    t,
    setCurrentUser,
    setIsAuthRequiredOpen,
    setAuthFeatureInfo,
    handleDevMockLogin,
  });

  useEffect(() => {
    const handleIdentityUpdated = (e: any) => {
      const detail = e?.detail;
      if (!detail || typeof detail !== 'object') return;
      setCurrentUser((prev: any) => {
        if (!prev) return prev;
        const nextName =
          detail.displayName ||
          `${detail.firstName ?? prev.firstName ?? ''} ${detail.lastName ?? prev.lastName ?? ''}`.trim() ||
          prev.name;
        const merged = {
          ...prev,
          ...detail,
          name: nextName,
        };
        try {
          localStorage.setItem('anticeil_current_user', JSON.stringify(merged));
        } catch {}
        return merged;
      });
    };
    window.addEventListener('anticeil_user_identity_updated', handleIdentityUpdated);
    return () => window.removeEventListener('anticeil_user_identity_updated', handleIdentityUpdated);
  }, []);

  return {
    currentUser,
    setCurrentUser,
    isAuthRequiredOpen,
    setIsAuthRequiredOpen,
    authFeatureInfo,
    setAuthFeatureInfo,
    requireAuth,
    handleLogout,
    handleGoogleSignIn,
    handleMicrosoftSignIn,
    handleOktaSignIn,
    handleDevMockLogin,
    handleGuestLogin,
    handleSsoLogin,
    isDevLoginEnabled,
    mockDevUsers: MOCK_DEV_USERS,
  };
}

