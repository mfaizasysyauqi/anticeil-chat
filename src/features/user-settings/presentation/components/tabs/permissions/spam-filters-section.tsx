import type { ReactNode } from 'react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PermissionsSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface SpamFiltersSectionProps {
  spamFilterOption: 'all' | 'non-friends' | 'none';
  setSpamFilterOption: (val: 'all' | 'non-friends' | 'none') => void;
  isDmsLocked: boolean;
  persistPermissions: (partial: Partial<PermissionsSettings>) => void;
  renderGuardianLockBadge: (locked: boolean) => ReactNode;
}

export function SpamFiltersSection({
  spamFilterOption,
  setSpamFilterOption,
  isDmsLocked,
  persistPermissions,
  renderGuardianLockBadge,
}: SpamFiltersSectionProps) {
  const { t } = useTranslation();
  return (
      <div id="permissions-spam-filters" className="space-y-4 scroll-mt-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Spam Filters')}
          </h2>
          <div className="mt-2 space-y-0.5">
            <h3 className="text-xs font-semibold text-foreground">
              {t('Automatically filter suspected spam messages')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t('Anticeil can filter out some messages that contain spam. These messages go to your Spam inbox.')}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {[
            {
              id: 'all' as const,
              label: t('Filter all spam'),
            },
            {
              id: 'non-friends' as const,
              label: t('Filter messages from non-friends (Recommended)'),
            },
            {
              id: 'none' as const,
              label: t("Don't filter spam"),
            },
          ].map((opt) => {
            const effectiveSpamOption = isDmsLocked ? 'non-friends' : spamFilterOption;
            const isSelected = effectiveSpamOption === opt.id;
            const isDisabledOption = isDmsLocked && opt.id !== 'non-friends';
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isDisabledOption}
                onClick={() => {
                  if (isDisabledOption) return;
                  setSpamFilterOption(opt.id);
                  persistPermissions({ spamFilterOption: opt.id });
                }}
                className={cn(
                  'w-full p-4 flex items-center justify-between gap-3 text-left transition-colors',
                  isDisabledOption ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                  isSelected ? 'bg-primary/5' : !isDisabledOption ? 'hover:bg-muted/40' : ''
                )}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all',
                      isSelected
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    )}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-background" />}
                  </div>
                  <span className={cn('text-xs', isSelected ? 'font-bold text-foreground' : 'text-foreground/90 font-medium')}>
                    {opt.label}
                  </span>
                </div>
                {opt.id === 'non-friends' && renderGuardianLockBadge(isDmsLocked)}
              </button>
            );
          })}
        </div>
      </div>
  );
}
