import { Bot, Plus, Terminal, Hash, Sliders, Trash2 } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import type { ColonyApp } from '@/features/chat/domain/entities/chat-types';

interface AppDirectoryInstalledViewProps {
  installedApps: ColonyApp[];
  onOpenManage: (app: ColonyApp) => void;
  onUninstall: (appId: string, appName: string) => void;
  onBrowseApps: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AppDirectoryInstalledView({
  installedApps,
  onOpenManage,
  onUninstall,
  onBrowseApps,
  t,
}: AppDirectoryInstalledViewProps) {
  return (
    <div className="p-6 space-y-6">
      <SettingsPageHeader
        className="border-b border-border pb-5"
        icon={<Bot className="w-5 h-5 text-primary" />}
        title={t('Installed Colony Apps & Bots')}
        badge={
          <SettingsBadge tone="primary" className="font-bold">
            {installedApps.length}
          </SettingsBadge>
        }
        description={t(
          'Kelola bot dan aplikasi yang aktif di colony ini, sesuaikan perizinan slash command, dan atur batasan saluran.'
        )}
        actions={
          <SettingsButton
            variant="primary"
            size="sm"
            onClick={onBrowseApps}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Add More Apps')}</span>
          </SettingsButton>
        }
      />

      {installedApps.length === 0 ? (
        <SettingsEmptyState
          className="py-16"
          icon={<Bot className="w-6 h-6" />}
          title={t('Belum Ada Aplikasi Terpasang')}
          description={t('Tingkatkan keseruan koloni Anda dengan menambahkan game, musik, atau auto-moderasi dari App Directory.')}
          action={
            <SettingsButton
              variant="primary"
              size="sm"
              onClick={onBrowseApps}
            >
              {t('Buka Direktori Aplikasi')}
            </SettingsButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {installedApps.map((app) => {
            const allowedChannelsCount = app.allowedChannels?.length || 0;
            const isEnabled = app.enabled !== false;
            return (
              <SettingsCard
                key={app.id}
                padding="md"
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-foreground/40"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-transparent border border-border flex items-center justify-center text-2xl shrink-0">
                    {app.icon || '🤖'}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground truncate">
                        {app.name}
                      </span>
                      {app.verified && (
                        <span className="text-primary text-xs font-bold" title={t('Verified Bot')}>
                          ✓
                        </span>
                      )}
                      <SettingsBadge tone="default" className="rounded-sm">
                        {t(app.category)}
                      </SettingsBadge>
                      <SettingsBadge tone={isEnabled ? 'success' : 'default'}>
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            isEnabled ? 'bg-success' : 'bg-muted-foreground'
                          )}
                        />
                        {isEnabled ? t('Active') : t('Disabled')}
                      </SettingsBadge>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-1 max-w-xl">
                      {t(app.description)}
                    </p>

                    {/* Slash Commands & Channel Scope pill */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {app.slashCommands && app.slashCommands.length > 0 && (
                        <div className="flex items-center gap-1 text-2xs text-primary font-mono">
                          <Terminal className="w-3 h-3 text-muted-foreground" />
                          <span>{app.slashCommands[0]}</span>
                          {app.slashCommands.length > 1 && (
                            <span className="text-xss text-muted-foreground">
                              {t('+{{count}} lainnya', { count: app.slashCommands.length - 1 })}
                            </span>
                          )}
                        </div>
                      )}

                      <span className="text-xss text-muted-foreground">•</span>

                      <div className="flex items-center gap-1 text-xss text-muted-foreground">
                        <Hash className="w-3 h-3" />
                        <span>
                          {allowedChannelsCount === 0
                            ? t('All Channels')
                            : `${allowedChannelsCount} ${t('channels')}`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  <SettingsButton
                    size="sm"
                    variant="outline"
                    onClick={() => onOpenManage(app)}
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{t('Manage & Permissions')}</span>
                  </SettingsButton>

                  <SettingsButton
                    size="icon"
                    variant="ghost"
                    onClick={() => onUninstall(app.id, app.name)}
                    className="hover:text-destructive hover:border-destructive/60"
                    title={t('Hapus dari Colony')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </div>
              </SettingsCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
