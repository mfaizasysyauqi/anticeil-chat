import { Edit3, Check, Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { useTranslation } from '@/core/i18n/index';
import { AppAssetInput } from '@/features/ant-apps/presentation/components/antapp-form-modal';
import type { AppEditFormState, AppEditFormSetter } from '@/features/ant-apps/presentation/hooks/use-antapp-detail';

export interface AntAppDetailEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: AppEditFormState;
  setForm: AppEditFormSetter;
  isUploadingLogo: boolean;
  isUploadingBanner: boolean;
  onUploadAsset: (field: 'logoUrl' | 'bannerImage', file?: File) => Promise<void>;
  isSaving: boolean;
  onSave: () => void;
}

export function AntAppDetailEditDialog({
  open,
  onOpenChange,
  form,
  setForm,
  isUploadingLogo,
  isUploadingBanner,
  onUploadAsset,
  isSaving,
  onSave,
}: AntAppDetailEditDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="wide">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-foreground font-bold text-lg">
            <Edit3 className="size-5 text-primary" />
            <span>{t('Edit Detail AntApp')}</span>
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[70vh] pr-3">
          <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground block">{t('Judul AntApp')}</label>
            <Input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={t('Nama aplikasi...')}
              className="bg-background/80"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground block">{t('Kategori')}</label>
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as any }))}
                className="w-full h-9 rounded-md border border-input-border bg-background/80 px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground"
              >
                <option value="entertainment">{t('Hiburan')}</option>
                <option value="game">{t('Game')}</option>
                <option value="productivity">{t('Utilitas & Produktivitas')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground block">{t('Bahasa (Dipisah koma)')}</label>
              <Input
                value={form.supportedLanguages}
                onChange={(e) => setForm((prev) => ({ ...prev, supportedLanguages: e.target.value }))}
                placeholder={t('Bahasa Indonesia, English (US)')}
                className="bg-background/80"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AppAssetInput
              label={t('Logo AntApp (Opsional)')}
              value={form.logoUrl}
              isUploading={isUploadingLogo}
              onChange={(val) => setForm((prev) => ({ ...prev, logoUrl: val }))}
              onUpload={(file) => onUploadAsset('logoUrl', file)}
            />
            <AppAssetInput
              label={t('Banner AntApp (Opsional)')}
              value={form.bannerImage}
              isUploading={isUploadingBanner}
              onChange={(val) => setForm((prev) => ({ ...prev, bannerImage: val }))}
              onUpload={(file) => onUploadAsset('bannerImage', file)}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground block">{t('Deskripsi Singkat')}</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder={t('Deskripsi singkat yang tampil di kartu aplikasi...')}
              className="w-full rounded-md border border-input-border bg-background/80 px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground block">{t('Overview Lengkap (Apa Itu Aplikasi Ini?)')}</label>
            <textarea
              rows={3}
              value={form.overviewLong}
              onChange={(e) => setForm((prev) => ({ ...prev, overviewLong: e.target.value }))}
              placeholder={t('Penjelasan detail apa itu aplikasi ini...')}
              className="w-full rounded-md border border-input-border bg-background/80 px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground block">{t('Cara Menggunakan')}</label>
            <textarea
              rows={2}
              value={form.howToPlay}
              onChange={(e) => setForm((prev) => ({ ...prev, howToPlay: e.target.value }))}
              placeholder={t('Panduan cara menggunakan atau bermain...')}
              className="w-full rounded-md border border-input-border bg-background/80 px-3 py-2 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring text-foreground resize-none"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-border/50">
            <span className="text-xs font-semibold text-muted-foreground block">
              {t('Tautan Eksternal (Opsional — hanya tampil jika diisi)')}
            </span>
            <Input
              value={form.termsUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, termsUrl: e.target.value }))}
              placeholder={t('URL Ketentuan Layanan (Opsional)')}
              type="url"
              className="bg-background/80 text-xs"
            />
            <Input
              value={form.privacyUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, privacyUrl: e.target.value }))}
              placeholder={t('URL Kebijakan Privasi (Opsional)')}
              type="url"
              className="bg-background/80 text-xs"
            />
            <Input
              value={form.supportUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, supportUrl: e.target.value }))}
              placeholder={t('URL Pusat Bantuan (Opsional)')}
              type="url"
              className="bg-background/80 text-xs"
            />
          </div>
        </div>
        </ScrollArea>

        <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
            className="cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onSave}
            disabled={isSaving}
            className="cursor-pointer gap-2"
          >
            {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            <span>{t('Simpan Perubahan')}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
