import { Key, QrCode } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

interface TwoFactorInitialViewProps {
  isLoading: boolean;
  onStartSetup: () => void;
}

export function TwoFactorInitialView({ isLoading, onStartSetup }: TwoFactorInitialViewProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-4 pt-2">
      <div className="p-4 rounded-xl border border-border bg-card space-y-3">
        <div className="flex items-start gap-3">
          <QrCode className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-xs font-bold text-foreground">
              {t('Aplikasi Autentikator')}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed">
              {t(
                'Gunakan aplikasi seperti Google Authenticator, Microsoft Authenticator, atau Authy di ponsel Anda untuk menghasilkan kode keamanan saat masuk.',
              )}
            </div>
          </div>
        </div>
      </div>

      <Button
        type="button"
        onClick={onStartSetup}
        disabled={isLoading}
        className="w-full h-10 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
      >
        <Key className="w-4 h-4 mr-2" />
        {t('Mulai Atur 2FA Sekarang')}
      </Button>
    </div>
  );
}
