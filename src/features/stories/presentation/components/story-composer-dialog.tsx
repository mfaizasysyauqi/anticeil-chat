import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import type {
  StoryCreatePayload,
  StoryItem,
  StoryPrivacy,
} from '@/features/stories/domain/entities/story';

export interface StoryComposerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: StoryCreatePayload) => Promise<StoryItem>;
}

const MAX_CAPTION = 280;

export function StoryComposerDialog({ open, onOpenChange, onCreate }: StoryComposerDialogProps) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [privacy, setPrivacy] = useState<StoryPrivacy>('friends');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (open) return;
    setFile(null);
    setCaption('');
    setPrivacy('friends');
  }, [open]);

  const isVideo = Boolean(file?.type.startsWith('video/'));

  const submit = async () => {
    if (!file || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const uploaded = await uploadMediaToR2(file, file.name, { scope: 'personal' });
      if (!uploaded.url) throw new Error(t('Gagal mengunggah media.'));

      await onCreate({
        mediaUrl: uploaded.url,
        mediaKey: uploaded.s3Key,
        mediaType: isVideo ? 'video' : 'image',
        caption: caption.trim(),
        privacy,
      });

      toast.success(t('Status dibagikan.'));
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : t('Gagal membagikan status.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{t('Status Baru')}</DialogTitle>
          <DialogDescription>
            {t('Bagikan foto atau video singkat - hilang otomatis setelah 24 jam.')}
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-3">
          <Input
            thin
            type="file"
            accept="image/*,video/*"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
          />

          {previewUrl && (
            <div className="flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-black/40">
              {isVideo ? (
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <img
                  src={previewUrl}
                  alt={t('Pratinjau status')}
                  className="max-h-full max-w-full object-contain"
                />
              )}
            </div>
          )}

          <div className="space-y-1">
            <Input
              thin
              value={caption}
              maxLength={MAX_CAPTION}
              onChange={(event) => setCaption(event.target.value)}
              placeholder={t('Tambah caption...')}
            />
            <p className="text-right text-2xs text-muted-foreground">
              {caption.length}/{MAX_CAPTION}
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-2xs font-medium text-foreground" htmlFor="story-privacy">
              {t('Siapa yang bisa melihat')}
            </label>
            <select
              id="story-privacy"
              value={privacy}
              onChange={(event) => setPrivacy(event.target.value as StoryPrivacy)}
              className="h-8 w-full cursor-pointer rounded-md border border-border bg-input px-2 text-xs text-foreground"
            >
              <option value="friends">{t('Teman')}</option>
              <option value="everyone">{t('Semua orang')}</option>
            </select>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            loading={isSubmitting}
            disabled={!file || isSubmitting}
            onClick={() => void submit()}
            className="h-8 text-xs font-semibold cursor-pointer"
          >
            {t('Bagikan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
