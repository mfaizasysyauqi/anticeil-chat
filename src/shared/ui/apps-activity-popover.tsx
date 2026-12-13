import React, { useState, useEffect, useMemo } from 'react';
import { Search, Gamepad2, X, Puzzle } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/shared/ui/popover';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { NATIVE_APPS } from '@/shared/contracts/ant-apps/native-apps-registry';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { appsApi } from '@/shared/api/apps/apps-api';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import type { Colony } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';

export interface AppsActivityPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLaunchActivity: (activityId: string) => void;
  appsSearchQuery?: string;
  setAppsSearchQuery?: (query: string) => void;
  apps?: VoiceAppDefinition[];
  activeAppId?: string | null;
  onStopActivity?: () => void;
  activeColony?: Colony | null;
  isVoiceChannel?: boolean;
  trigger?: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
}

export function AppsActivityPopover({
  open,
  onOpenChange,
  onLaunchActivity,
  appsSearchQuery: controlledQuery,
  setAppsSearchQuery: setControlledQuery,
  apps: initialApps,
  activeAppId,
  onStopActivity,
  activeColony,
  isVoiceChannel = true,
  trigger,
  side = 'top',
  align = 'end',
  sideOffset = 14,
}: AppsActivityPopoverProps) {
  const { t } = useTranslation();
  const [internalQuery, setInternalQuery] = useState('');
  const appsSearchQuery = controlledQuery !== undefined ? controlledQuery : internalQuery;
  const setAppsSearchQuery = setControlledQuery || setInternalQuery;

  const [appList, setAppList] = useState<VoiceAppDefinition[]>(initialApps || [...NATIVE_APPS]);

  // Sync with appsApi so newly registered or dynamic community apps update automatically
  useEffect(() => {
    let isMounted = true;
    appsApi.getApps().then((fetched) => {
      if (isMounted && Array.isArray(fetched) && fetched.length > 0) {
        setAppList(fetched);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const installedColonyApps = useMemo(() => activeColony?.installedApps || [], [activeColony?.installedApps]);

  const availableApps = useMemo(() => {
    return isVoiceChannel ? appList : appList.filter((app) => !app.voiceOnly);
  }, [appList, isVoiceChannel]);

  const filteredApps = useMemo(() => {
    if (!appsSearchQuery.trim()) return availableApps;
    const q = appsSearchQuery.toLowerCase();
    return availableApps.filter(
      (app) =>
        (app?.title || '').toLowerCase().includes(q) ||
        (app?.description || '').toLowerCase().includes(q) ||
        (app?.developer || '').toLowerCase().includes(q)
    );
  }, [availableApps, appsSearchQuery]);

  const filteredColonyApps = useMemo(() => {
    if (!installedColonyApps.length) return [];
    if (!appsSearchQuery.trim()) return installedColonyApps;
    const q = appsSearchQuery.toLowerCase();
    return installedColonyApps.filter(
      (a) => a.name.toLowerCase().includes(q) || a.id.toLowerCase().includes(q)
    );
  }, [installedColonyApps, appsSearchQuery]);

  const defaultTrigger = (
    <button
      type="button"
      className="size-6 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors cursor-pointer"
      title={t('Aplikasi')}
    >
      {/* Discord 4-shapes Activity icon */}
      <svg className="size-5 fill-current" viewBox="0 0 24 24">
        <path d="M7 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm-10 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm10 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z" />
      </svg>
    </button>
  );

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger || defaultTrigger}</PopoverTrigger>

      <PopoverContent
        side={side}
        align={align}
        sideOffset={sideOffset}
        className="w-[460px] max-w-[95vw] h-[480px] max-h-[75vh] p-4 bg-background border border-border text-foreground shadow-2xl rounded-2xl select-none z-50 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="pb-3 flex items-center justify-between border-b border-border/40 shrink-0 gap-2">
          <div className="text-sm font-bold flex items-center gap-2">
            <Gamepad2 className="size-4 text-primary" />
            <span>{t('Aplikasi')}</span>
          </div>
          {activeAppId && onStopActivity && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                onStopActivity();
                onOpenChange(false);
              }}
              className="h-7 px-2.5 text-2xs font-semibold gap-1 cursor-pointer"
            >
              <X className="size-3.5" />
              <span>{t('Hentikan Aktivitas')}</span>
            </Button>
          )}
        </div>

        {/* Search Apps & Commands */}
        <div className="relative w-full my-3 shrink-0">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={appsSearchQuery}
            onChange={(e) => setAppsSearchQuery(e.target.value)}
            placeholder={t('Cari Aplikasi...')}
            className="w-full bg-muted/60 border border-border rounded-lg pl-9 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>

        <ScrollArea className="flex-1 min-h-0 pr-2">
          <div className="space-y-4 pb-1">
            {/* Quick Launcher Icons */}
            {!appsSearchQuery && (
              <div>
                <span className="text-xs font-bold text-foreground block mb-2">
                  {t('Aktivitas Resmi Anticeil')}
                </span>
                <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                  {availableApps.map((app) => {
                    const AppIcon = resolveValidAppIcon(app);
                    const isActive = activeAppId === app.id;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          onLaunchActivity(app.id);
                          onOpenChange(false);
                        }}
                        className={cn(
                          'size-12 rounded-xl bg-card border flex items-center justify-center transition-all hover:scale-105 active:scale-95 shadow-xs cursor-pointer shrink-0 group',
                          isActive ? 'border-primary ring-1 ring-primary/40' : 'border-border hover:border-primary/50'
                        )}
                        title={app.title}
                      >
                        <div
                          className={cn(
                            'size-8 rounded-lg flex items-center justify-center shadow-xs',
                            app.iconBg || 'bg-primary',
                            app.iconColor || 'text-primary-foreground'
                          )}
                        >
                          <AppIcon className="size-4" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Colony Installed Apps (if any) */}
            {filteredColonyApps.length > 0 && (
              <div>
                <span className="text-xs font-bold text-foreground block mb-2">
                  {t('Aplikasi Colony Terpasang')}
                </span>
                <div className="space-y-2">
                  {filteredColonyApps.map((cApp) => (
                    <button
                      key={cApp.id}
                      type="button"
                      onClick={() => {
                        onLaunchActivity(`colony-app:${cApp.id}:${encodeURIComponent(cApp.name)}`);
                        onOpenChange(false);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-card hover:bg-accent/40 border border-border hover:border-primary/40 transition-all text-left cursor-pointer group shadow-2xs"
                    >
                      <div className="size-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0 text-base">
                        {cApp.icon || <Puzzle className="size-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors block truncate">
                          {cApp.name}
                        </span>
                        <span className="text-2xs text-muted-foreground line-clamp-1 mt-0.5">
                          {cApp.category || t('Aplikasi Colony')}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* List of Functional Apps */}
            <div>
              <span className="text-xs font-bold text-foreground block mb-2">
                {appsSearchQuery ? t('Hasil Pencarian') : t('Daftar Aktivitas Realtime')}
              </span>
              <div className="space-y-2">
                {filteredApps.length === 0 ? (
                  <div className="text-center py-6 text-xs text-muted-foreground">
                    {t('Tidak ada aktivitas yang cocok dengan "{{query}}"', { query: appsSearchQuery })}
                  </div>
                ) : (
                  filteredApps.map((app) => {
                    const AppIcon = resolveValidAppIcon(app);
                    const isActive = activeAppId === app.id;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          onLaunchActivity(app.id);
                          onOpenChange(false);
                        }}
                        className={cn(
                          'w-full flex items-center gap-3 p-2.5 rounded-xl bg-card hover:bg-accent/40 border transition-all text-left cursor-pointer group shadow-2xs',
                          isActive ? 'border-primary ring-1 ring-primary/30' : 'border-border hover:border-border/80'
                        )}
                      >
                        <div
                          className={cn(
                            'size-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs',
                            app.iconBg || 'bg-primary',
                            app.iconColor || 'text-primary-foreground'
                          )}
                        >
                          <AppIcon className="size-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors block truncate">
                              {app.title}
                            </span>
                            <span className="text-xss text-muted-foreground shrink-0 font-medium">
                              {isActive ? t('Aktif') : app.developer}
                            </span>
                          </div>
                          <span className="text-2xs text-muted-foreground line-clamp-1 mt-0.5">
                            {app.description}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
