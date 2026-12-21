import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from '@/core/i18n';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { OptionSelect } from './studio-ui';

const SEGMENT_POSITIONS = [
  { value: 'bottom', hint: 'Bawah' },
  { value: 'center', hint: 'Tengah' },
  { value: 'top', hint: 'Atas' },
] as const;

export interface SubtitleSegment {
  start: string;
  end: string;
  position: string;
}

export interface SubtitleSegmentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  segments: SubtitleSegment[];
  onChange: (segments: SubtitleSegment[]) => void;
}

export function SubtitleSegmentsDialog({
  open,
  onOpenChange,
  segments,
  onChange,
}: SubtitleSegmentsDialogProps) {
  const { t } = useTranslation();

  const updateSegment = (index: number, patch: Partial<SubtitleSegment>) => {
    onChange(segments.map((segment, i) => (i === index ? { ...segment, ...patch } : segment)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('Posisi subtitle per bagian')}</DialogTitle>
          <DialogDescription>
            {t('Atur posisi subtitle untuk rentang waktu tertentu (opsional).')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-2">
          {segments.length === 0 && (
            <p className="py-4 text-center text-2xs text-muted-foreground">
              {t('Belum ada bagian. Posisi global dipakai untuk seluruh klip.')}
            </p>
          )}

          {segments.map((segment, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <Input
                thin
                type="number"
                placeholder={t('Mulai')}
                value={segment.start}
                onChange={(event) => updateSegment(index, { start: event.target.value })}
                className="w-16"
              />
              <span className="text-2xs text-muted-foreground">-</span>
              <Input
                thin
                type="number"
                placeholder={t('Selesai')}
                value={segment.end}
                onChange={(event) => updateSegment(index, { end: event.target.value })}
                className="w-16"
              />
              <div className="min-w-0 flex-1">
                <OptionSelect
                  options={SEGMENT_POSITIONS}
                  value={segment.position}
                  onValueChange={(value) => updateSegment(index, { position: value })}
                />
              </div>
              <Button
                type="button"
                size="icon-xs"
                variant="outline"
                aria-label={t('Hapus bagian')}
                onClick={() => onChange(segments.filter((_, i) => i !== index))}
              >
                <Trash2 />
              </Button>
            </div>
          ))}

          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => onChange([...segments, { start: '0', end: '30', position: 'bottom' }])}
          >
            <Plus />
            {t('Tambah bagian')}
          </Button>
        </DialogBody>

        <DialogFooter>
          <Button size="sm" onClick={() => onOpenChange(false)}>
            {t('Selesai')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
