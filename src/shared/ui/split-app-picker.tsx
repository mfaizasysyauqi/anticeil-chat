import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { AppLogo } from '@/shared/ui/app-logo';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';

export interface SplitAppPickerProps {
  apps: VoiceAppDefinition[];
  excludeAppId?: string;
  onSelect: (app: VoiceAppDefinition) => void;
  onClose: () => void;
}

export function SplitAppPicker({
  apps,
  excludeAppId,
  onSelect,
  onClose,
}: SplitAppPickerProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');

  const selectableApps = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return apps.filter((app) => {
      if (app.id === excludeAppId) return false;
      if (app.voiceOnly && !app.supportsStandalone) return false;
      if (!normalizedQuery) return true;
      return (
        app.title.toLowerCase().includes(normalizedQuery) ||
        app.tagline.toLowerCase().includes(normalizedQuery) ||
        app.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [apps, excludeAppId, query]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-background">
      <div className="h-12 shrink-0 px-3 flex items-center justify-between border-b border-sidebar-border">
        <span className="text-sm font-bold text-foreground">{t('Pilih Aplikasi Kedua')}</span>
        <button
          type="button"
          onClick={onClose}
          className="size-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
          aria-label={t('Tutup Panel')}
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="p-3 shrink-0">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Cari aplikasi...')}
            className="h-8 w-full rounded-lg border border-border bg-muted/40 pl-8 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/60"
          />
        </div>
      </div>

      <ScrollArea className="flex-1 min-h-0">
        <div className="px-2 pb-3 space-y-0.5">
          {selectableApps.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              {t('Tidak ada aplikasi ditemukan')}
            </p>
          ) : (
            selectableApps.map((app) => {
              const AppIcon = resolveValidAppIcon(app);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onSelect(app)}
                  className="w-full flex items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-muted transition-colors cursor-pointer"
                >
                  <AppLogo
                    icon={AppIcon}
                    logoUrl={app.logoUrl}
                    title={app.title}
                    iconColor={app.iconColor}
                    className="size-8 rounded-lg"
                    paddingClassName={app.logoUrl ? 'p-0' : 'p-1.5'}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-foreground">
                      {app.title}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {app.tagline}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {app.category}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
