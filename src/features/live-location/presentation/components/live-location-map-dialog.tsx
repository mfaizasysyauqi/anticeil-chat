import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { useTranslation } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { LiveLocationShare } from '@/features/live-location/domain/entities/live-location';

export interface LiveLocationMapDialogProps {
  share: LiveLocationShare | null;
  ownerName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const DARK_STYLE_URL = 'https://tiles.openfreemap.org/styles/dark';
const LIGHT_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

export function LiveLocationMapDialog({
  share,
  ownerName,
  open,
  onOpenChange,
}: LiveLocationMapDialogProps) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const isDark =
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : theme !== 'light';

  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const shareRef = useRef<LiveLocationShare | null>(share);
  shareRef.current = share;
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);

  useEffect(() => {
    const currentShare = shareRef.current;
    if (!open || !container || !currentShare) return;

    let cancelled = false;
    let map: MapLibreMap | null = null;
    let marker: Marker | null = null;

    const setup = async () => {
      const maplibregl = await import('maplibre-gl');
      const workerModule = await import('maplibre-gl/dist/maplibre-gl-worker.mjs?url');
      maplibregl.setWorkerUrl(workerModule.default);
      if (cancelled) return;

      const createdMap = new maplibregl.Map({
        container,
        style: isDark ? DARK_STYLE_URL : LIGHT_STYLE_URL,
        center: [currentShare.longitude, currentShare.latitude],
        zoom: 15,
        attributionControl: { compact: true },
      });

      createdMap.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        'top-right',
      );

      const createdMarker = new maplibregl.Marker({ color: '#22c55e' })
        .setLngLat([currentShare.longitude, currentShare.latitude])
        .addTo(createdMap);

      map = createdMap;
      marker = createdMarker;
      mapRef.current = createdMap;
      markerRef.current = createdMarker;
    };

    void setup();

    return () => {
      cancelled = true;
      marker?.remove();
      map?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [open, container]);

  useEffect(() => {
    if (!share) return;
    markerRef.current?.setLngLat([share.longitude, share.latitude]);
    mapRef.current?.easeTo({
      center: [share.longitude, share.latitude],
      duration: 600,
      essential: true,
    });
  }, [share?.latitude, share?.longitude]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="size-4 text-success-text" />
            {t('Lokasi {{name}}', { name: ownerName })}
          </DialogTitle>
          <DialogDescription>
            {share
              ? t('Diperbarui {{time}} - peta diperbarui selama orang ini membagikan lokasinya.', {
                  time: new Date(share.updatedAt).toLocaleTimeString('id-ID'),
                })
              : ''}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          {share && (
            <>
              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-muted">
                <div ref={setContainer} className="h-full w-full" />
              </div>
              <p className="font-mono text-2xs tabular-nums text-muted-foreground">
                {share.latitude.toFixed(5)}, {share.longitude.toFixed(5)}
                {share.accuracy ? ` · ±${Math.round(share.accuracy)} m` : ''}
              </p>
            </>
          )}
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-xs cursor-pointer"
          >
            {t('Tutup')}
          </Button>
          {share && (
            <Button
              type="button"
              size="sm"
              onClick={() =>
                window.open(
                  `https://www.google.com/maps?q=${share.latitude},${share.longitude}`,
                  '_blank',
                  'noopener,noreferrer',
                )
              }
              className="h-8 gap-1.5 text-xs font-semibold cursor-pointer"
            >
              <ExternalLink className="size-3.5" />
              {t('Buka di Google Maps')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
