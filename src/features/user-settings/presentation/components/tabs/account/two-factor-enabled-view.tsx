import { Key } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { TwoFactorStatus } from '@/features/user-settings/data/datasources/security-api';

interface TwoFactorEnabledViewProps {
  status: TwoFactorStatus;
  isLoading: boolean;
  onViewBackupCodes: () => void;
  onDisable: () => void;
}

export function TwoFactorEnabledView({
  status,
  isLoading,
  onViewBackupCodes,
  onDisable,
}: TwoFactorEnabledViewProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 pt-2">
      <div className="p-4 rounded-xl border border-success/30 bg-success/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="size-2.5 rounded-full bg-success animate-pulse" />
          <div>
            <div className="text-xs font-bold text-success-text">
              {t('2FA Sedang Aktif')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Akun Anda dilindungi dengan kode verifikasi 6 digit.')}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Button
          type="button"
          variant="outline"
          onClick={onViewBackupCodes}
          className="w-full justify-between h-10 text-xs font-semibold cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-primary" />
            <span>{t('Lihat Kode Cadangan (Backup Codes)')}</span>
          </div>
          <span className="text-2xs text-muted-foreground">
            {status.backupCodesRemaining} {t('tersedia')}
          </span>
        </Button>

        <Button
          type="button"
          variant="destructive"
          onClick={onDisable}
          disabled={isLoading}
          className="w-full h-10 text-xs font-bold bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground cursor-pointer shadow-xs"
        >
          {t('Nonaktifkan Autentikasi 2 Faktor')}
        </Button>
      </div>
    </div>
  );
}
