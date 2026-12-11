import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';

interface GroupDmLeaveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  t: (key: string) => string;
}

export function GroupDmLeaveDialog({
  open,
  onOpenChange,
  onConfirm,
  t,
}: GroupDmLeaveDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" className="p-5 gap-4">
        <DialogHeader>
          <DialogTitle className="text-sm font-bold text-foreground">
            {t('Tinggalkan Grup')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
            {t('Apakah Anda yakin ingin meninggalkan grup ini? Anda tidak akan menerima pesan baru dari grup ini lagi.')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onConfirm}
            className="text-xs font-bold cursor-pointer"
          >
            {t('Tinggalkan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
