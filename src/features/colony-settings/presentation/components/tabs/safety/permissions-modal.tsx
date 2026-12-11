import { ShieldCheck } from 'lucide-react';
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

type PermissionsModalProps = Pick<SafetyModalsProps, 'activeModal' | 'onCloseModal' | 'isSaving' | 'onSaveSettings' | 'permissions' | 'setPermissions' | 't'>;

export function PermissionsModal({
  activeModal,
  onCloseModal,
  isSaving,
  onSaveSettings,
  permissions,
  setPermissions,
  t,
}: PermissionsModalProps) {
  return (
    <Dialog open={activeModal === 'permissions'} onOpenChange={(open) => !open && onCloseModal()}>
      <DialogContent size="md" className="bg-background border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-destructive">
            <ShieldCheck className="w-4 h-4" />
            <span>{t('Permissions Security')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Pengaturan keamanan hak akses krusial untuk mencegah penyalahgunaan peran.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 divide-y divide-border/50">
          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Restrict @everyone role mention permission')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Hanya moderator dan admin yang diizinkan melakukan mention @everyone.')}
              </span>
            </div>
            <Switch
              checked={permissions.restrictEveryoneMention}
              onCheckedChange={(val) => setPermissions((p) => ({ ...p, restrictEveryoneMention: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Disable attachment uploads for unverified accounts')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Cegah akun tamu atau akun tanpa verifikasi mengunggah file media.')}
              </span>
            </div>
            <Switch
              checked={permissions.disableUploadsUnverified}
              onCheckedChange={(val) => setPermissions((p) => ({ ...p, disableUploadsUnverified: val }))}
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="space-y-0.5 pr-2">
              <span className="text-xs font-semibold text-foreground block">
                {t('Require 2FA for moderation actions')}
              </span>
              <span className="text-2xs text-muted-foreground block">
                {t('Wajibkan autentikasi dua faktor untuk kick, ban, dan modifikasi peran.')}
              </span>
            </div>
            <Switch
              checked={permissions.require2faModeration}
              onCheckedChange={(val) => setPermissions((p) => ({ ...p, require2faModeration: val }))}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <SettingsButton variant="ghost" onClick={onCloseModal}>
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            onClick={() => onSaveSettings('Permissions')}
            disabled={isSaving}
          >
            {isSaving ? t('Menyimpan...') : t('Simpan')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
