import { AlertTriangle, Check, Copy, Download, RefreshCw } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

interface TwoFactorBackupCodesViewProps {
  step: 'backup_codes' | 'view_backup';
  backupCodes: string[];
  copiedCodes: boolean;
  onCopyCodes: () => void;
  onDownloadCodes: () => void;
  onRegenerateCodes: () => void;
  onDone: () => void;
}

export function TwoFactorBackupCodesView({
  step,
  backupCodes,
  copiedCodes,
  onCopyCodes,
  onDownloadCodes,
  onRegenerateCodes,
  onDone,
}: TwoFactorBackupCodesViewProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 pt-2">
      <div className="p-3.5 rounded-xl border border-warning/30 bg-warning/10 flex items-start gap-2.5 text-xs text-warning-text">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-warning-text" />
        <div className="leading-relaxed">
          <span className="font-bold">{t('Simpan Kode Cadangan Ini!')}</span>{' '}
          {t('Jika Anda kehilangan akses ke ponsel atau aplikasi autentikator, kode ini adalah satu-satunya cara untuk memulihkan akun.')}
        </div>
      </div>

      <div className="p-4 rounded-xl border border-border bg-card">
        <div className="grid grid-cols-2 gap-2 text-center">
          {backupCodes.map((code, idx) => (
            <div
              key={idx}
              className="p-2 rounded-lg bg-muted/40 border border-border/60 font-mono font-bold text-xs text-foreground tracking-wider select-all"
            >
              {code}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCopyCodes}
          className="flex-1 h-9 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          {copiedCodes ? <Check className="w-3.5 h-3.5 text-success-text" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedCodes ? t('Disalin!') : t('Salin Semua')}</span>
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDownloadCodes}
          className="flex-1 h-9 text-xs font-semibold gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('Unduh (.txt)')}</span>
        </Button>
      </div>

      {step === 'view_backup' && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRegenerateCodes}
          className="w-full text-xs text-muted-foreground hover:text-foreground gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('Buat Ulang Kode Cadangan Baru')}</span>
        </Button>
      )}

      <Button
        type="button"
        onClick={onDone}
        className="w-full h-9 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
      >
        {t('Selesai')}
      </Button>
    </div>
  );
}
