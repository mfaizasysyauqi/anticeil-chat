import { AtSign, LogOut } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { UserSettingsModalProps } from '@/features/user-settings/domain/entities/index';

interface UserSettingsFooterActionProps {
  currentUser: UserSettingsModalProps['currentUser'];
  onOpenChange: (open: boolean) => void;
  onLogout: () => void;
  onGoogleSignIn: () => void;
}

export function UserSettingsFooterAction({
  currentUser,
  onOpenChange,
  onLogout,
  onGoogleSignIn,
}: UserSettingsFooterActionProps) {
  const { t } = useTranslation();
  return (
        currentUser ? (
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              onLogout();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('Log Out')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              onOpenChange(false);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('anticeil_open_auth_dialog'));
              } else if (onGoogleSignIn) {
                onGoogleSignIn();
              }
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer text-left"
          >
            <AtSign className="w-4 h-4" />
            <span>{t('Login')}</span>
          </button>
        )
  );
}
