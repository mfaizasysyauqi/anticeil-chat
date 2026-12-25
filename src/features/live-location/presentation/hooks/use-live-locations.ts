import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { getSocket } from '@/core/providers/socket-provider';
import { liveLocationApi } from '@/features/live-location/data/services/live-location-api';
import type { LiveLocationShare } from '@/features/live-location/domain/entities/live-location';

const POLL_MS = 20000;
const POSITION_SEND_MS = 10000;

export function useLiveLocations(channelId?: string | null, currentUserId?: string) {
  const { t } = useTranslation();
  const [shares, setShares] = useState<LiveLocationShare[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const watchRef = useRef<number | null>(null);
  const ownShareRef = useRef<string | null>(null);
  const lastSentRef = useRef(0);
  const sharesRef = useRef<LiveLocationShare[]>([]);

  useEffect(() => {
    sharesRef.current = shares;
  }, [shares]);

  const stopWatching = useCallback(() => {
    if (watchRef.current !== null && typeof navigator !== 'undefined') {
      navigator.geolocation.clearWatch(watchRef.current);
    }
    watchRef.current = null;
    ownShareRef.current = null;
  }, []);

  const beginWatch = useCallback(
    (targetChannelId: string, shareId: string) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) return;
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
      ownShareRef.current = shareId;
      lastSentRef.current = Date.now();

      watchRef.current = navigator.geolocation.watchPosition(
        (next) => {
          const id = ownShareRef.current;
          if (!id) return;
          if (Date.now() - lastSentRef.current < POSITION_SEND_MS) return;
          lastSentRef.current = Date.now();
          liveLocationApi
            .update(targetChannelId, id, {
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
    },
    [],
  );

  const load = useCallback(async () => {
    if (!channelId) return;
    try {
      const next = await liveLocationApi.list(channelId);
      setShares(next);

      if (!currentUserId) return;
      const own = next.find((share) => share.userId === currentUserId && !share.ended);
      if (own && ownShareRef.current !== own.id) {
        beginWatch(channelId, own.id);
      } else if (!own && ownShareRef.current) {
        stopWatching();
      }
    } catch {}
  }, [channelId, currentUserId, beginWatch, stopWatching]);

  useEffect(() => {
    if (!channelId) return;
    const socket = getSocket();
    if (!socket) return;

    const onUpdated = (share: LiveLocationShare) => {
      if (!share || share.channelId !== channelId) return;
      setShares((prev) => {
        const exists = prev.some((entry) => entry.id === share.id);
        if (!exists) return [...prev, share];
        return prev.map((entry) => (entry.id === share.id ? { ...entry, ...share } : entry));
      });
    };

    const onStopped = (share: LiveLocationShare) => {
      if (!share || share.channelId !== channelId) return;
      setShares((prev) =>
        prev.map((entry) =>
          entry.id === share.id ? { ...entry, ...share, ended: true } : entry,
        ),
      );
      if (share.userId === currentUserId) stopWatching();
    };

    socket.on('LIVE_LOCATION_UPDATED', onUpdated);
    socket.on('LIVE_LOCATION_STOPPED', onStopped);

    return () => {
      socket.off('LIVE_LOCATION_UPDATED', onUpdated);
      socket.off('LIVE_LOCATION_STOPPED', onStopped);
    };
  }, [channelId, currentUserId, stopWatching]);

  useEffect(() => {
    setShares([]);
    if (!channelId) return;
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [channelId, load]);

  useEffect(() => () => stopWatching(), [stopWatching]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const id = ownShareRef.current;
      if (!id) return;
      const share = sharesRef.current.find((entry) => entry.id === id);
      if (!share || share.ended || Date.parse(share.expiresAt) <= Date.now()) stopWatching();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [stopWatching]);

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

        setShares((prev) => [...prev.filter((entry) => entry.userId !== share.userId), share]);
        beginWatch(channelId, share.id);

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
    [channelId, isStarting, t, beginWatch],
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
