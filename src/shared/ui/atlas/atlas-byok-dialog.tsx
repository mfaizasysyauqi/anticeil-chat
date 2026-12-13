import { KeyRound } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { AtlasByokForm } from '@/shared/ui/atlas/atlas-byok-panel.tsx';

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
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <KeyRound className="size-4" />
            {t('BYOK - Pakai API Key Sendiri')}
          </DialogTitle>
          <DialogDescription>
            {t('Kunci disimpan hanya di perangkat ini (localStorage), tidak dikirim ke server Anticeil. Tersedia untuk paket Nectar VIP & Royal Enterprise.')}
          </DialogDescription>
        </DialogHeader>

        <AtlasByokForm />
      </DialogContent>
    </Dialog>
  );
}
