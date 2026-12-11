import { Grid, Bot, Check, ChevronRight } from 'lucide-react';
import {
  SettingsBadge,
  SettingsCard,
  SettingsSearchInput,
} from '@/shared/ui/settings-ui';
import { cn } from '@/shared/utils/index';
import {
  DIRECTORY_CATEGORIES as CATEGORIES,
  type DirectoryAppItem,
} from '@/features/colony-settings/presentation/components/tabs/directory-apps-data';

interface AppDirectoryCatalogViewProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  filteredApps: DirectoryAppItem[];
  isAppInstalled: (appId: string) => boolean;
  onOpenManage: (app: DirectoryAppItem) => void;
  onSelectApp: (app: DirectoryAppItem) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AppDirectoryCatalogView({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
  filteredApps,
  isAppInstalled,
  onOpenManage,
  onSelectApp,
  t,
}: AppDirectoryCatalogViewProps) {
  return (
    <>
      {/* Top Category Tabs & Search Bar */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-md border-b border-border px-6 py-3.5 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto scrollbar-none">
          <Grid className="w-4 h-4 text-muted-foreground mr-1 shrink-0 hidden sm:block" />
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className={cn(
                'px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition-colors cursor-pointer shrink-0 bg-transparent',
                selectedCategory === cat
                  ? 'border-primary text-primary font-bold'
                  : 'border-border/70 text-muted-foreground hover:border-foreground/45 hover:text-foreground'
              )}
            >
              {t(cat)}
            </button>
          ))}
        </div>

        {/* Search bar */}
        <SettingsSearchInput
          value={searchQuery}
          onValueChange={onSearchQueryChange}
          placeholder={t('Search bots & apps...')}
          containerClassName="w-full md:w-64 shrink-0"
          className="h-8"
        />
      </div>

      {/* Hero Banner */}
      <SettingsCard tone="primary" padding="lg" className="mx-6 mt-6">
        <div className="max-w-xl space-y-2">
          <SettingsBadge tone="primary" className="font-bold">
            <Bot className="w-3 h-3" />
            <span>{t('EKOSISTEM BOT COLONY')}</span>
          </SettingsBadge>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground uppercase font-sans">
            {t('FIND THINGS TO DO TOGETHER')}
          </h1>
          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
            {t(
              'Bring the fun to your hangouts with apps for games, music, moderation, slash commands, and creative tools.'
            )}
          </p>
        </div>
      </SettingsCard>

      {/* Apps Section: Promoted Games / Grid */}
      <div className="p-6 space-y-8">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">
              {selectedCategory === 'Featured' ? t('Promoted Apps & Games') : t(selectedCategory)}
            </h3>
            <span className="text-xs text-muted-foreground">
              {filteredApps.length} {t('apps available')}
            </span>
          </div>

          {/* Grid of Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {filteredApps.length === 0 && (
              <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
                {t('Belum ada aplikasi di direktori. Aplikasi yang didaftarkan administrator akan muncul di sini.')}
              </div>
            )}
            {filteredApps.map((app) => {
              const installed = isAppInstalled(app.id);
              return (
                <SettingsCard
                  key={app.id}
                  interactive
                  padding="none"
                  onClick={() => {
                    if (installed) {
                      onOpenManage(app);
                    } else {
                      onSelectApp(app);
                    }
                  }}
                  className="group flex flex-col overflow-hidden"
                >
                  {/* Banner Image / Gradient */}
                  <div className="relative h-32 w-full overflow-hidden border-b border-border/60">
                    {app.bannerImage ? (
                      <img
                        src={app.bannerImage}
                        alt={app.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className={cn('w-full h-full bg-gradient-to-br', app.bannerGradient)} />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-background/60 via-transparent to-transparent" />
                  </div>

                  {/* App Content */}
                  <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <div
                          className={cn(
                            'w-7 h-7 rounded-lg flex items-center justify-center text-sm border border-border shrink-0',
                            app.iconBg
                          )}
                        >
                          {app.iconText}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold text-foreground block truncate group-hover:text-primary transition-colors">
                            {app.name}
                          </span>
                          <span className="text-xss text-muted-foreground truncate block">
                            {app.author}
                          </span>
                        </div>
                      </div>

                      <p className="text-2xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {t(app.description)}
                      </p>
                    </div>

                    {/* Action status button */}
                    <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                      <span className="text-xss font-semibold text-muted-foreground">
                        {t(app.category)}
                      </span>
                      {installed ? (
                        <SettingsBadge tone="success" className="rounded-md text-2xs">
                          <Check className="w-3 h-3" />
                          {t('Installed')}
                        </SettingsBadge>
                      ) : (
                        <span className="text-2xs font-semibold text-primary group-hover:underline flex items-center gap-0.5">
                          {t('View App')}
                          <ChevronRight className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  </div>
                </SettingsCard>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
