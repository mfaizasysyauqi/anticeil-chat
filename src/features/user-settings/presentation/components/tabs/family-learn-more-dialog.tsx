import { Shield } from 'lucide-react';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { useTranslation } from '@/core/i18n/index';

export interface FamilyLearnMoreDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FamilyLearnMoreDialog({ open, onOpenChange }: FamilyLearnMoreDialogProps) {
  const { t } = useTranslation();
  return (
    <SmallDialog
      open={open}
      onOpenChange={onOpenChange}
      variant="default"
      icon={<Shield className="w-4 h-4 text-primary shrink-0" />}
      title={t('Tentang Privasi Family Center')}
      description={t(
        'Family Center dirancang agar orang tua dan remaja saling membangun kepercayaan digital secara terbuka.',
      )}
      hideCancel
      confirmLabel={t('Mengerti')}
      onConfirm={() => onOpenChange(false)}
    >
      <ul className="space-y-1.5 text-2xs text-muted-foreground list-disc pl-4">
        <li>{t('Kedua pihak melihat dasbor ringkasan aktivitas yang 100% sama.')}</li>
        <li>{t('Koneksi hanya aktif setelah penerima menyetujui permintaan secara eksplisit.')}</li>
        <li>{t('Isi pesan chat pribadi, DM, maupun rekaman panggilan tidak pernah ditampilkan.')}</li>
      </ul>
    </SmallDialog>
  );
}
