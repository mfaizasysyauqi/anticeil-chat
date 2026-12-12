import React from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n';

export interface AssignmentEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editTitle: string;
  setEditTitle: (title: string) => void;
  editDescription: string;
  setEditDescription: (description: string) => void;
  editPriority: 'low' | 'medium' | 'high' | 'urgent';
  setEditPriority: (priority: 'low' | 'medium' | 'high' | 'urgent') => void;
  editColumnId: 'todo' | 'in_progress' | 'review' | 'done';
  setEditColumnId: (columnId: 'todo' | 'in_progress' | 'review' | 'done') => void;
  editDueDate: string;
  setEditDueDate: (dueDate: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function AssignmentEditDialog({
  open,
  onOpenChange,
  editTitle,
  setEditTitle,
  editDescription,
  setEditDescription,
  editPriority,
  setEditPriority,
  editColumnId,
  setEditColumnId,
  editDueDate,
  setEditDueDate,
  onSubmit,
}: AssignmentEditDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold">{t('Edit Tugas')}</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Perbarui detail tugas papan Kanban ini.')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-3.5 pt-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground/80">{t('Judul Tugas')}</label>
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder={t('Judul tugas...')}
              className="h-9 text-xs bg-muted/40 border-border"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground/80">{t('Deskripsi')}</label>
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              placeholder={t('Deskripsi tugas opsional...')}
              rows={3}
              className="w-full rounded-md border border-border bg-muted/40 px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground/80">{t('Status')}</label>
              <Select
                value={editColumnId}
                onValueChange={(val: 'todo' | 'in_progress' | 'review' | 'done') => setEditColumnId(val)}
              >
                <SelectTrigger className="h-9 text-xs bg-muted/40 border-border">
                  <SelectValue placeholder={t('Pilih status')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">{t('To Do')}</SelectItem>
                  <SelectItem value="in_progress">{t('In Progress')}</SelectItem>
                  <SelectItem value="review">{t('Review')}</SelectItem>
                  <SelectItem value="done">{t('Done')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground/80">{t('Prioritas')}</label>
              <Select
                value={editPriority}
                onValueChange={(val: 'low' | 'medium' | 'high' | 'urgent') => setEditPriority(val)}
              >
                <SelectTrigger className="h-9 text-xs bg-muted/40 border-border">
                  <SelectValue placeholder={t('Pilih prioritas')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">{t('Low')}</SelectItem>
                  <SelectItem value="medium">{t('Medium')}</SelectItem>
                  <SelectItem value="high">{t('High')}</SelectItem>
                  <SelectItem value="urgent">{t('Urgent')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground/80">{t('Tenggat Waktu')}</label>
            <Input
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              className="h-9 text-xs bg-muted/40 border-border text-foreground"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="h-8 text-xs cursor-pointer"
            >
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!editTitle.trim()}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              {t('Simpan Perubahan')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
