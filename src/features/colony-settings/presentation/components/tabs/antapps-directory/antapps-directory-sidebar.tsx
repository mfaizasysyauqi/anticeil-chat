import { Compass, Grid, Sparkles, Bot, Rocket, ExternalLink } from 'lucide-react';
import { SettingsBadge, SettingsButton } from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';

interface AntAppsDirectorySidebarProps {
  activeNav: AntAppsDirectoryNav;
  onSelectNav: (nav: AntAppsDirectoryNav) => void;
  installedAntAppsCount: number;
  onNavigateSection?: (section: string) => void;
  onNavigateToApps?: () => void;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AntAppsDirectorySidebar({
  activeNav,
  onSelectNav,
  installedAntAppsCount,
  onNavigateSection,
  onNavigateToApps,
  onClose,
  t,
}: AntAppsDirectorySidebarProps) {
  return (
    <div className="w-full lg:w-60 shrink-0 bg-transparent border-b lg:border-b-0 lg:border-r border-border p-4 flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center gap-2 px-2 py-1">
          <Compass className="size-5 text-primary" />
          <h2 className="text-base font-bold tracking-tight text-foreground">
            {t('AntApps Directory')}
          </h2>
        </div>

        <nav className="space-y-1">
          {/* Apps Catalog */}
          <button
            type="button"
            onClick={() => onSelectNav('apps')}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
              activeNav === 'apps'
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
            )}
          >
            <div className="flex items-center gap-3">
              <Grid className="size-4 shrink-0" />
              <span>{t('Browse Directory')}</span>
            </div>
          </button>

          {/* Installed Bots & Apps */}
          <button
            type="button"
            onClick={() => onSelectNav('installed')}
            className={cn(
              'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
              activeNav === 'installed'
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
            )}
          >
            <div className="flex items-center gap-3">
              <Bot className="size-4 shrink-0" />
              <span>{t('Installed Apps')}</span>
            </div>
            <SettingsBadge
              tone={activeNav === 'installed' ? 'primary' : 'default'}
            >
              {installedAntAppsCount}
            </SettingsBadge>
          </button>

          {/* Servers */}
          <button
            type="button"
            onClick={() => onSelectNav('servers')}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
              activeNav === 'servers'
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
            )}
          >
            <Compass className="size-4 shrink-0" />
            <span>{t('Colonies')}</span>
          </button>

          {/* Quests */}
          <button
            type="button"
            onClick={() => onSelectNav('quests')}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer text-left bg-transparent',
              activeNav === 'quests'
                ? 'border-primary text-primary font-bold'
                : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground'
            )}
          >
            <Sparkles className="size-4 shrink-0" />
            <span>{t('Quests')}</span>
          </button>
        </nav>
      </div>

      {/* Back to Integrations shortcut */}
      {onNavigateSection && (
        <div className="pt-4 border-t border-border">
          <button
            type="button"
            onClick={() => onNavigateSection('integrations')}
            className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors cursor-pointer mb-2"
          >
            <span>← {t('Back to Integrations')}</span>
          </button>
        </div>
      )}

      {/* Shortcut to Aplikasi */}
      {onNavigateToApps && (
        <div className="pt-2 border-t border-border">
          <SettingsButton
            variant="primary"
            size="default"
            onClick={() => {
              onClose?.();
              onNavigateToApps();
            }}
            className="w-full justify-between px-3"
          >
            <div className="flex items-center gap-2">
              <Rocket className="size-4 shrink-0" />
              <span>{t('Buka Aplikasi')}</span>
            </div>
            <ExternalLink className="size-3 shrink-0 opacity-70" />
          </SettingsButton>
        </div>
      )}
    </div>
  );
}

export type AntAppsDirectoryNav = 'apps' | 'installed' | 'servers' | 'quests';
