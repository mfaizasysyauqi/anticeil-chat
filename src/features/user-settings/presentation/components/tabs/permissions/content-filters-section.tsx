import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { Ban, ChevronRight, Eye, EyeOff, Palette } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PermissionsSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface ContentFiltersSectionProps {
  contentFilterTab: 'mature' | 'graphic';
  setContentFilterTab: (tab: 'mature' | 'graphic') => void;
  contentFilterSettings: PermissionsSettings['contentFilterSettings'];
  setContentFilterSettings: Dispatch<SetStateAction<PermissionsSettings['contentFilterSettings']>>;
  persistPermissions: (partial: Partial<PermissionsSettings>) => void;
  renderGuardianLockBadge: (locked: boolean) => ReactNode;
  isCurrentFilterSoftLocked: boolean;
  isCurrentFilterHardBlocked: boolean;
  isAgeRestrictedLocked: boolean;
  allowAgeRestrictedCommands: boolean;
  setAllowAgeRestrictedCommands: (val: boolean) => void;
  allowAgeRestrictedIos: boolean;
  setAllowAgeRestrictedIos: (val: boolean) => void;
  onNavigateSection?: (section: string) => void;
  setInfoModalType: Dispatch<SetStateAction<'content-filter' | 'message-requests' | null>>;
}

export function ContentFiltersSection({
  contentFilterTab,
  setContentFilterTab,
  contentFilterSettings,
  setContentFilterSettings,
  persistPermissions,
  renderGuardianLockBadge,
  isCurrentFilterSoftLocked,
  isCurrentFilterHardBlocked,
  isAgeRestrictedLocked,
  allowAgeRestrictedCommands,
  setAllowAgeRestrictedCommands,
  allowAgeRestrictedIos,
  setAllowAgeRestrictedIos,
  onNavigateSection,
  setInfoModalType,
}: ContentFiltersSectionProps) {
  const { t } = useTranslation();
  return (
      <div id="permissions-content-filters" className="space-y-4 scroll-mt-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Content Filters')}
          </h2>
          <div className="mt-3 space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Sensitive content filters')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("Choose how you want to see image-based media detected by Anticeil's sensitive content filters.")}{' '}
              <button
                type="button"
                onClick={() => setInfoModalType('content-filter')}
                className="text-primary hover:underline font-medium inline cursor-pointer"
              >
                {t('Learn more')}
              </button>
            </p>
          </div>
        </div>

        {/* Two-part layout: Left tabs (Mature Sexual Media / Graphic Media), Right filter controls */}
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs flex flex-col md:flex-row">
          <div className="w-full md:w-56 p-2 bg-muted/20 border-b md:border-b-0 md:border-r border-border/70 flex md:flex-col gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setContentFilterTab('mature');
                persistPermissions({ contentFilterTab: 'mature' });
              }}
              className={cn(
                'relative w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between',
                contentFilterTab === 'mature'
                  ? 'bg-primary/10 text-primary font-bold'
                  : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              )}
            >
              {contentFilterTab === 'mature' && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-primary rounded-r" />
              )}
              <span>{t('Mature Sexual Media')}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setContentFilterTab('graphic');
                persistPermissions({ contentFilterTab: 'graphic' });
              }}
              className={cn(
                'relative w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between',
                contentFilterTab === 'graphic'
                  ? 'bg-primary/10 text-primary font-bold'
                  : 'text-muted-foreground hover:bg-muted/40 hover:text-foreground'
              )}
            >
              {contentFilterTab === 'graphic' && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-primary rounded-r" />
              )}
              <span>{t('Graphic Media')}</span>
            </button>
          </div>

          <div className="flex-1 p-4 space-y-3.5 bg-card">
            {[
              {
                key: 'friends' as const,
                label: t('Direct messages from friends'),
              },
              {
                key: 'others' as const,
                label: t('Direct messages from others'),
              },
              {
                key: 'server' as const,
                label: t('Messages in colony channels'),
              },
            ].map((target) => {
              const rawVal = contentFilterSettings[contentFilterTab][target.key];
              const currentVal = isCurrentFilterHardBlocked
                ? 'block'
                : isCurrentFilterSoftLocked && rawVal === 'show'
                  ? 'blur'
                  : rawVal;
              return (
                <div
                  key={target.key}
                  className="flex items-center justify-between gap-4 py-1"
                >
                  <span className="text-xs font-medium text-foreground flex items-center gap-2 flex-wrap">
                    <span>{target.label}</span>
                    {renderGuardianLockBadge(isCurrentFilterSoftLocked)}
                  </span>
                  <div className="w-32 shrink-0">
                    <Select
                      value={currentVal}
                      disabled={isCurrentFilterHardBlocked}
                      onValueChange={(val: any) => {
                        if (isCurrentFilterHardBlocked) return;
                        if (isCurrentFilterSoftLocked && val === 'show') {
                          toast.error(t('Wali Family Center mengunci filter ini minimal pada Blur.'));
                          return;
                        }
                        setContentFilterSettings((prev) => {
                          const updated = {
                            ...prev,
                            [contentFilterTab]: {
                              ...prev[contentFilterTab],
                              [target.key]: val,
                            },
                          };
                          persistPermissions({ contentFilterSettings: updated });
                          return updated;
                        });
                      }}
                    >
                      <SelectTrigger size="sm" className="h-8 text-xs font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="show" disabled={isCurrentFilterSoftLocked}>
                          <span className="flex items-center gap-1.5">
                            <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                            <span>{t('Show')}</span>
                          </span>
                        </SelectItem>
                        <SelectItem value="blur">
                          <span className="flex items-center gap-1.5">
                            <EyeOff className="w-3.5 h-3.5 text-warning-text" />
                            <span>{t('Blur')}</span>
                          </span>
                        </SelectItem>
                        <SelectItem value="block">
                          <span className="flex items-center gap-1.5">
                            <Ban className="w-3.5 h-3.5 text-destructive-text" />
                            <span>{t('Block')}</span>
                          </span>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Explanatory note below filter card */}
        <p className="text-2xs text-muted-foreground leading-relaxed px-1">
          {contentFilterTab === 'mature'
            ? t('Helps detect image-based media that may contain sexually explicit or suggestive material involving adults.')
            : t('Helps detect image-based media that may contain gore, intense violence, or disturbing visual content.')}
        </p>

        {/* Age restricted toggles */}
        <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                <span>{t('Allow access to age-restricted commands from apps in DMs')}</span>
                {renderGuardianLockBadge(isAgeRestrictedLocked)}
              </div>
              <div className="text-2xs text-muted-foreground leading-relaxed">
                {t('Allows people 18+ to access commands marked as age-restricted in DMs. Applies to all apps.')}
              </div>
            </div>
            <Switch
              checked={isAgeRestrictedLocked ? false : allowAgeRestrictedCommands}
              disabled={isAgeRestrictedLocked}
              onCheckedChange={(val) => {
                if (isAgeRestrictedLocked) return;
                setAllowAgeRestrictedCommands(val);
                persistPermissions({ allowAgeRestrictedCommands: val });
              }}
            />
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                <span>{t('Allow access to age-restricted colonies on iOS')}</span>
                {renderGuardianLockBadge(isAgeRestrictedLocked)}
              </div>
              <div className="text-2xs text-muted-foreground leading-relaxed">
                {t('Access age-restricted colonies (18+) on iOS devices, after joining them on desktop.')}
              </div>
            </div>
            <Switch
              checked={isAgeRestrictedLocked ? false : allowAgeRestrictedIos}
              disabled={isAgeRestrictedLocked}
              onCheckedChange={(val) => {
                if (isAgeRestrictedLocked) return;
                setAllowAgeRestrictedIos(val);
                persistPermissions({ allowAgeRestrictedIos: val });
              }}
            />
          </div>
        </div>

        {/* Related Settings card */}
        <div className="space-y-2 pt-1">
          <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Related Settings')}
          </div>
          <button
            type="button"
            onClick={() => onNavigateSection?.('appearance')}
            className="w-full p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card hover:border-primary/40 flex items-center justify-between text-left transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-muted text-foreground group-hover:text-primary transition-colors">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-foreground">
                  {t('Appearance')}
                </div>
                <div className="text-2xs text-muted-foreground">
                  {t('Show/hide media in chat, spoiler content')}
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
          </button>
        </div>
      </div>
  );
}
