import { cn } from '@/shared/utils/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { resolveValidAppIcon } from '@/features/apps/presentation/components/activity-card';

export interface ActivityDestinationAppHeaderProps {
  app: VoiceAppDefinition;
}

export function ActivityDestinationAppHeader({ app }: ActivityDestinationAppHeaderProps) {
  const AppIcon = resolveValidAppIcon(app);
  return (
    <div
      className={cn(
        'p-4 sm:p-5 relative flex items-center justify-between bg-gradient-to-r select-none border-b border-border/40',
        app.bannerGradient || 'from-accent-indigo via-primary to-accent-purple'
      )}
    >
      <div className="flex items-center gap-3 z-10">
        <div
          className={cn(
            'size-11 rounded-xl flex items-center justify-center shadow-md',
            app.iconBg || 'bg-primary',
            app.iconColor || 'text-scrim-foreground'
          )}
        >
          <AppIcon className="w-6 h-6" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xss font-bold text-scrim-muted uppercase tracking-wider">
              {app.developer}
            </span>
          </div>
          <h3 className="text-base font-black text-scrim-foreground leading-tight">
            {app.title}
          </h3>
        </div>
      </div>
    </div>
  );
}
