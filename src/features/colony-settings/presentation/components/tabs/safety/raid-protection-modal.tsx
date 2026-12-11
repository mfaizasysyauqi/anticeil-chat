import { ShieldAlert } from 'lucide-react';
import { SettingsButton } from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import type { SafetyModalsProps } from '@/features/colony-settings/presentation/components/tabs/safety/safety-modal-types';

type RaidProtectionModalProps = Pick<SafetyModalsProps, 'activeModal' | 'onCloseModal' | 'isSaving' | 'onSaveSettings' | 'raidProtection' | 'setRaidProtection' | 't'>;

export function RaidProtectionModal({
  activeModal,
  onCloseModal,
  isSaving,
  onSaveSettings,
  raidProtection,
  setRaidProtection,
  t,
}: RaidProtectionModalProps) {
  return (
    <Dialog open={activeModal === 'raid'} onOpenChange={(open) => !open && onCloseModal()}>
      <DialogContent size="md" className="bg-background border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-primary">
            <ShieldAlert className="w-4 h-4" />
            <span>{t('Raid Protection and CAPTCHA')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Lindungi colony Anda dari serangan bot otomatis dan gelombang join masif.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 divide-y divide-border/50">
          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Require CAPTCHA for suspicious joins')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Wajibkan verifikasi Cloudflare Turnstile saat mendeteksi aktivitas join mencurigakan.')}
              </span>
            </div>
            <Switch
              checked={raidProtection.captchaOnJoin}
              onCheckedChange={(val) => setRaidProtection((p) => ({ ...p, captchaOnJoin: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Automated Raid Alerts to moderators')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Kirim notifikasi instan ke admin jika laju join melebihi ambang batas normal.')}
              </span>
            </div>
            <Switch
              checked={raidProtection.raidAlerts}
              onCheckedChange={(val) => setRaidProtection((p) => ({ ...p, raidAlerts: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Auto-pause invites during sudden influx')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Jeda seluruh tautan undangan secara otomatis jika terdeteksi serangan raid.')}
              </span>
            </div>
            <Switch
              checked={raidProtection.autoPauseInvites}
              onCheckedChange={(val) => setRaidProtection((p) => ({ ...p, autoPauseInvites: val }))}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <SettingsButton variant="ghost" onClick={onCloseModal}>
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            onClick={() => onSaveSettings('Raid Protection')}
            disabled={isSaving}
          >
            {isSaving ? t('Menyimpan...') : t('Simpan')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
