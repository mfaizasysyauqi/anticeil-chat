import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

export interface AccountDangerZoneProps {
  onDisableAccount: () => void;
  onDeleteAccount: () => void;
}

export function AccountDangerZone({
  onDisableAccount,
  onDeleteAccount,
}: AccountDangerZoneProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-3 pt-2">
      <div className="rounded-xl border border-destructive/20 bg-destructive/5 divide-y divide-destructive/10 overflow-hidden shadow-xs">
        {/* Disable account */}
        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-foreground">
              {t('Disable your account')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Temporarily disable your account.')}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onDisableAccount}
            className="h-8 text-xs font-semibold border border-border/80 cursor-pointer"
          >
            {t('Disable Account')}
          </Button>
        </div>

        {/* Delete account */}
        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-destructive">
              {t('Close your account')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Permanently close your account.')}
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={onDeleteAccount}
            className="h-8 text-xs font-semibold bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground shadow-xs cursor-pointer"
          >
            {t('Delete Account')}
          </Button>
        </div>
      </div>
    </div>
  );
}
