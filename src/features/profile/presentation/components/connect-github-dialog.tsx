import { X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { PlatformLogo } from '@/features/user-settings/presentation/components/platform-logo';
import type { UserConnectionItem } from '@/features/user-settings/data/datasources/games-apps-api';

export interface ConnectGithubDialogProps {
  open: boolean;
  onClose: () => void;
  userConnections: UserConnectionItem[];
  isConnecting: boolean;
  onConnect: () => void | Promise<void>;
  onDisconnect: () => void | Promise<void>;
}

export function ConnectGithubDialog({
  open,
  onClose,
  userConnections,
  isConnecting,
  onConnect,
  onDisconnect,
}: ConnectGithubDialogProps) {
  const { t } = useTranslation();
  if (!open) return null;
  const connectedGithub = userConnections.find((c) => c.platformId === 'github');

  return (
    <div className="fixed inset-0 z-[80] bg-backdrop backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-card border border-border/80 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl animate-in zoom-in-95">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-lg bg-muted/70 border border-border/60 flex items-center justify-center">
              <PlatformLogo platformId="github" className="w-5 h-5 text-foreground" />
            </div>
            <span className="text-sm font-bold text-foreground">
              {t('Hubungkan GitHub')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {connectedGithub ? (
          <div className="p-3 rounded-xl border border-success/30 bg-success/10 space-y-1">
            <div className="text-xs font-semibold text-success-text">
              {t('Akun GitHub terhubung via OAuth')}
            </div>
            <div className="text-xs text-foreground font-medium">
              @{connectedGithub.accountName}
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Hubungkan akun GitHub Anda secara resmi menggunakan GitHub OAuth untuk memverifikasi profil dan repositori Anda.')}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            size="sm"
            variant="tealSecondary"
            onClick={onClose}
            className="h-8 text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          {connectedGithub ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={isConnecting}
              onClick={onDisconnect}
              className="h-8 text-xs font-bold cursor-pointer"
            >
              {isConnecting ? t('Memproses...') : t('Putuskan')}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="teal"
              disabled={isConnecting}
              onClick={onConnect}
              className="h-8 text-xs font-bold gap-1.5 cursor-pointer"
            >
              <PlatformLogo platformId="github" className="w-3.5 h-3.5 text-current" />
              {isConnecting ? t('Menyambung...') : t('Login via GitHub OAuth')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
