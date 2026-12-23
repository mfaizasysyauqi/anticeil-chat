import { ExternalLink, MapPin } from 'lucide-react';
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
import type { LiveLocationShare } from '@/features/live-location/domain/entities/live-location';

export interface LiveLocationMapDialogProps {
  share: LiveLocationShare | null;
  ownerName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SPAN = 0.01;

function osmEmbedUrl(latitude: number, longitude: number): string {
  const minLon = longitude - SPAN;
  const maxLon = longitude + SPAN;
  const minLat = latitude - SPAN / 2;
  const maxLat = latitude + SPAN / 2;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${minLon},${minLat},${maxLon},${maxLat}&layer=mapnik&marker=${latitude},${longitude}`;
}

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
                <iframe
                  key={`${share.latitude},${share.longitude}`}
                  title={t('Peta lokasi')}
                  src={osmEmbedUrl(share.latitude, share.longitude)}
                  className="h-full w-full border-0"
                  style={
                    isDark
                      ? { filter: 'invert(1) hue-rotate(180deg) contrast(0.9) brightness(0.95)' }
                      : undefined
                  }
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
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
