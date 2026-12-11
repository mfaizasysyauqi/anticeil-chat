import { Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';

interface ClearDmHistoryDialogProps {
  clearTargetDm: { id: string; peerId?: string | null; name: string } | null;
  onClose: () => void;
  onConfirm: () => void;
  isClearingDm: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ClearDmHistoryDialog({
  clearTargetDm,
  onClose,
  onConfirm,
  isClearingDm,
  t,
}: ClearDmHistoryDialogProps) {
  return (
    <Dialog open={Boolean(clearTargetDm)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2 text-destructive">
            <Trash2 className="w-4 h-4" />
            <span>{t('Hapus Riwayat DM')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
            {t('Seluruh riwayat pesan di percakapan ini akan dihapus untuk Anda dan cache lokal dibersihkan. Lawan bicara tetap dapat melihat riwayatnya kecuali mereka juga menghapusnya.')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isClearingDm}
            onClick={onClose}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isClearingDm}
            onClick={onConfirm}
            className="text-xs font-semibold cursor-pointer"
          >
            {isClearingDm ? t('Menghapus...') : t('Hapus Riwayat')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
