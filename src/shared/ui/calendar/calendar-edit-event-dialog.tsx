import React from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';

export interface CalendarEditEventDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editTitle: string;
  setEditTitle: (value: string) => void;
  editDescription: string;
  setEditDescription: (value: string) => void;
  editType: 'meeting' | 'task' | 'activity';
  setEditType: (value: 'meeting' | 'task' | 'activity') => void;
  editDate: string;
  setEditDate: (value: string) => void;
  editTime: string;
  setEditTime: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CalendarEditEventDialog({
  isOpen,
  onOpenChange,
  editTitle,
  setEditTitle,
  editDescription,
  setEditDescription,
  editType,
  setEditType,
  editDate,
  setEditDate,
  editTime,
  setEditTime,
  onSubmit,
}: CalendarEditEventDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogTitle className="text-lg font-bold text-foreground">{t('Edit Agenda')}</DialogTitle>
        <form onSubmit={onSubmit} className="space-y-4 mt-2">
          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">{t('Judul Agenda')}</label>
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder={t('Contoh: Rapat Mingguan Developer')}
              className="bg-muted/40 border-border"
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">{t('Tipe Agenda')}</label>
            <Select value={editType} onValueChange={(val: any) => setEditType(val)}>
              <SelectTrigger className="bg-muted/40 border-border text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="meeting">{t('Video Call / Meeting')}</SelectItem>
                <SelectItem value="task">{t('Tugas / Task')}</SelectItem>
                <SelectItem value="activity">{t('Aktivitas / Event')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{t('Tanggal')}</label>
              <Input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="bg-muted/40 border-border text-xs"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted-foreground block mb-1">{t('Waktu (WIB)')}</label>
              <Input
                type="time"
                value={editTime}
                onChange={(e) => setEditTime(e.target.value)}
                className="bg-muted/40 border-border text-xs"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">{t('Deskripsi (Opsional)')}</label>
            <Input
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder={t('Tuliskan catatan singkat...')}
              className="bg-muted/40 border-border text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              {t('Batal')}
            </Button>
            <Button type="submit" size="sm" className="text-xs font-bold bg-primary text-primary-foreground">
              {t('Simpan Perubahan')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
