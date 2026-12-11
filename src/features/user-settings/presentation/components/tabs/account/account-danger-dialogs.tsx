import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { useTranslation } from '@/core/i18n/index';

export interface AccountDisableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDisabling: boolean;
  onConfirm: () => void;
}

export function AccountDisableDialog({
  open,
  onOpenChange,
  isDisabling,
  onConfirm,
}: AccountDisableDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-foreground">
            {t('Nonaktifkan Akun Anda?')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-2 leading-relaxed">
            {t(
              'Akun Anda akan dinonaktifkan sementara. Teman tidak dapat menghubungi Anda dan Anda akan dikeluarkan dari sesi saat ini. Anda dapat mengaktifkannya kembali sewaktu-waktu dengan login ulang.',
            )}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isDisabling}
            onClick={() => onOpenChange(false)}
            className="h-9 text-xs font-semibold"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isDisabling}
            onClick={onConfirm}
            className="h-9 text-xs font-bold bg-warning-solid hover:bg-warning-solid/90 text-warning-foreground cursor-pointer"
          >
            {isDisabling ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                {t('Menonaktifkan...')}
              </>
            ) : (
              t('Nonaktifkan Akun')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface AccountDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isDeleting: boolean;
  password: string;
  setPassword: (v: string) => void;
  onConfirm: () => void;
}

export function AccountDeleteDialog({
  open,
  onOpenChange,
  isDeleting,
  password,
  setPassword,
  onConfirm,
}: AccountDeleteDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" className="bg-card border-destructive/30 text-foreground">
        <DialogHeader>
          <div className="flex items-center gap-2 text-destructive mb-1">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            <DialogTitle className="text-base font-bold text-destructive">
              {t('Hapus Akun Secara Permanen?')}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed space-y-2">
            <p>
              {t(
                'Tindakan ini bersifat PERMANEN dan tidak dapat dibatalkan. Seluruh riwayat pesan, colonies/colony, profil, dan data terkait akan dihapus secara menyeluruh dari sistem.',
              )}
            </p>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 my-2">
          <label className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider block">
            {t('Konfirmasi Password Akun')}
          </label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t('Ketik password Anda untuk konfirmasi')}
            className="text-xs h-9 bg-input border-border text-foreground"
            autoComplete="current-password"
          />
        </div>

        <DialogFooter className="mt-4 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isDeleting}
            onClick={() => onOpenChange(false)}
            className="h-9 text-xs font-semibold"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isDeleting}
            onClick={onConfirm}
            className="h-9 text-xs font-bold bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground cursor-pointer shadow-xs"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                {t('Menghapus...')}
              </>
            ) : (
              t('Hapus Akun Permanen')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
