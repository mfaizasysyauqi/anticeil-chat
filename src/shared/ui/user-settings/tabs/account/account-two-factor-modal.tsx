import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  securityApi,
  type TwoFactorStatus,
  type TwoFactorSetupData,
} from '@/shared/api/user-settings/security-api';
import { TwoFactorEnabledView } from '@/shared/ui/user-settings/tabs/account/two-factor-enabled-view.tsx';
import { TwoFactorInitialView } from '@/shared/ui/user-settings/tabs/account/two-factor-initial-view.tsx';
import { TwoFactorSetupView } from '@/shared/ui/user-settings/tabs/account/two-factor-setup-view.tsx';
import { TwoFactorBackupCodesView } from '@/shared/ui/user-settings/tabs/account/two-factor-backup-codes-view.tsx';

export interface AccountTwoFactorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userEmail?: string;
  onStatusChange?: (isEnabled: boolean) => void;
}

export function AccountTwoFactorModal({
  open,
  onOpenChange,
  userEmail = 'user@anticeil.com',
  onStatusChange,
}: AccountTwoFactorModalProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<TwoFactorStatus>({
    isEnabled: false,
    enabledAt: null,
    hasBackupCodes: false,
    backupCodesRemaining: 0,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [setupData, setSetupData] = useState<TwoFactorSetupData | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [step, setStep] = useState<'initial' | 'setup' | 'backup_codes' | 'view_backup'>('initial');

  const loadStatus = async () => {
    setIsLoading(true);
    try {
      const s = await securityApi.getTwoFactorStatus();
      setStatus(s);
      onStatusChange?.(s.isEnabled);
    } catch {
      toast.error(t('Gagal memuat status 2FA'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadStatus();
      setStep('initial');
      setVerificationCode('');
      setSetupData(null);
    }
  }, [open]);

  const handleStartSetup = async () => {
    setIsLoading(true);
    try {
      const data = await securityApi.setupTwoFactor(userEmail);
      setSetupData(data);
      setStep('setup');
    } catch {
      toast.error(t('Gagal memulai konfigurasi 2FA'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupData) return;
    if (verificationCode.trim().length !== 6) {
      toast.error(t('Masukkan 6 digit kode dari aplikasi autentikator Anda'));
      return;
    }

    setIsVerifying(true);
    try {
      const res = await securityApi.enableTwoFactor(setupData.secret, verificationCode.trim());
      setBackupCodes(res.backupCodes);
      setStatus({
        isEnabled: true,
        enabledAt: new Date().toISOString(),
        hasBackupCodes: true,
        backupCodesRemaining: res.backupCodes.length,
      });
      onStatusChange?.(true);
      setStep('backup_codes');
      toast.success(t('Autentikasi 2 Faktor (2FA) berhasil diaktifkan!'));
    } catch (err: any) {
      toast.error(err.message || t('Kode verifikasi tidak valid, silakan coba lagi'));
    } finally {
      setIsVerifying(false);
    }
  };

  const handleDisable2FA = async () => {
    if (
      !confirm(
        t(
          'Apakah Anda yakin ingin menonaktifkan Autentikasi 2 Faktor? Keamanan akun Anda akan berkurang.',
        ),
      )
    ) {
      return;
    }

    const code = window.prompt(
      t(
        'Masukkan kode 6 digit dari aplikasi authenticator (atau kode cadangan) untuk menonaktifkan 2FA:',
      ),
    );
    if (!code || !code.trim()) {
      return;
    }

    setIsLoading(true);
    try {
      await securityApi.disableTwoFactor(code.trim());
      setStatus({
        isEnabled: false,
        enabledAt: null,
        hasBackupCodes: false,
        backupCodesRemaining: 0,
      });
      onStatusChange?.(false);
      setStep('initial');
      toast.success(t('2FA berhasil dinonaktifkan.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menonaktifkan 2FA'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleViewBackupCodes = async () => {
    setIsLoading(true);
    try {
      const codes = await securityApi.getBackupCodes();
      setBackupCodes(codes);
      setStep('view_backup');
    } catch {
      toast.error(t('Gagal memuat kode cadangan'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegenerateCodes = async () => {
    if (
      !confirm(
        t('Apakah Anda yakin ingin membuat ulang kode cadangan? Kode cadangan lama tidak akan berlaku lagi.'),
      )
    ) {
      return;
    }

    const code = window.prompt(
      t('Masukkan kode 6 digit dari aplikasi authenticator untuk membuat ulang kode cadangan:'),
    );
    if (!code || !code.trim()) {
      return;
    }

    setIsLoading(true);
    try {
      const newCodes = await securityApi.regenerateBackupCodes(code.trim());
      setBackupCodes(newCodes);
      toast.success(t('Kode cadangan baru berhasil dibuat.'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal membuat ulang kode cadangan'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopySecret = () => {
    if (setupData?.secret) {
      navigator.clipboard.writeText(setupData.secret);
      setCopiedSecret(true);
      toast.success(t('Kunci rahasia 2FA disalin ke clipboard'));
      setTimeout(() => setCopiedSecret(false), 2000);
    }
  };

  const handleCopyBackupCodes = () => {
    if (backupCodes.length > 0) {
      navigator.clipboard.writeText(backupCodes.join('\n'));
      setCopiedCodes(true);
      toast.success(t('Semua kode cadangan disalin'));
      setTimeout(() => setCopiedCodes(false), 2000);
    }
  };

  const handleDownloadBackupCodes = () => {
    if (backupCodes.length === 0) return;
    const text = `KODE CADANGAN 2FA ANTICEIL\nAkun: ${userEmail}\nTanggal: ${new Date().toLocaleString()}\n\nSimpan kode ini di tempat yang aman. Setiap kode hanya dapat digunakan satu kali:\n\n${backupCodes.join('\n')}\n`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `anticeil-backup-codes-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t('File kode cadangan berhasil diunduh'));
  };

  const handleDone = () => {
    setStep('initial');
    if (step === 'backup_codes') onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader className="space-y-1.5 text-left">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary/10 border border-primary/20 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <DialogTitle className="text-base font-bold text-foreground">
              {t('Autentikasi Dua Faktor (2FA)')}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'Lindungi akun Anticeil Anda dengan lapisan keamanan tambahan menggunakan aplikasi seperti Google Authenticator, Authy, atau 1Password.',
            )}
          </DialogDescription>
        </DialogHeader>

        {status.isEnabled && step === 'initial' && (
          <TwoFactorEnabledView
            status={status}
            isLoading={isLoading}
            onViewBackupCodes={handleViewBackupCodes}
            onDisable={handleDisable2FA}
          />
        )}

        {!status.isEnabled && step === 'initial' && (
          <TwoFactorInitialView isLoading={isLoading} onStartSetup={handleStartSetup} />
        )}

        {step === 'setup' && setupData && (
          <TwoFactorSetupView
            setupData={setupData}
            verificationCode={verificationCode}
            setVerificationCode={setVerificationCode}
            isVerifying={isVerifying}
            copiedSecret={copiedSecret}
            onVerify={handleVerify}
            onCopySecret={handleCopySecret}
            onCancel={() => setStep('initial')}
          />
        )}

        {(step === 'backup_codes' || step === 'view_backup') && (
          <TwoFactorBackupCodesView
            step={step}
            backupCodes={backupCodes}
            copiedCodes={copiedCodes}
            onCopyCodes={handleCopyBackupCodes}
            onDownloadCodes={handleDownloadBackupCodes}
            onRegenerateCodes={handleRegenerateCodes}
            onDone={handleDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
