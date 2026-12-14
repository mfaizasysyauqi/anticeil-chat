import confetti from 'canvas-confetti';
import { cn } from '@/shared/utils/index';
import type { ColonyAttachment } from '@/core/types';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { AppLogo } from '@/shared/ui/app-logo';
import { getAppVisualInfo } from '@/features/chat/presentation/components/feed/app-visual';

export interface AntAppInviteCardProps {
  att: ColonyAttachment;
  t: (key: string, params?: Record<string, any>) => string;
  activeAntAppId?: string | null;
  activeCallChannelId?: string | null;
  onJoinAntApp?: (appId: string, channelId?: string) => void;
}

export function AntAppInviteCard({
  att,
  t,
  activeAntAppId,
  activeCallChannelId,
  onJoinAntApp,
}: AntAppInviteCardProps) {
  const itemAct = att.antappData;
  if (!itemAct) return null;
  const itemActInfo = getAppVisualInfo(itemAct.appId, itemAct.icon || itemAct.name);
  const gradientClass = itemActInfo.gradient;

  const isAntAppCurrentlyActive = Boolean(
    activeAntAppId &&
    (activeAntAppId === itemAct.appId ||
     (activeAntAppId === 'watch-together' && itemAct.appId === 'youtube') ||
     (activeAntAppId === 'youtube' && itemAct.appId === 'watch-together')) &&
    (!itemAct.channelId || !activeCallChannelId || itemAct.channelId === activeCallChannelId)
  );

  const isAlreadyPlaying = isAntAppCurrentlyActive;

  return (
    <div
      className={cn(
        'my-2 max-w-sm sm:max-w-md rounded-2xl bg-gradient-to-b via-40%! shadow-2xl p-4 sm:p-5 relative overflow-hidden select-none',
        gradientClass,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-scrim-border/60"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-scrim/25 via-40% to-scrim/85"
      />
      <div className="relative z-10">
      <span className="text-2xs font-bold text-scrim-muted label-caps block mb-3.5">
        {t('AntApp Invitation')}
      </span>

      <div className="flex items-center gap-3.5 mb-4">
        <AppLogo
          icon={itemActInfo.icon}
          logoUrl={itemActInfo.logoUrl}
          title={itemAct.name || itemActInfo.name}
          iconColor={itemActInfo.iconColor}
          className="size-12 rounded-2xl shadow-xl"
          borderClassName="border-2"
          paddingClassName={itemActInfo.logoUrl ? 'p-0' : 'p-2'}
        />

        <div className="flex-1 min-w-0">
          <h4 className="text-sm sm:text-base font-bold text-scrim-foreground leading-tight truncate">
            {itemAct.name}
          </h4>
          {isAntAppCurrentlyActive ? (
            <div className="flex items-center gap-1.5 mt-1.5">
              <CommunityAvatar
                name={itemAct.startedBy || t('Player')}
                imageUrl={itemAct.startedByAvatar}
                size={16}
                className="shrink-0"
                showStatus={false}
              />
              <span className="text-xs text-scrim-foreground/90 font-medium">{t('1 Using')}</span>
            </div>
          ) : (
            <p className="text-xs text-scrim-muted mt-1 truncate font-medium">
              {t('App ended. Start a new one?')}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
          onJoinAntApp?.(itemAct.appId, itemAct.channelId);
        }}
        className={cn(
          'w-full py-2.5 px-4 rounded-xl font-bold text-sm shadow-xl transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2',
          isAlreadyPlaying
            ? 'bg-scrim-foreground/20 hover:bg-scrim-foreground/25 text-scrim-foreground backdrop-blur-xs'
            : 'bg-qr-bg hover:opacity-90 text-qr-fg',
        )}
      >
        <span>{isAlreadyPlaying ? t('Joined') : isAntAppCurrentlyActive ? t('Join') : t('Play')}</span>
      </button>
      </div>
    </div>
  );
}
