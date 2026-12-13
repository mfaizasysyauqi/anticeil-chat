import { cn } from '@/shared/utils/index';
import { AppLogo } from '@/shared/ui/app-logo';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import { resolveValidAppIcon } from '@/features/ant-apps/presentation/components/activity-card';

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
        <AppLogo
          icon={AppIcon}
          logoUrl={app.logoUrl}
          title={app.title}
          iconColor={app.iconColor}
          className="size-11 rounded-xl shadow-md"
          paddingClassName={app.logoUrl ? 'p-0' : 'p-2'}
          iconClassName="size-6"
        />
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xss font-bold text-scrim-muted label-caps">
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
