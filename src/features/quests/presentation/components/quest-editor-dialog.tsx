import { Plus, Pencil, Trash2, Loader2, UploadCloud } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Input } from '@/shared/ui/input';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { useTranslation } from '@/core/i18n/index';
import type { QuestItem } from '@/features/quests/data/datasources/quests-api';

export interface QuestFormValues {
  title: string;
  subtitle: string;
  category: 'activity' | 'game' | 'social' | 'profile';
  promoter: string;
  coverUrl: string;
  badge: string;
  rewardDew: number;
  target: number;
  unit: string;
  actionLabel: string;
  appId: string;
}

export interface QuestEditorDialogProps {
  isQuestModalOpen: boolean;
  setIsQuestModalOpen: (open: boolean) => void;
  editingQuest: QuestItem | null;
  isSubmittingQuest: boolean;
  questForm: QuestFormValues;
  setQuestForm: React.Dispatch<React.SetStateAction<QuestFormValues>>;
  questCoverPreview: string | null;
  questCoverFile: File | null;
  questFileInputRef: React.RefObject<HTMLInputElement | null>;
  handleQuestFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleRemoveQuestCover: () => void;
  handleSaveQuest: (e: React.FormEvent) => void | Promise<void>;
}

export function QuestEditorDialog({
  isQuestModalOpen,
  setIsQuestModalOpen,
  editingQuest,
  isSubmittingQuest,
  questForm,
  setQuestForm,
  questCoverPreview,
  questCoverFile,
  questFileInputRef,
  handleQuestFileChange,
  handleRemoveQuestCover,
  handleSaveQuest,
}: QuestEditorDialogProps) {
  const { t } = useTranslation();
  return (
    <>
        {/* ── 3. Reusable Dialog: Create / Edit Quest (Fullstack CRUD) ── */}
        <MediumDialog
          open={isQuestModalOpen}
          onOpenChange={setIsQuestModalOpen}
          icon={editingQuest ? <Pencil className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
          title={editingQuest ? t('Edit Quest Database') : t('Tambah Quest Baru ke Database')}
          onSubmit={handleSaveQuest}
          className="sm:max-w-lg"
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsQuestModalOpen(false)}
                className="h-8 text-xs cursor-pointer"
              >
                {t('Batal')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmittingQuest}
                className="h-8 px-4 text-xs font-semibold gap-1.5 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
              >
                {isSubmittingQuest && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingQuest ? t('Simpan Perubahan') : t('Tambah Quest')}</span>
              </Button>
            </>
          }
        >
          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">{t('Judul Quest')}</label>
                <Input
                  value={questForm.title}
                  onChange={(e) => setQuestForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder={t('misal: Anticeil Chess Grandmaster')}
                  className="h-8 text-xs bg-muted/40 border-border"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">{t('Deskripsi / Subtitle')}</label>
                <Input
                  value={questForm.subtitle}
                  onChange={(e) => setQuestForm((f) => ({ ...f, subtitle: e.target.value }))}
                  placeholder={t('misal: Menangkan 3 pertandingan catur bersama teman di Voice Channel.')}
                  className="h-8 text-xs bg-muted/40 border-border"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <FormDropdown
                  label={t('Kategori')}
                  value={questForm.category}
                  onChange={(val) => setQuestForm((f) => ({ ...f, category: val as any }))}
                  size="sm"
                  options={[
                    { value: 'activity', label: t('Aktivitas Video') },
                    { value: 'game', label: t('Game & Rekreasi') },
                    { value: 'social', label: t('Komunitas & Chat') },
                    { value: 'profile', label: t('Kustomisasi Profil') },
                  ]}
                />

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Promoter / Penyelenggara')}</label>
                  <Input
                    value={questForm.promoter}
                    onChange={(e) => setQuestForm((f) => ({ ...f, promoter: e.target.value }))}
                    placeholder={t('Anticeil Games')}
                    className="h-8 text-xs bg-muted/40 border-border"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Hadiah (Dew)')}</label>
                  <Input
                    type="number"
                    min="1"
                    value={questForm.rewardDew}
                    onChange={(e) => setQuestForm((f) => ({ ...f, rewardDew: Number(e.target.value) }))}
                    className="h-8 text-xs bg-muted/40 border-border"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Target')}</label>
                  <Input
                    type="number"
                    min="1"
                    value={questForm.target}
                    onChange={(e) => setQuestForm((f) => ({ ...f, target: Number(e.target.value) }))}
                    className="h-8 text-xs bg-muted/40 border-border"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Satuan')}</label>
                  <Input
                    value={questForm.unit}
                    onChange={(e) => setQuestForm((f) => ({ ...f, unit: e.target.value }))}
                    placeholder={t('menit / kali')}
                    className="h-8 text-xs bg-muted/40 border-border"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Badge (Opsional)')}</label>
                  <Input
                    value={questForm.badge}
                    onChange={(e) => setQuestForm((f) => ({ ...f, badge: e.target.value }))}
                    placeholder={t('Unggulan / Baru')}
                    className="h-8 text-xs bg-muted/40 border-border"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Teks Tombol Aksi')}</label>
                  <Input
                    value={questForm.actionLabel}
                    onChange={(e) => setQuestForm((f) => ({ ...f, actionLabel: e.target.value }))}
                    placeholder={t('Mulai Bermain')}
                    className="h-8 text-xs bg-muted/40 border-border"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">{t('App ID (Opsional)')}</label>
                <Input
                  value={questForm.appId}
                  onChange={(e) => setQuestForm((f) => ({ ...f, appId: e.target.value }))}
                  placeholder={t('anticeil-chess, youtube-watch, atau kosongkan')}
                  className="h-8 text-xs bg-muted/40 border-border"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1.5">
                  {t('Cover Image (Upload ke Cloudflare R2)')}
                </label>
                <input
                  ref={questFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleQuestFileChange}
                  className="hidden"
                />

                {questCoverPreview ? (
                  <div className="relative group rounded-xl border border-border/80 bg-muted/20 overflow-hidden p-2">
                    <div className="relative w-full h-28 rounded-lg overflow-hidden bg-scrim/60 flex items-center justify-center">
                      <img
                        src={questCoverPreview}
                        alt={t('Cover Preview')}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-scrim/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => questFileInputRef.current?.click()}
                          className="h-7 text-xs gap-1.5 shadow-md cursor-pointer"
                        >
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>{t('Ganti Gambar')}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={handleRemoveQuestCover}
                          className="h-7 text-xs gap-1.5 shadow-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('Hapus')}</span>
                        </Button>
                      </div>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-2xs text-muted-foreground px-1">
                      <span className="truncate max-w-[240px]">
                        {questCoverFile ? questCoverFile.name : t('Gambar tersimpan')}
                      </span>
                      <span className="text-xss text-success-text font-medium shrink-0">
                        {questCoverFile ? t('Pratinjau lokal • disimpan ke R2') : t('Tersimpan di Cloudflare R2')}
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => questFileInputRef.current?.click()}
                    className="w-full h-24 border-2 border-dashed border-border/70 hover:border-primary/60 rounded-xl bg-muted/20 hover:bg-muted/40 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer p-3 group"
                  >
                    <div className="p-1.5 rounded-full bg-primary/10 text-primary group-hover:scale-105 transition-transform">
                      <UploadCloud className="w-4 h-4" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-foreground">
                        {t('Klik untuk upload file gambar cover')}
                      </p>
                      <p className="text-xss text-muted-foreground">
                        {t('Format JPG, PNG, WebP, GIF. Pratinjau lokal sebelum disimpan ke Cloudflare R2.')}
                      </p>
                    </div>
                  </button>
                )}
              </div>

        </MediumDialog>
    </>
  );
}
