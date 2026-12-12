import { Lock, LogIn } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

interface UserSettingsAuthRequiredProps {
  onOpenChange: (open: boolean) => void;
  onGoogleSignIn: () => void;
}

export function UserSettingsAuthRequired({ onOpenChange, onGoogleSignIn }: UserSettingsAuthRequiredProps) {
  const { t } = useTranslation();
  return (
          <div className="flex flex-col items-center justify-center text-center py-20 px-4 space-y-4">
            <div className="size-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shadow-xs">
              <Lock className="w-8 h-8 stroke-[1.8]" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-base font-bold text-foreground">
                {t('Masuk Diperlukan')}
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('Fitur Pengaturan Pengguna hanya dapat diakses setelah Anda masuk ke Anticeil. Silakan masuk untuk mengelola profil, keamanan, dan preferensi akun Anda.')}
              </p>
            </div>
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false);
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
                } else if (onGoogleSignIn) {
                  onGoogleSignIn();
                }
              }}
              className="h-9 px-5 text-xs font-semibold cursor-pointer gap-2"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t('Masuk ke Anticeil')}</span>
            </Button>
          </div>
  );
}
