import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { availablePlatforms } from '@/features/user-settings/data/platforms';
import { PlatformLogo } from '@/features/user-settings/presentation/components/platform-logo';
import type { UserConnectionItem } from '@/features/user-settings/data/datasources/games-apps-api';

export interface ProfileConnectorsSectionProps {
  userConnections: UserConnectionItem[];
  onOpenConnectModal: (platform?: any) => void;
}

export function ProfileConnectorsSection({
  userConnections,
  onOpenConnectModal,
}: ProfileConnectorsSectionProps) {
  const { t } = useTranslation();

  return (
    <div className="p-4 rounded-xl border border-border/80 bg-card space-y-3 shadow-xs">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-foreground">
            {t('Konektor')}
          </span>
          <p className="text-2xs text-muted-foreground">
            {t('Hubungkan akun GitHub Anda yang terverifikasi.')}
          </p>
        </div>
        <Button
          size="sm"
          variant="tealSecondary"
          onClick={() => onOpenConnectModal()}
          className="text-xs h-7 px-3 font-semibold cursor-pointer"
        >
          + {t('Hubungkan')}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {availablePlatforms.slice(0, 10).map((p) => {
          const isConnected = userConnections.some((c) => c.platformId === p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenConnectModal(p)}
              className={cn(
                'size-9 rounded-xl flex items-center justify-center text-base border transition-all cursor-pointer relative group',
                isConnected
                  ? 'border-success bg-success/10'
                  : 'border-border/80 bg-secondary/60 hover:border-sidebar-primary hover:scale-105',
              )}
              title={isConnected ? t('{{name}} (Terhubung)', { name: p.name }) : t('Hubungkan {{name}}', { name: p.name })}
            >
              <PlatformLogo platformId={p.id} className="w-4 h-4" />
              {isConnected && (
                <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-status-online border border-card" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
