import { KeyRound } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { AtlasByokForm } from '@/shared/ui/atlas/atlas-byok-panel.tsx';
import { AtlasTtsByokForm } from '@/shared/ui/atlas/atlas-tts-byok-form.tsx';

export function AtlasByokDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <KeyRound className="size-4" />
            {t('BYOK - Pakai API Key Sendiri')}
          </DialogTitle>
          <DialogDescription>
            {t('Kunci disimpan hanya di perangkat ini (localStorage), tidak dikirim ke server Anticeil. Tersedia untuk paket Nectar VIP & Royal Enterprise.')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <AtlasByokForm />

          <div className="border-t border-border pt-3 space-y-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">{t('Suara TTS (BYOK)')}</h3>
              <p className="text-2xs leading-relaxed text-muted-foreground">
                {t('Pakai API key Google Cloud TTS atau Microsoft Azure Speech sendiri untuk output suara Atlas.')}
              </p>
            </div>
            <AtlasTtsByokForm />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
