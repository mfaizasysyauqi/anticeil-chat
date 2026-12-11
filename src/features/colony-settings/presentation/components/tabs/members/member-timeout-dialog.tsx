import React from 'react';
import { Clock } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import {
  SettingsField,
  SettingsInput,
  SettingsFormDropdown,
  SettingsButton,
} from '@/shared/ui/settings-ui';

interface MemberTimeoutDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  timeoutDurationSec: string;
  setTimeoutDurationSec: (value: string) => void;
  timeoutReason: string;
  setTimeoutReason: (value: string) => void;
  isApplyingTimeout: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}

export function MemberTimeoutDialog({
  open,
  onClose,
  onSubmit,
  timeoutDurationSec,
  setTimeoutDurationSec,
  timeoutReason,
  setTimeoutReason,
  isApplyingTimeout,
  t,
}: MemberTimeoutDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent size="sm" className="bg-background border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-warning-text">
            <Clock className="w-4 h-4" />
            <span>{t('Timeout Anggota')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Anggota yang di-timeout tidak dapat mengirim pesan, membalas thread, bereaksi, atau berbicara di saluran suara.')}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 pt-1">
          <SettingsFormDropdown
            label={t('Durasi Timeout')}
            value={timeoutDurationSec}
            onChange={setTimeoutDurationSec}
            options={[
              { value: '60', label: t('60 detik') },
              { value: '300', label: t('5 menit') },
              { value: '600', label: t('10 menit') },
              { value: '3600', label: t('1 jam') },
              { value: '86400', label: t('1 hari') },
              { value: '604800', label: t('1 minggu') },
            ]}
          />
          <SettingsField label={t('Alasan (Opsional)')}>
            <SettingsInput
              value={timeoutReason}
              onChange={(e) => setTimeoutReason(e.target.value)}
              placeholder={t('cth: Spam di saluran teks')}
            />
          </SettingsField>
          <DialogFooter className="gap-2">
            <SettingsButton variant="ghost" onClick={onClose}>
              {t('Batal')}
            </SettingsButton>
            <SettingsButton type="submit" variant="primary" disabled={isApplyingTimeout}>
              {isApplyingTimeout ? t('Menerapkan...') : t('Terapkan Timeout')}
            </SettingsButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
