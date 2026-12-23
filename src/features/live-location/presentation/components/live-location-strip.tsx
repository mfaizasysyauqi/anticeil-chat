import { useEffect, useState } from 'react';
import { MapPin, Radio, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import { LiveLocationStartDialog } from '@/features/live-location/presentation/components/live-location-start-dialog';
import { LiveLocationMapDialog } from '@/features/live-location/presentation/components/live-location-map-dialog';
import { useLiveLocations } from '@/features/live-location/presentation/hooks/use-live-locations';
import type { LiveLocationShare } from '@/features/live-location/domain/entities/live-location';

interface StoryUserLike {
  id?: string;
  name?: string;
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

  const visibleShares = shares.filter((share) => Date.parse(share.expiresAt) > now);

  const resolveName = (userId: string) => {
    if (userId === currentUser?.id) return t('Kamu');
    return members.find((member) => member.id === userId)?.name || t('Pengguna');
  };

  return (
    <>
      {visibleShares.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border/50 px-3 py-2">
          {visibleShares.map((share) => {
            const isOwn = share.userId === currentUser?.id;
            return (
              <div
                key={share.id}
                className="flex min-w-0 items-center gap-2 rounded-lg border border-border/60 bg-card/80 px-2.5 py-1.5"
              >
                <Radio className="size-3.5 shrink-0 animate-pulse text-success-text" />
                <div className="min-w-0">
                  <p className="truncate text-2xs font-semibold text-foreground">
                    {resolveName(share.userId)}
                  </p>
                  <p className="text-3xs tabular-nums text-muted-foreground">
                    {formatRemaining(share.expiresAt, now)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMapShare(share)}
                  title={t('Buka peta')}
                  className="shrink-0 cursor-pointer rounded p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <MapPin className="size-3.5" />
                </button>
                {isOwn && (
                  <button
                    type="button"
                    onClick={() => void stop(share.id)}
                    title={t('Stop bagikan lokasi')}
                    className="shrink-0 cursor-pointer rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive-text"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <LiveLocationStartDialog
        open={isDialogOpen}
        onOpenChange={setDialogOpen}
        onStart={start}
        isStarting={isStarting}
      />
      <LiveLocationMapDialog
        share={mapShare}
        ownerName={mapShare ? resolveName(mapShare.userId) : ''}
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
