import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

export interface EditColonyDialogProps {
  serverToEdit?: Colony | null;
  hubToEdit?: Colony | null;
  onClose: () => void;
  editServerName?: string;
  setEditServerName?: (name: string) => void;
  editServerDesc?: string;
  setEditServerDesc?: (desc: string) => void;
  onEditServerSubmit?: (e: React.FormEvent) => void;
  t: (key: string, params?: Record<string, any>) => string;

  // Backward-compatible props
  editHubName?: string;
  setEditHubName?: (name: string) => void;
  editHubDesc?: string;
  setEditHubDesc?: (desc: string) => void;
  onEditHubSubmit?: (e: React.FormEvent) => void;
}

export function EditColonyDialog({
  serverToEdit,
  hubToEdit,
  onClose,
  editServerName,
  setEditServerName,
  editServerDesc,
  setEditServerDesc,
  onEditServerSubmit,
  t,
  editHubName,
  setEditHubName,
  editHubDesc,
  setEditHubDesc,
  onEditHubSubmit,
}: EditColonyDialogProps) {
  const targetServer = serverToEdit ?? hubToEdit;
  const serverName = editServerName ?? editHubName ?? '';
  const setServerName = setEditServerName ?? setEditHubName ?? (() => {});
  const serverDesc = editServerDesc ?? editHubDesc ?? '';
  const setServerDesc = setEditServerDesc ?? setEditHubDesc ?? (() => {});
  const handleSubmit = onEditServerSubmit ?? onEditHubSubmit ?? (() => {});

  return (
    <Dialog open={!!targetServer} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t('Ganti Nama Colony')}</DialogTitle>
            <DialogDescription>
              {t('Perbarui nama dan deskripsi colony atau workspace ini.')}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-1.5">
              <label className="text-xs font-semibold">{t('Nama Colony')}</label>
              <Input
                value={serverName}
                onChange={(e) => setServerName(e.target.value)}
                placeholder={t('Nama colony...')}
                className="text-xs"
                required
                autoFocus
              />
            </div>

            <div className="grid gap-1.5">
              <label className="text-xs font-semibold">{t('Deskripsi (Opsional)')}</label>
              <Input
                value={serverDesc}
                onChange={(e) => setServerDesc(e.target.value)}
                placeholder={t('Deskripsi colony...')}
                className="text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
            >
              {t('Batal')}
            </Button>
            <Button type="submit">
              {t('Simpan Perubahan')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Backward-compatible alias
export const EditServerDialog = EditColonyDialog;
export type EditServerDialogProps = EditColonyDialogProps;
export const EditHubDialog = EditColonyDialog;
export type EditHubDialogProps = EditColonyDialogProps;
