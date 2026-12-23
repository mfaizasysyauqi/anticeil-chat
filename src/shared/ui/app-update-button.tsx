import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  checkForAppUpdate,
  dismissAppUpdate,
  type AppUpdateInfo,
} from '@/shared/native/app-update';

export function AppUpdateButton() {
  const { t } = useTranslation();
  const [update, setUpdate] = useState<AppUpdateInfo | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    checkForAppUpdate()
      .then((info) => {
        if (!cancelled) setUpdate(info);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  if (!update) return null;

  const close = () => {
    setIsOpen(false);
    setUpdate(null);
  };

  const handleLater = () => {
    dismissAppUpdate(update.version);
    close();
  };

  const handleUpdate = () => {
    window.open(update.url, '_blank', 'noopener,noreferrer');
    dismissAppUpdate(update.version);
    close();
  };

  return (
    <>
      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(true)}
            className="relative size-6 text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded cursor-pointer"
            aria-label={t('Pembaruan aplikasi tersedia')}
          >
            <Download className="size-3.5" />
            <span className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-primary" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
          {t('Pembaruan aplikasi tersedia')}
        </TooltipContent>
      </Tooltip>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t('Pembaruan aplikasi tersedia')}</DialogTitle>
            <DialogDescription>
              {t(
                'Versi {{version}} sudah tersedia untuk aplikasi {{platform}}. Perbarui untuk mendapatkan perbaikan terbaru.',
                {
                  version: update.version,
                  platform: update.platform === 'mobile' ? 'Android' : 'Desktop',
                },
              )}
            </DialogDescription>
          </DialogHeader>

          {update.notes && <p className="text-xs text-muted-foreground">{update.notes}</p>}

          <DialogFooter>
            <Button variant="outline" onClick={handleLater}>
              {t('Nanti')}
            </Button>
            <Button onClick={handleUpdate}>
              <Download className="size-3.5" />
              {t('Perbarui sekarang')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
