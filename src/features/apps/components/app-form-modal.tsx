import React from 'react';
import { Code2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useTranslation } from '@/core/i18n';

export interface AppFormState {
  title: string;
  description: string;
  category: 'productivity' | 'game' | 'entertainment';
  launchUrl: string;
  visibility: 'private' | 'public';
  logoUrl: string;
  bannerImage: string;
  termsUrl: string;
  privacyUrl: string;
  supportUrl: string;
}

export const EMPTY_APP_FORM: AppFormState = {
  title: '',
  description: '',
  category: 'productivity',
  launchUrl: '',
  visibility: 'private',
  logoUrl: '',
  bannerImage: '',
  termsUrl: '',
  privacyUrl: '',
  supportUrl: '',
};

interface AppAssetInputProps {
  label: string;
  value: string;
  isUploading: boolean;
  onChange: (val: string) => void;
  onUpload: (file?: File) => void;
}

export function AppAssetInput({
  label,
  value,
  isUploading,
  onChange,
  onUpload,
}: AppAssetInputProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-foreground block">{label}</label>
      <div className="flex items-center gap-1.5">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://..."
          className="bg-background text-xs flex-1"
        />
        <label className="h-9 px-2.5 inline-flex items-center gap-1 rounded-md border border-input bg-background hover:bg-accent text-xs font-medium cursor-pointer shrink-0">
          <Upload className="w-3.5 h-3.5" />
          <span>{isUploading ? '...' : t('Upload')}</span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={isUploading}
            onChange={(e) => onUpload(e.target.files?.[0])}
          />
        </label>
      </div>
    </div>
  );
}

export interface AppFormModalProps {
  open: boolean;
  editingAppId: string | null;
  form: AppFormState;
  setForm: React.Dispatch<React.SetStateAction<AppFormState>>;
  isUploadingLogo: boolean;
  isUploadingBanner: boolean;
  onUploadAsset: (field: 'logoUrl' | 'bannerImage', file?: File) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function AppFormModal({
  open,
  editingAppId,
  form,
  setForm,
  isUploadingLogo,
  isUploadingBanner,
  onUploadAsset,
  onSubmit,
  onClose,
}: AppFormModalProps) {
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent className="max-w-lg bg-card border-border p-6 rounded-2xl shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-foreground flex items-center gap-2">
            <Code2 className="w-5 h-5 text-primary" />
            <span>{editingAppId ? t('Edit Aplikasi') : t('Daftarkan Aplikasi Baru')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Aplikasi yang Anda buat akan tersedia di Anticeil untuk diuji coba langsung atau dibagikan ke komunitas.')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4 pt-2">
          <ScrollArea className="max-h-[65vh] pr-3">
            <div className="space-y-4 pb-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Nama Aplikasi')}</label>
            <Input
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={t('Contoh: Kuis Komunitas, Bot Musik...')}
              required
              className="bg-background"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Deskripsi Singkat')}</label>
            <Input
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder={t('Apa fungsi atau tujuan aplikasi ini?')}
              className="bg-background"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">{t('Kategori')}</label>
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as any }))}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground focus:outline-none cursor-pointer"
              >
                <option value="productivity">{t('Utilitas & Produktivitas')}</option>
                <option value="game">{t('Game')}</option>
                <option value="entertainment">{t('Hiburan')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">{t('Visibilitas Awal')}</label>
              <select
                value={form.visibility}
                onChange={(e) => setForm((prev) => ({ ...prev, visibility: e.target.value as any }))}
                className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs text-foreground focus:outline-none cursor-pointer"
              >
                <option value="private">{t('Private (Hanya Anda)')}</option>
                <option value="public">{t('Public (Bisa Dicari)')}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {t('URL Web App / Embed (Opsional)')}
            </label>
            <Input
              value={form.launchUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, launchUrl: e.target.value }))}
              placeholder="https://aplikasi-anda.vercel.app"
              type="url"
              className="bg-background font-mono text-xs"
            />
            <span className="text-[10px] text-muted-foreground block">
              {t('Dapat berupa URL web app yang akan dijalankan langsung di layar panggung Anticeil.')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <AppAssetInput
              label={t('Logo Aplikasi (Opsional)')}
              value={form.logoUrl}
              isUploading={isUploadingLogo}
              onChange={(val) => setForm((prev) => ({ ...prev, logoUrl: val }))}
              onUpload={(file) => onUploadAsset('logoUrl', file)}
            />
            <AppAssetInput
              label={t('Banner Aplikasi (Opsional)')}
              value={form.bannerImage}
              isUploading={isUploadingBanner}
              onChange={(val) => setForm((prev) => ({ ...prev, bannerImage: val }))}
              onUpload={(file) => onUploadAsset('bannerImage', file)}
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
              className="bg-background text-xs"
            />
            <Input
              value={form.privacyUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, privacyUrl: e.target.value }))}
              placeholder={t('URL Kebijakan Privasi (Opsional)')}
              type="url"
              className="bg-background text-xs"
            />
            <Input
              value={form.supportUrl}
              onChange={(e) => setForm((prev) => ({ ...prev, supportUrl: e.target.value }))}
              placeholder={t('URL Pusat Bantuan (Opsional)')}
              type="url"
              className="bg-background text-xs"
            />
          </div>
            </div>
          </ScrollArea>

          <DialogFooter className="pt-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="cursor-pointer">
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold cursor-pointer"
            >
              {editingAppId ? t('Simpan Perubahan') : t('Simpan & Daftarkan')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
