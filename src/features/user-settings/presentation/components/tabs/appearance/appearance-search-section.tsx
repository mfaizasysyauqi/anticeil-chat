import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { AppearanceSettings } from '@/features/user-settings/data/datasources/user-settings-api';

export interface AppearanceSearchSectionProps {
  dmSearchScope: 'single' | 'all';
  setDmSearchScope: (v: 'single' | 'all') => void;
  persistAppearance: (partial: Partial<AppearanceSettings>) => void;
}

export function AppearanceSearchSection({
  dmSearchScope,
  setDmSearchScope,
  persistAppearance,
}: AppearanceSearchSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="appearance-search" className="scroll-mt-6 space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Search')}</h2>
      </div>

      <div className="space-y-3">
        <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('By default, searching in DMs...')}
        </div>
        <div className="space-y-2">
          {[
            { id: 'single', title: 'Searches only in the selected DM' },
            { id: 'all', title: 'Searches across all my DMs' },
          ].map((sc) => {
            const isSelected = dmSearchScope === sc.id;
            return (
              <div
                key={sc.id}
                onClick={() => {
                  setDmSearchScope(sc.id as any);
                  persistAppearance({ dmSearchScope: sc.id as any });
                }}
                className={cn(
                  'flex items-center gap-3 p-3.5 rounded-xl border transition-all cursor-pointer',
                  isSelected
                    ? 'bg-primary/5 border-primary'
                    : 'bg-card border-border/70 hover:bg-muted/30',
                )}
              >
                <div
                  className={cn(
                    'size-4 rounded-full border-2 flex items-center justify-center transition-all',
                    isSelected ? 'border-primary' : 'border-muted-foreground/50',
                  )}
                >
                  {isSelected && <div className="size-2 rounded-full bg-primary" />}
                </div>
                <span className="text-xs font-semibold text-foreground">{t(sc.title)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
