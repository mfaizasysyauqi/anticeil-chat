import { useState } from 'react';
import { useTranslation } from '@/core/i18n';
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
import { LIVE_LOCATION_DURATIONS } from '@/features/live-location/domain/entities/live-location';

export interface LiveLocationStartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStart: (durationMinutes: number) => Promise<boolean>;
  isStarting: boolean;
}

export function LiveLocationStartDialog({
  open,
  onOpenChange,
  onStart,
  isStarting,
}: LiveLocationStartDialogProps) {
  const { t } = useTranslation();
  const [minutes, setMinutes] = useState<number>(15);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('Bagikan Lokasi')}</DialogTitle>
          <DialogDescription>
            {t(
              'Lokasi diperbarui selama aplikasi terbuka, lalu berhenti otomatis saat waktunya habis.',
            )}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {LIVE_LOCATION_DURATIONS.map((option) => (
              <Button
                key={option.minutes}
                type="button"
                variant={minutes === option.minutes ? 'secondary' : 'outline'}
                onClick={() => setMinutes(option.minutes)}
                className="h-9 justify-center text-xs"
              >
                {t(option.label)}
              </Button>
            ))}
          </div>
          <p className="text-2xs leading-relaxed text-muted-foreground">
            {t(
              'Hanya orang di channel ini yang bisa melihat lokasimu. Kamu bisa menghentikannya kapan saja.',
            )}
          </p>
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            loading={isStarting}
            onClick={async () => {
              const started = await onStart(minutes);
              if (started) onOpenChange(false);
            }}
            className="h-8 text-xs font-semibold cursor-pointer"
          >
            {t('Mulai bagikan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
