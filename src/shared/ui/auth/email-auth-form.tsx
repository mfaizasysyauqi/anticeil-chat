import { FormEvent, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Lock, Mail, MailCheck, User } from 'lucide-react';
import { api, persistAuthToken } from '@/core/network/api';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { TurnstileWidget, TURNSTILE_ENABLED } from '@/shared/ui/turnstile-widget';
import { cn, getPasswordStrength } from '@/shared/utils';

type EmailAuthMode = 'signin' | 'signup' | 'forgot' | 'reset' | 'verify-notice';

const isEmailOnlyAuth = import.meta.env.VITE_AUTH_EMAIL_ONLY === 'true';

const PASSWORD_STRENGTH_META = {
  weak: { bars: 1, label: 'Lemah', barClass: 'bg-destructive', textClass: 'text-destructive' },
  medium: { bars: 2, label: 'Sedang', barClass: 'bg-warning', textClass: 'text-warning-text' },
  strong: { bars: 3, label: 'Kuat', barClass: 'bg-success', textClass: 'text-success-text' },
} as const;

type AuthAction =
  | { kind: 'signin'; email: string; password: string; turnstileToken: string }
  | {
      kind: 'signup';
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      turnstileToken: string;
    }
  | { kind: 'forgot'; email: string; turnstileToken: string }
  | { kind: 'reset'; token: string; password: string; turnstileToken: string }
  | { kind: 'resend'; email: string; turnstileToken: string };

interface AuthActionResult {
  kind: AuthAction['kind'];
  data: any;
}

export interface EmailAuthFormProps {
  onSuccess?: (session: any) => void;
  onClose?: () => void;
}

function readUrlParam(name: string): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get(name) || '';
}

function removeUrlParam(name: string): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.searchParams.delete(name);
  window.history.replaceState({}, document.title, url.toString());
}

async function runAuthAction(action: AuthAction): Promise<AuthActionResult> {
  switch (action.kind) {
    case 'signin':
      return {
        kind: action.kind,
        data: await api.request('POST', '/v1/authn/sign-in', {
          email: action.email,
          password: action.password,
          turnstileToken: action.turnstileToken,
        }),
      };
    case 'signup':
      return {
        kind: action.kind,
        data: await api.request('POST', '/v1/authn/sign-up', {
          email: action.email,
          password: action.password,
          firstName: action.firstName,
          lastName: action.lastName,
          turnstileToken: action.turnstileToken,
        }),
      };
    case 'forgot':
      return {
        kind: action.kind,
        data: await api.request('POST', '/v1/authn/forgot-password', {
          email: action.email,
          turnstileToken: action.turnstileToken,
        }),
      };
    case 'reset':
      return {
        kind: action.kind,
        data: await api.request('POST', '/v1/authn/reset-password', {
          token: action.token,
          password: action.password,
          turnstileToken: action.turnstileToken,
        }),
      };
    case 'resend':
      return {
        kind: action.kind,
        data: await api.request('POST', '/v1/authn/resend-verification', {
          email: action.email,
          turnstileToken: action.turnstileToken,
        }),
      };
  }
}

export function EmailAuthForm({ onSuccess, onClose }: EmailAuthFormProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<EmailAuthMode>(() =>
    readUrlParam('reset_password') ? 'reset' : 'signin'
  );
  const [resetToken] = useState(() => readUrlParam('reset_password'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  const finishLogin = (session: any) => {
    if (!session?.token) return;
    persistAuthToken(session.token);
    if (session.projectId) {
      localStorage.setItem('projectId', session.projectId);
    }
    const displayName =
      `${session.firstName || ''} ${session.lastName || ''}`.trim() ||
      session.username ||
      session.email;
    const user = { ...session, name: displayName, avatar: session.imageUrl || null };
    localStorage.setItem('anticeil_current_user', JSON.stringify(user));
    window.dispatchEvent(new Event('storage'));
    toast.success(t('Berhasil masuk!'));
    onSuccess?.(session);
    onClose?.();
  };

  const authMutation = useMutation({
    mutationFn: runAuthAction,
    onSuccess: ({ kind, data }) => {
      switch (kind) {
        case 'signin':
          finishLogin(data);
          break;
        case 'signup':
          if (data?.requiresEmailVerification) {
            setPendingEmail(data.email || email);
            setMode('verify-notice');
          } else {
            finishLogin(data);
          }
          break;
        case 'forgot':
          setNotice(t('Jika email terdaftar, tautan reset password sudah dikirim ke inbox Anda.'));
          break;
        case 'reset':
          removeUrlParam('reset_password');
          setNotice(t('Password berhasil diubah. Silakan masuk.'));
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
          break;
        case 'resend':
          setNotice(
            t('Jika email terdaftar dan belum dikonfirmasi, tautan verifikasi telah dikirim.')
          );
          break;
      }
    },
    onError: (err: any) => {
      if (err?.code === 'EMAIL_NOT_VERIFIED') {
        setPendingEmail(email);
        setMode('verify-notice');
      } else {
        setError(err?.message || t('Terjadi kesalahan. Coba lagi.'));
      }
    },
    onSettled: () => setTurnstileResetKey((key) => key + 1),
  });

  const loading = authMutation.isPending;
  const strength = getPasswordStrength(password);
  const strengthMeta = PASSWORD_STRENGTH_META[strength];

  const switchMode = (next: EmailAuthMode) => {
    if (isEmailOnlyAuth && next === 'signup') return;
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (mode !== 'reset' && !email.includes('@')) {
      setError(t('Masukkan email yang valid.'));
      return;
    }

    if ((mode === 'signup' || mode === 'reset') && getPasswordStrength(password) === 'weak') {
      setError(
        t('Password terlalu lemah. Gunakan minimal 8 karakter dengan campuran huruf, angka, atau simbol.')
      );
      return;
    }

    if (mode === 'signin' && password.length < 6) {
      setError(t('Password minimal 6 karakter.'));
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setError(t('Konfirmasi password tidak cocok.'));
      return;
    }

    if (TURNSTILE_ENABLED && !turnstileToken) {
      setError(t('Selesaikan verifikasi anti-bot terlebih dahulu.'));
      return;
    }

    if (mode === 'signin') {
      authMutation.mutate({ kind: 'signin', email, password, turnstileToken });
    } else if (mode === 'signup') {
      authMutation.mutate({
        kind: 'signup',
        email,
        password,
        firstName,
        lastName,
        turnstileToken,
      });
    } else if (mode === 'forgot') {
      authMutation.mutate({ kind: 'forgot', email, turnstileToken });
    } else if (mode === 'reset') {
      authMutation.mutate({ kind: 'reset', token: resetToken, password, turnstileToken });
    }
  };

  const handleResendVerification = () => {
    if (!pendingEmail) return;
    if (TURNSTILE_ENABLED && !turnstileToken) {
      setError(t('Selesaikan verifikasi anti-bot terlebih dahulu.'));
      return;
    }
    setError(null);
    setNotice(null);
    authMutation.mutate({ kind: 'resend', email: pendingEmail, turnstileToken });
  };

  if (mode === 'verify-notice') {
    return (
      <div className="w-full space-y-3 text-center animate-in fade-in duration-200">
        <div className="mx-auto size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <MailCheck className="size-6 text-primary" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold text-foreground">{t('Cek email Anda')}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Kami mengirim tautan konfirmasi ke {{email}}. Klik tautan tersebut untuk mengaktifkan akun.', {
              email: pendingEmail || email,
            })}
          </p>
        </div>

        {notice && (
          <p className="text-xs text-success-text bg-success/10 border border-success/20 rounded-lg px-3 py-2">
            {notice}
          </p>
        )}
        {error && (
          <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileResetKey} />

        <Button
          type="button"
          variant="outline"
          size="sm"
          loading={loading}
          onClick={handleResendVerification}
          className="w-full"
        >
          {t('Kirim ulang email verifikasi')}
        </Button>

        <Button
          type="button"
          variant="link"
          size="xs"
          onClick={() => switchMode('signin')}
          className="w-full text-muted-foreground hover:text-foreground"
        >
          {t('Kembali ke halaman masuk')}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-2.5 text-left animate-in fade-in duration-200">
      {mode === 'signup' && (
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <User className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              thin
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder={t('Nama depan')}
              autoComplete="given-name"
              className="pl-8"
            />
          </div>
          <Input
            thin
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder={t('Nama belakang')}
            autoComplete="family-name"
          />
        </div>
      )}

      {mode !== 'reset' && (
        <div className="relative">
          <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <Input
            thin
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t('Email')}
            autoComplete="email"
            className="pl-8"
          />
        </div>
      )}

      {mode !== 'forgot' && (
        <div className="relative">
          <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <Input
            thin
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === 'reset' ? t('Password baru') : t('Password')}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            className="pl-8"
          />
        </div>
      )}

      {(mode === 'signup' || mode === 'reset') && (
        <div className="relative">
          <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <Input
            thin
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder={t('Konfirmasi password')}
            autoComplete="new-password"
            className="pl-8"
          />
        </div>
      )}

      {(mode === 'signup' || mode === 'reset') && password !== '' && (
        <div className="space-y-1">
          <div className="grid grid-cols-3 gap-1">
            {[1, 2, 3].map((level) => (
              <span
                key={level}
                className={cn(
                  'h-1 rounded-full transition-colors',
                  level <= strengthMeta.bars ? strengthMeta.barClass : 'bg-muted'
                )}
              />
            ))}
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-2xs text-muted-foreground">
              {t('Minimal 8 karakter, campur huruf, angka, atau simbol.')}
            </p>
            <p className={cn('text-2xs font-semibold shrink-0', strengthMeta.textClass)}>
              {t(strengthMeta.label)}
            </p>
          </div>
        </div>
      )}

      {error && (
        <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      {notice && (
        <p className="text-xs text-success-text bg-success/10 border border-success/20 rounded-lg px-3 py-2">
          {notice}
        </p>
      )}

      <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileResetKey} />

      <Button
        type="submit"
        loading={loading}
        className="w-full text-xs font-semibold"
      >
        {mode === 'signin' && t('Masuk')}
        {mode === 'signup' && t('Daftar akun')}
        {mode === 'forgot' && t('Kirim tautan reset password')}
        {mode === 'reset' && t('Simpan password baru')}
      </Button>

      <div className="flex items-center justify-between pt-0.5">
        {mode === 'signin' && (
          <>
            {!isEmailOnlyAuth ? (
              <Button
                type="button"
                variant="link"
                size="xs"
                className="px-0 text-muted-foreground hover:text-foreground"
                onClick={() => switchMode('signup')}
              >
                {t('Belum punya akun? Daftar')}
              </Button>
            ) : (
              <span />
            )}
            <Button
              type="button"
              variant="link"
              size="xs"
              className="px-0 text-muted-foreground hover:text-foreground"
              onClick={() => switchMode('forgot')}
            >
              {t('Lupa password?')}
            </Button>
          </>
        )}

        {mode === 'signup' && (
          <Button
            type="button"
            variant="link"
            size="xs"
            className="px-0 text-muted-foreground hover:text-foreground"
            onClick={() => switchMode('signin')}
          >
            {t('Sudah punya akun? Masuk')}
          </Button>
        )}

        {(mode === 'forgot' || mode === 'reset') && (
          <Button
            type="button"
            variant="link"
            size="xs"
            className="px-0 text-muted-foreground hover:text-foreground"
            onClick={() => switchMode('signin')}
          >
            <ArrowLeft />
            {t('Kembali ke halaman masuk')}
          </Button>
        )}
      </div>
    </form>
  );
}
