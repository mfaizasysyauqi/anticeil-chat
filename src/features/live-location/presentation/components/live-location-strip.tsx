import { useEffect, useState } from 'react';
import { MapPin, Radio, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { cn } from '@/shared/utils';
import { LiveLocationStartDialog } from '@/features/live-location/presentation/components/live-location-start-dialog';
import { LiveLocationMapDialog } from '@/features/live-location/presentation/components/live-location-map-dialog';
import { useLiveLocations } from '@/features/live-location/presentation/hooks/use-live-locations';
import type { LiveLocationShare } from '@/features/live-location/domain/entities/live-location';

interface StoryUserLike {
  id?: string;
  name?: string;
  username?: string | null;
  avatar?: string | null;
  imageUrl?: string | null;
}

export interface LiveLocationStripProps {
  channelId?: string | null;
  currentUser?: StoryUserLike | null;
  members?: StoryUserLike[];
  isShareDialogOpen?: boolean;
  onShareDialogOpenChange?: (open: boolean) => void;
}

export function LiveLocationStrip({
  channelId,
  currentUser,
  members = [],
  isShareDialogOpen,
  onShareDialogOpenChange,
}: LiveLocationStripProps) {
  const { t } = useTranslation();
  const { shares, isStarting, start, stop } = useLiveLocations(channelId, currentUser?.id);
  const [isDialogOpenLocal, setIsDialogOpenLocal] = useState(false);
  const [mapShare, setMapShare] = useState<LiveLocationShare | null>(null);
  const now = useNow(1000);

  const isDialogOpen = isShareDialogOpen ?? isDialogOpenLocal;
  const setDialogOpen = onShareDialogOpenChange ?? setIsDialogOpenLocal;

  const visibleShares = shares;

  const resolveUser = (userId: string) => {
    if (userId === currentUser?.id) {
      return {
        name: currentUser?.name || currentUser?.username || t('Kamu'),
        avatar: currentUser?.imageUrl || currentUser?.avatar || null,
      };
    }
    const member = members.find((entry) => entry.id === userId);
    return {
      name: member?.name || member?.username || t('Pengguna'),
      avatar: member?.avatar || member?.imageUrl || null,
    };
  };

  if (visibleShares.length === 0) {
    return (
      <>
        <LiveLocationStartDialog
          open={isDialogOpen}
          onOpenChange={setDialogOpen}
          onStart={start}
          isStarting={isStarting}
        />
        <LiveLocationMapDialog
          share={mapShare}
          ownerName={mapShare ? resolveUser(mapShare.userId).name : ''}
          open={mapShare !== null}
          onOpenChange={(open) => {
            if (!open) setMapShare(null);
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {visibleShares.map((share) => {
          const isOwn = share.userId === currentUser?.id;
          const isActive = !share.ended && Date.parse(share.expiresAt) > now;
          const user = resolveUser(share.userId);
          return (
            <div
              key={share.id}
              className={cn('flex items-start gap-2.5', !isActive && 'opacity-60')}
            >
              <CommunityAvatar name={user.name} imageUrl={user.avatar} size={32} />
              <div className="w-fit min-w-0 max-w-sm rounded-xl border border-border/70 bg-card px-3 py-2 shadow-xs">
                <div className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 shrink-0 text-success-text" />
                  <p className="truncate text-xs font-semibold text-foreground">
                    {isOwn
                      ? t('Kamu membagikan lokasi')
                      : t('{{name}} membagikan lokasi', { name: user.name })}
                  </p>
                </div>
                <div className="mt-1 flex items-center gap-2 text-2xs text-muted-foreground">
                  <Radio
                    className={cn(
                      'size-3 shrink-0 text-success-text',
                      isActive && 'animate-pulse',
                    )}
                  />
                  <span className="shrink-0 tabular-nums">
                    {isActive ? formatRemaining(share.expiresAt, now) : t('Berakhir')}
                  </span>
                  <span className="truncate font-mono tabular-nums">
                    {share.latitude.toFixed(4)}, {share.longitude.toFixed(4)}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => setMapShare(share)}
                    className="h-6 gap-1 text-2xs"
                  >
                    <MapPin className="size-3" />
                    {t('Lihat peta')}
                  </Button>
                  {isOwn && isActive && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => void stop(share.id)}
                      className="h-6 gap-1 text-2xs text-destructive-text hover:text-destructive-text"
                    >
                      <X className="size-3" />
                      {t('Hentikan')}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <LiveLocationStartDialog
        open={isDialogOpen}
        onOpenChange={setDialogOpen}
        onStart={start}
        isStarting={isStarting}
      />
      <LiveLocationMapDialog
        share={mapShare}
        ownerName={mapShare ? resolveUser(mapShare.userId).name : ''}
        open={mapShare !== null}
        onOpenChange={(open) => {
          if (!open) setMapShare(null);
        }}
      />
    </>
  );
}

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);

  return now;
}

function formatRemaining(expiresAt: string, now: number): string {
  const remaining = Math.max(0, Date.parse(expiresAt) - now);
  const totalSeconds = Math.floor(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}
