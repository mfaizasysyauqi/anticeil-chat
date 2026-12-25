import { api } from '@/core/network/api';
import { persistAuthToken } from '@/core/network/auth-token';
import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { useTranslation } from '@/core/i18n';
import { Sparkles, Bot, QrCode, KeyRound, Mail } from 'lucide-react';
import { isDevLoginEnabled, MOCK_DEV_USERS } from '@/shared/hooks/use-auth-session';
import { QrCodeLogin } from './qr-code-login';
import { EmailAuthForm } from './email-auth-form';

type AuthTab = 'email' | 'sso' | 'qr';
const isEmailOnlyAuth = import.meta.env.VITE_AUTH_EMAIL_ONLY === 'true';

export interface AuthRequiredDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onGoogleSignIn: () => void;
  onMicrosoftSignIn?: () => void;
  onOktaSignIn?: () => void;
  onGuestLogin?: (nickname: string) => void;
  onDevMockLogin?: (userIndex: number) => void;
  onSsoLogin?: (email: string, provider?: string) => void;
  onQrLoginSuccess?: (user: any, token: string) => void;
  featureTitle?: string;
  featureDescription?: string;
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className || 'size-4 shrink-0'} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="var(--brand-google-blue)"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="var(--brand-google-green)"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="var(--brand-google-yellow)"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="var(--brand-google-red)"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function MicrosoftIcon({ className }: { className?: string }) {
  return (
    <svg className={className || 'size-4 shrink-0'} viewBox="0 0 23 23">
      <path fill="var(--brand-ms-red)" d="M1 1h10v10H1z" />
      <path fill="var(--brand-ms-green)" d="M12 1h10v10H12z" />
      <path fill="var(--brand-ms-blue)" d="M1 12h10v10H1z" />
      <path fill="var(--brand-ms-yellow)" d="M12 12h10v10H12z" />
    </svg>
  );
}

function OktaIcon({ className }: { className?: string }) {
  return (
    <svg className={className || 'size-4 shrink-0'} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z" />
    </svg>
  );
}

export function AuthRequiredDialog({
  isOpen,
  onClose,
  onGoogleSignIn,
  onMicrosoftSignIn,
  onOktaSignIn,
  onDevMockLogin,
  onSsoLogin,
  onQrLoginSuccess,
  featureTitle,
  featureDescription,
}: AuthRequiredDialogProps) {
  const { t } = useTranslation();
  const [authTab, setAuthTab] = useState<AuthTab>(() => {
    if (typeof window === 'undefined') return 'sso';
    return new URLSearchParams(window.location.search).has('reset_password') ? 'email' : 'sso';
  });

  const handleQrSuccess = (user: any, token: string) => {
    if (onQrLoginSuccess) {
      onQrLoginSuccess(user, token);
    } else {
      api.post('/v1/authn/session/exchange', { token });
      persistAuthToken(token);
      localStorage.setItem('anticeil_current_user', JSON.stringify(user));
      window.dispatchEvent(new Event('storage'));
    }
    onClose();
  };

  const handleMicrosoftClick = () => {
    onClose();
    if (onMicrosoftSignIn) {
      onMicrosoftSignIn();
    } else if (onSsoLogin) {
      const email = window.prompt(t('Masukkan email Microsoft 365 / Entra ID Anda:'));
      if (email && email.includes('@')) {
        onSsoLogin(email.trim(), 'Microsoft Entra ID');
      }
    }
  };

  const handleOktaClick = () => {
    onClose();
    if (onOktaSignIn) {
      onOktaSignIn();
    } else if (onSsoLogin) {
      const email = window.prompt(t('Masukkan email Okta / SSO Anda:'));
      if (email && email.includes('@')) {
        onSsoLogin(email.trim(), 'Okta SSO');
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        size="md"
        className="p-0 bg-background overflow-y-auto custom-scrollbar select-none"
      >
        {/* Banner with colorful Anticeil colony mascots */}
        <div className="auth-banner-gradient relative w-full h-32 sm:h-36 bg-gradient-to-br from-warning/15 via-primary/20 to-accent-purple/15 flex items-end justify-center overflow-hidden border-b border-border/60 shrink-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-primary/20 via-transparent to-transparent pointer-events-none" />
          <img
            src={`${import.meta.env.BASE_URL}images/auth-colony-banner.webp`}
            alt={t('Maskot Anticeil Colony')}
            className="relative z-10 w-full h-full object-contain object-bottom px-2 pt-2 select-none pointer-events-none"
            draggable={false}
          />
        </div>

        <div className="p-4 sm:p-5 flex flex-col items-center text-center space-y-3.5">
          <DialogHeader className="space-y-1 flex flex-col items-center text-center pr-0">
            <DialogTitle className="text-base font-bold tracking-tight text-foreground text-center">
              {featureTitle || t('Masuk ke Anticeil')}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground max-w-xs sm:max-w-sm leading-relaxed text-center">
              {featureDescription ||
                t('Pilih akun untuk melanjutkan ke percakapan, colony, dan aktivitas.')}
            </DialogDescription>
          </DialogHeader>

          {isEmailOnlyAuth ? (
            <div className="w-full">
              <EmailAuthForm onClose={onClose} />
            </div>
          ) : (
            <Tabs
              value={authTab}
              onValueChange={(value) => setAuthTab(value as AuthTab)}
              className="w-full flex flex-col items-center gap-3"
            >
              <TabsList className="grid w-full max-w-xs grid-cols-3">
                <TabsTrigger value="email" className="text-xs gap-1.5">
                  <Mail className="size-3.5 text-primary" />
                  <span>{t('Email')}</span>
                </TabsTrigger>
                <TabsTrigger value="sso" className="text-xs gap-1.5">
                  <KeyRound className="size-3.5 text-warning-text" />
                  <span>{t('SSO')}</span>
                </TabsTrigger>
                <TabsTrigger value="qr" className="text-xs gap-1.5">
                  <QrCode className="size-3.5 text-primary" />
                  <span>{t('QR')}</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="email" className="mt-0 w-full">
                <EmailAuthForm onClose={onClose} />
              </TabsContent>

              <TabsContent value="qr" className="mt-0 w-full animate-in fade-in duration-200">
                <QrCodeLogin
                  onLoginSuccess={handleQrSuccess}
                  onSwitchToSso={() => setAuthTab('sso')}
                />
              </TabsContent>

              <TabsContent
                value="sso"
                className="mt-0 w-full space-y-2 animate-in fade-in duration-200"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    onClose();
                    onGoogleSignIn();
                  }}
                  className="w-full text-xs font-semibold"
                  title={t('Lanjutkan dengan Akun Google')}
                >
                  <GoogleIcon />
                  <span className="truncate">{t('Lanjutkan dengan Google')}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleMicrosoftClick}
                  className="w-full text-xs font-semibold"
                  title={t('Lanjutkan dengan Microsoft 365 / Entra ID')}
                >
                  <MicrosoftIcon />
                  <span className="truncate">{t('Lanjutkan dengan Microsoft')}</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleOktaClick}
                  className="w-full text-xs font-semibold"
                  title={t('Lanjutkan dengan Okta / Auth0')}
                >
                  <OktaIcon className="size-4 shrink-0 text-info-text" />
                  <span className="truncate">{t('Lanjutkan dengan Okta')}</span>
                </Button>

                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  onClick={() => setAuthTab('qr')}
                  className="w-full"
                >
                  {t('Atau masuk dengan Scan Kode QR →')}
                </Button>
              </TabsContent>
            </Tabs>
          )}

          {/* Close / Later Button */}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="w-full text-muted-foreground"
          >
            {t('Nanti Saja')}
          </Button>

          {/* Dev / AI Testing Bypass Options (Only shown in Dev / Staging) */}
          {isDevLoginEnabled && (
            <div className="w-full pt-2 mt-1 border-t border-warning/20 text-center space-y-2">
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-xss font-bold text-warning-text label-caps flex items-center gap-1">
                  <Bot className="size-3" />
                  <span>{t('AI Testing / Dev Bypass')}</span>
                </span>
                <Badge variant="outline" className="text-3xs border-warning/40 text-warning-text py-0 h-4">
                  {t('DEV ONLY')}
                </Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5">
                {MOCK_DEV_USERS.map((usr, idx) => (
                  <Button
                    key={usr.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onDevMockLogin?.(idx);
                    }}
                    className="text-xss font-semibold"
                    title={t('Masuk sebagai {{name}}', { name: usr.name })}
                  >
                    <span className="truncate">{usr.firstName} {usr.lastName}</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Footer note */}
          <div className="pt-1.5 border-t border-border/50 w-full flex items-center justify-center gap-1.5 text-2xs text-muted-foreground/75 text-center">
            <Sparkles className="size-3 text-warning-text" />
            <span>{t('Gratis & langsung terhubung ke seluruh fitur')}</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
