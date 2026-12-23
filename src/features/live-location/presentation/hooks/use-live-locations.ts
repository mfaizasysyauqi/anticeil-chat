import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { liveLocationApi } from '@/features/live-location/data/services/live-location-api';
import type { LiveLocationShare } from '@/features/live-location/domain/entities/live-location';

const POLL_MS = 10000;
const POSITION_SEND_MS = 10000;

export function useLiveLocations(channelId?: string | null) {
  const { t } = useTranslation();
  const [shares, setShares] = useState<LiveLocationShare[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const watchRef = useRef<number | null>(null);
  const ownShareRef = useRef<string | null>(null);
  const lastSentRef = useRef(0);

  const load = useCallback(async () => {
    if (!channelId) return;
    try {
      setShares(await liveLocationApi.list(channelId));
    } catch {}
  }, [channelId]);

  useEffect(() => {
    setShares([]);
    if (!channelId) return;
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [channelId, load]);

  const stopWatching = useCallback(() => {
    if (watchRef.current !== null && typeof navigator !== 'undefined') {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
    ownShareRef.current = null;
  }, []);

  useEffect(() => () => stopWatching(), [stopWatching]);

  const start = useCallback(
    async (durationMinutes: number) => {
      if (!channelId || isStarting) return false;
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        toast.error(t('Perangkat ini tidak mendukung lokasi.'));
        return false;
      }

      setIsStarting(true);

      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
          }),
        );

        const share = await liveLocationApi.start(channelId, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: Number.isFinite(position.coords.accuracy)
            ? position.coords.accuracy
            : undefined,
          durationMinutes,
        });

        ownShareRef.current = share.id;
        setShares((prev) => [...prev.filter((entry) => entry.userId !== share.userId), share]);
        lastSentRef.current = Date.now();

        watchRef.current = navigator.geolocation.watchPosition(
          (next) => {
            const id = ownShareRef.current;
            if (!id) return;
            if (Date.now() - lastSentRef.current < POSITION_SEND_MS) return;
            lastSentRef.current = Date.now();
            liveLocationApi
              .update(channelId, id, {
                latitude: next.coords.latitude,
                longitude: next.coords.longitude,
              })
              .then((updated) =>
                setShares((prev) => prev.map((entry) => (entry.id === updated.id ? updated : entry))),
              )
              .catch(() => {});
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 5000 },
        );

        toast.success(t('Lokasi mulai dibagikan.'));
        return true;
      } catch (error) {
        const geolocationError =
          typeof error === 'object' && error !== null && 'code' in error;
        toast.error(
          geolocationError
            ? t('Izin lokasi ditolak atau tidak tersedia.')
            : t('Gagal membagikan lokasi.'),
        );
        return false;
      } finally {
        setIsStarting(false);
      }
    },
    [channelId, isStarting, t],
  );

  const stop = useCallback(
    async (id: string) => {
      if (!channelId) return;
      try {
        await liveLocationApi.stop(channelId, id);
        setShares((prev) => prev.filter((entry) => entry.id !== id));
        if (ownShareRef.current === id) stopWatching();
      } catch {
        toast.error(t('Gagal menghentikan bagikan lokasi.'));
      }
    },
    [channelId, stopWatching, t],
  );

  return { shares, isStarting, start, stop };
}
