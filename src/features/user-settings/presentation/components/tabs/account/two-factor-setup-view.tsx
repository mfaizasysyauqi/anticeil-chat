import type { FormEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import type { TwoFactorSetupData } from '@/features/user-settings/data/datasources/security-api';

interface TwoFactorSetupViewProps {
  setupData: TwoFactorSetupData;
  verificationCode: string;
  setVerificationCode: (value: string) => void;
  isVerifying: boolean;
  copiedSecret: boolean;
  onVerify: (e: FormEvent) => void;
  onCopySecret: () => void;
  onCancel: () => void;
}

export function TwoFactorSetupView({
  setupData,
  verificationCode,
  setVerificationCode,
  isVerifying,
  copiedSecret,
  onVerify,
  onCopySecret,
  onCancel,
}: TwoFactorSetupViewProps) {
  const { t } = useTranslation();

  return (
    <form onSubmit={onVerify} className="space-y-4 pt-2">
      <div className="space-y-2">
        <span className="text-xs font-bold text-foreground">
          1. {t('Pindai Kode QR ini dengan Aplikasi Autentikator Anda')}
        </span>
        <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border border-border bg-card">
          <div className="p-2 rounded-lg bg-qr-bg border border-border shadow-xs shrink-0">
            <img
              src={setupData.qrCodeUrl}
              alt="2FA QR Code"
              className="size-36 object-contain"
            />
          </div>

          <div className="space-y-2 flex-1 min-w-0">
            <div className="text-2xs text-muted-foreground">
              {t('Atau masukkan kunci rahasia berikut secara manual:')}
            </div>
            <div className="flex items-center gap-1.5 p-2 rounded-lg bg-muted/60 border border-border">
              <code className="text-xs font-mono font-bold text-primary truncate flex-1">
                {setupData.secret}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={onCopySecret}
                className="size-7 shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
                title={t('Salin Kunci')}
              >
                {copiedSecret ? <Check className="w-3.5 h-3.5 text-success-text" /> : <Copy className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-bold text-foreground">
          2. {t('Masukkan 6 Digit Kode dari Aplikasi')}
        </label>
        <div className="flex items-center gap-2">
          <Input
            type="text"
            maxLength={6}
            placeholder="000000"
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="h-10 text-center font-mono text-base tracking-[0.3em] font-bold bg-muted/30 border-border text-foreground"
            autoFocus
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
        >
          {t('Batal')}
        </Button>
        <Button
          type="submit"
          disabled={isVerifying || verificationCode.length !== 6}
          className="h-9 px-4 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
        >
          {isVerifying ? t('Memverifikasi...') : t('Aktifkan 2FA')}
        </Button>
      </div>
    </form>
  );
}
