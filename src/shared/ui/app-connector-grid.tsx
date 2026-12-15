import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { PlatformLogo } from '@/shared/ui/platform-logo';

export interface AppConnectorEntry {
  id: string;
  name: string;
  subtitle: string;
  connected: boolean;
  busy?: boolean;
  actionLabel: string;
}

export interface AppConnectorGridProps {
  entries: AppConnectorEntry[];
  onAction: (appId: string) => void;
}

export function AppConnectorGrid({ entries, onAction }: AppConnectorGridProps) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {entries.map((app) => (
        <div
          key={app.id}
          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="size-9 rounded-md border border-border bg-muted/40 flex items-center justify-center shrink-0">
              <PlatformLogo platformId={app.id} className="size-4" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground truncate">{app.name}</span>
                {app.connected && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-1.5 py-0.5 text-xss font-medium text-success-text">
                    <span className="size-1.5 rounded-full bg-success" />
                    {t('Aktif')}
                  </span>
                )}
              </div>
              <p className="text-2xs text-muted-foreground line-clamp-1">{app.subtitle}</p>
            </div>
          </div>

          <Button
            type="button"
            size="sm"
            variant={app.connected ? 'outline' : 'default'}
            disabled={app.busy}
            onClick={() => onAction(app.id)}
            className="h-7 px-3 text-2xs shrink-0 cursor-pointer"
          >
            {app.actionLabel}
          </Button>
        </div>
      ))}
    </div>
  );
}
