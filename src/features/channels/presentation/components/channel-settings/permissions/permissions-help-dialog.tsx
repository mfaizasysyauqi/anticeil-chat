import { HelpCircle } from 'lucide-react';
import {
  SettingsCard,
} from '@/shared/ui/settings-ui';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';

interface PermissionsHelpDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function PermissionsHelpDialog({
  isOpen,
  onOpenChange,
  t,
}: PermissionsHelpDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background border border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-primary" />
            <span>{t('Bagaimana Cara Kerja Izin Channel?')}</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-2 text-xs text-muted-foreground leading-relaxed">
          <p>
            {t('Izin di Discord dihitung berdasarkan hierarki berikut:')}
          </p>
          <ol className="list-decimal pl-5 space-y-2 text-foreground font-medium">
            <li>
              <span className="font-bold text-destructive">{t('Tolak (Deny / ✕)')}</span>:{' '}
              <span className="text-muted-foreground font-normal">
                {t('Secara eksplisit menolak hak akses bagi peran atau anggota ini di channel ini.')}
              </span>
            </li>
            <li>
              <span className="font-bold text-muted-foreground">{t('Netral (Inherit / /)')}</span>:{' '}
              <span className="text-muted-foreground font-normal">
                {t('Mengikuti izin server bawaan yang dimiliki peran tersebut.')}
              </span>
            </li>
            <li>
              <span className="font-bold text-success">{t('Izinkan (Allow / ✓)')}</span>:{' '}
              <span className="text-muted-foreground font-normal">
                {t('Memberikan izin langsung di channel ini, mengabaikan batasan server umum.')}
              </span>
            </li>
          </ol>
          <SettingsCard padding="sm" className="text-2xs text-muted-foreground mt-2">
            {t('Izin pada tingkat anggota memiliki prioritas tertinggi, diikuti oleh peran kustom, dan terakhir @everyone.')}
          </SettingsCard>
        </div>
      </DialogContent>
    </Dialog>
  );
}
