import { Plus, Search, Sliders, Hash, Trash2 } from 'lucide-react';
import {
  SettingsButton,
  SettingsBadge,
  SettingsEmptyState,
  SettingsListCard,
  SettingsListRow,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { AntApp } from '@/core/types';

interface IntegrationsAppsSectionProps {
  t: (key: string, params?: Record<string, any>) => string;
  installedAntApps: AntApp[];
  onNavigateSection?: (section: string) => void;
  onManageApp: (app: AntApp) => void;
  onRemoveApp: (appId: string, appName: string) => void;
}

export function IntegrationsAppsSection({
  t,
  installedAntApps,
  onNavigateSection,
  onManageApp,
  onRemoveApp,
}: IntegrationsAppsSectionProps) {
  return (
    <div className="space-y-4 pt-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground">{t('Bots and Apps')}</h3>
        {onNavigateSection && (
          <SettingsButton
            size="xs"
            variant="ghost"
            onClick={() => onNavigateSection('antapps-directory')}
            className="text-primary hover:text-primary"
          >
            <Plus className="size-3.5" />
            <span>{t('Add AntApps')}</span>
          </SettingsButton>
        )}
      </div>

      {installedAntApps.length === 0 ? (
        <SettingsEmptyState
          dashed={false}
          icon={<Search className="size-5 text-primary" />}
          title={t("You don't have any apps yet!")}
          description={
            <>
              {t('Visit the')}{' '}
              <button
                type="button"
                onClick={() => onNavigateSection?.('antapps-directory')}
                className="text-primary hover:underline font-semibold cursor-pointer"
              >
                {t('AntApps Directory')}
              </button>{' '}
              {t('to add apps to your colony')}
            </>
          }
        />
      ) : (
        <SettingsListCard>
          {installedAntApps.map((app) => {
            const isEnabled = app.enabled !== false;
            const scopeCount = app.allowedChannels?.length || 0;
            return (
              <SettingsListRow
                key={app.id}
                interactive
                className="flex-col sm:flex-row sm:items-center items-start gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="size-10 rounded-xl border border-border bg-transparent flex items-center justify-center text-lg shrink-0">
                    {app.icon || '🤖'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-foreground truncate">{app.name}</span>
                      {app.verified && (
                        <span className="text-primary text-xs font-bold" title={t('Bot Terverifikasi')}>
                          ✓
                        </span>
                      )}
                      <SettingsBadge className="rounded-sm py-0">{app.category}</SettingsBadge>
                      <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                        <span className={cn('size-1.5 rounded-full', isEnabled ? 'bg-success' : 'bg-muted-foreground')} />
                        {isEnabled ? t('Active') : t('Disabled')}
                      </SettingsBadge>
                      <span className="inline-flex items-center gap-1 text-xss text-muted-foreground">
                        <Hash className="size-3" />
                        {scopeCount === 0
                          ? t('All Channels')
                          : t('{{count}} saluran', { count: scopeCount })}
                      </span>
                    </div>
                    <p className="text-2xs text-muted-foreground truncate max-w-md mt-0.5">
                      {app.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <SettingsButton
                    size="xs"
                    variant="outline"
                    onClick={() => onManageApp(app)}
                  >
                    <Sliders className="size-3.5" />
                    <span>{t('Manage')}</span>
                  </SettingsButton>
                  <SettingsButton
                    size="xs"
                    variant="destructive"
                    onClick={() => onRemoveApp(app.id, app.name)}
                  >
                    <Trash2 className="size-3.5" />
                    <span>{t('Remove')}</span>
                  </SettingsButton>
                </div>
              </SettingsListRow>
            );
          })}
        </SettingsListCard>
      )}
    </div>
  );
}
