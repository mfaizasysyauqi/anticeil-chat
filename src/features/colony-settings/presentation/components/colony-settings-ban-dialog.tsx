import { Ban } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { SettingsButton, SettingsField, SettingsInput } from '@/shared/ui/settings-ui';

interface ColonySettingsBanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetName?: string;
  banReasonInput: string;
  setBanReasonInput: (value: string) => void;
  banDeleteDays: string;
  setBanDeleteDays: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonySettingsBanDialog({
  open,
  onOpenChange,
  targetName,
  banReasonInput,
  setBanReasonInput,
  banDeleteDays,
  setBanDeleteDays,
  onConfirm,
  onCancel,
  t,
}: ColonySettingsBanDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="text-destructive flex items-center gap-2">
            <Ban className="w-5 h-5" />
            {t('Blokir Anggota dari Colony')}
          </DialogTitle>
          <DialogDescription>
            {t(
              'Apakah Anda yakin ingin memblokir {{name}}? Pengguna ini akan dikeluarkan dan tidak dapat bergabung kembali menggunakan link undangan.',
              { name: targetName },
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="py-3 space-y-3">
          <SettingsField label={t('Alasan Pemblokiran')}>
            <SettingsInput
              value={banReasonInput}
              onChange={(e) => setBanReasonInput(e.target.value)}
              placeholder={t('cth: Melanggar aturan komunitas / spam...')}
            />
          </SettingsField>
          <SettingsField label={t('Hapus Riwayat Pesan')}>
            <select
              value={banDeleteDays}
              onChange={(e) => setBanDeleteDays(e.target.value)}
              className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground"
            >
              <option value="0">{t('Jangan hapus pesan')}</option>
              <option value="1">{t('24 jam terakhir')}</option>
              <option value="7">{t('7 hari terakhir')}</option>
            </select>
          </SettingsField>
        </div>

        <DialogFooter>
          <SettingsButton
            variant="outline"
            size="sm"
            onClick={onCancel}
          >
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="destructive"
            size="sm"
            onClick={onConfirm}
          >
            {t('Blokir & Keluarkan')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
