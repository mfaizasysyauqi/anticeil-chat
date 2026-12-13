import { Clock, X } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { resolveValidAppIcon } from '@/features/ant-apps/presentation/components/activity-card';

export interface RecentAppsStripProps {
  recentApps: VoiceAppDefinition[];
  onOpenDetail: (app: VoiceAppDefinition) => void;
  onRemove: (e: React.MouseEvent, appId: string) => void;
}

export function RecentAppsStrip({ recentApps, onOpenDetail, onRemove }: RecentAppsStripProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3 pt-1">
      <PageSectionHeader
        icon={Clock}
        title={t('AntApps yang Digunakan Sebelumnya')}
        count={recentApps.length}
        description={t('Diurutkan dari yang paling baru dibuka')}
      />

      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1 touch-pan-x">
        {recentApps.map((app) => {
          const AppIcon = resolveValidAppIcon(app);
          return (
            <TooltipProvider key={app.id} delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div
                    onClick={() => onOpenDetail(app)}
                    className="group relative flex flex-col items-center cursor-pointer shrink-0"
                  >
                    <div className="size-14 sm:w-16 sm:h-16 rounded-2xl bg-card border border-border flex items-center justify-center transition-all duration-200 group-hover:scale-105 active:scale-95 group-hover:border-primary/50 group-hover:shadow-lg shadow-xs relative overflow-hidden">
                      <div
                        className={cn(
                          'size-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105',
                          app.iconColor || 'text-primary'
                        )}
                      >
                        {app.logoUrl ? (
                          <img src={app.logoUrl} alt={app.title} className="w-full h-full object-contain" />
                        ) : (
                          <AppIcon className="size-5 sm:w-5 sm:h-5" />
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => onRemove(e, app.id)}
                        className="group/btn absolute top-1 right-1 size-4.5 rounded-full bg-background/90 hover:bg-destructive-solid border border-border/80 hover:border-destructive items-center justify-center opacity-0 group-hover:opacity-100 transition-all z-20 flex shadow-sm cursor-pointer"
                        title={t('Hapus dari riwayat')}
                        aria-label={t('Hapus dari riwayat')}
                      >
                        <X className="size-2.5 stroke-[2.8] text-foreground/80 group-hover/btn:text-destructive-foreground group-hover/btn:stroke-current transition-colors" />
                      </button>
                    </div>

                    <span className="text-2xs font-semibold text-foreground/90 group-hover:text-primary transition-colors truncate max-w-[70px] sm:max-w-[76px] text-center mt-1.5 drop-shadow-2xs">
                      {app.title}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs font-semibold p-2">
                  <p className="font-bold text-foreground">{app.title}</p>
                  <p className="text-xss text-muted-foreground font-normal max-w-[200px]">{app.tagline || app.description}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          );
        })}
      </div>
    </div>
  );
}
