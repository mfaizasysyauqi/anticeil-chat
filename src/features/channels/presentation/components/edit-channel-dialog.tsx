import React from 'react';
import { Hash, Volume2, MessagesSquare, Megaphone, Podcast } from 'lucide-react';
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
import { cn } from '@/shared/utils/index';
import type { ColonyChannel, ColonyChannelType } from '@/features/chat/domain/entities/chat-types';

export interface EditChannelDialogProps {
  channelToEdit: ColonyChannel | null;
  onClose: () => void;
  editChannelType: ColonyChannelType;
  setEditChannelType: (type: ColonyChannelType) => void;
  editChannelName: string;
  setEditChannelName: (name: string) => void;
  editChannelDesc: string;
  setEditChannelDesc: (desc: string) => void;
  onEditChannelSubmit: (e: React.FormEvent) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EditChannelDialog({
  channelToEdit,
  onClose,
  editChannelType,
  setEditChannelType,
  editChannelName,
  setEditChannelName,
  editChannelDesc,
  setEditChannelDesc,
  onEditChannelSubmit,
  t,
}: EditChannelDialogProps) {
  return (
    <Dialog open={!!channelToEdit} onOpenChange={(open) => !open && onClose()}>
      <DialogContent size="md">
        <form onSubmit={onEditChannelSubmit}>
          <DialogHeader>
            <DialogTitle>{t('Edit Channel')}</DialogTitle>
            <DialogDescription>
              {t('Perbarui nama dan deskripsi topik channel.')}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-1.5">
              <label className="text-xs font-semibold">{t('Tipe Channel')}</label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => setEditChannelType('text')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer',
                    editChannelType === 'text'
                      ? 'bg-primary/10 border-primary text-primary font-semibold'
                      : 'border-border/60 text-muted-foreground hover:bg-muted/50'
                  )}
                >
                  <Hash className="w-4 h-4" />
                  <span>{t('Text')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditChannelType('voice')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer',
                    editChannelType === 'voice'
                      ? 'bg-primary/10 border-primary text-primary font-semibold'
                      : 'border-border/60 text-muted-foreground hover:bg-muted/50'
                  )}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{t('Voice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditChannelType('forum')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer',
                    editChannelType === 'forum'
                      ? 'bg-primary/10 border-primary text-primary font-semibold'
                      : 'border-border/60 text-muted-foreground hover:bg-muted/50'
                  )}
                >
                  <MessagesSquare className="w-4 h-4" />
                  <span>{t('Forum')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditChannelType('announcement')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer',
                    editChannelType === 'announcement'
                      ? 'bg-primary/10 border-primary text-primary font-semibold'
                      : 'border-border/60 text-muted-foreground hover:bg-muted/50'
                  )}
                >
                  <Megaphone className="w-4 h-4" />
                  <span>{t('Announce')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditChannelType('stage')}
                  className={cn(
                    'flex flex-col items-center gap-1.5 p-2 rounded-lg border text-xs font-medium transition-all cursor-pointer',
                    editChannelType === 'stage'
                      ? 'bg-primary/10 border-primary text-primary font-semibold'
                      : 'border-border/60 text-muted-foreground hover:bg-muted/50'
                  )}
                >
                  <Podcast className="w-4 h-4" />
                  <span>{t('Stage')}</span>
                </button>
              </div>
            </div>

            <div className="grid gap-1.5">
              <label className="text-xs font-semibold">{t('Nama Channel')}</label>
              <Input
                value={editChannelName}
                onChange={(e) => setEditChannelName(e.target.value)}
                className="text-xs"
                required
              />
            </div>

            <div className="grid gap-1.5">
              <label className="text-xs font-semibold">{t('Deskripsi')}</label>
              <Input
                value={editChannelDesc}
                onChange={(e) => setEditChannelDesc(e.target.value)}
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
