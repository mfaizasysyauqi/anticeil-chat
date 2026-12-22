import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n/index';
import { api } from '@/core/network/api';
import { mergeUserSettings } from '@/shared/api/user-settings/user-settings-merge';
import {
  SETTINGS_STORAGE_KEY,
  emitUserSettingsUpdated,
  readCachedUserSettings,
} from '@/shared/api/user-settings/user-settings-storage';
import type { UserSettings } from '@/shared/api/user-settings/user-settings-types';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import {
  DEFAULT_CHAT_BACKGROUND_OPACITY,
  MAX_CHAT_BACKGROUND_OPACITY,
  previewBackgroundStyle,
  compressImageForUpload,
  readChatBackground,
} from '@/shared/utils/chat-background';
import type { ChatBackgroundSettings } from '@/shared/contracts/user-settings/user-settings';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

type PreviewDevice = 'mobile' | 'tablet' | 'desktop';

const DEVICE_CLASSES: Record<PreviewDevice, string> = {
  mobile: 'aspect-[9/19] w-[190px]',
  tablet: 'aspect-[3/4] w-[300px]',
  desktop: 'aspect-[16/9] w-full',
};

export function AppearanceChatBackgroundSection() {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);
  const [saved, setSaved] = useState<ChatBackgroundSettings>(readChatBackground);
  const [draft, setDraft] = useState<ChatBackgroundSettings>(readChatBackground);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const dragRef = useRef<{ x: number; y: number; posX: number; posY: number } | null>(null);

  const draftOpacity = draft.overlayOpacity ?? DEFAULT_CHAT_BACKGROUND_OPACITY;

  const isDirty =
    pendingFile != null ||
    (draft.imageUrl ?? null) !== (saved.imageUrl ?? null) ||
    draftOpacity !== (saved.overlayOpacity ?? DEFAULT_CHAT_BACKGROUND_OPACITY);

  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  const effectivePreviewUrl = previewUrl ?? draft.imageUrl ?? null;

  const dragPositionX = draft.positionX ?? 50;
  const dragPositionY = draft.positionY ?? 50;

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!effectivePreviewUrl) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      posX: dragPositionX,
      posY: dragPositionY,
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const nextX = clampPercent(drag.posX - ((event.clientX - drag.x) / rect.width) * 100);
    const nextY = clampPercent(drag.posY - ((event.clientY - drag.y) / rect.height) * 100);

    setDraft((prev) => ({ ...prev, positionX: nextX, positionY: nextY }));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  useEffect(() => {
    const onUpdate = () => {
      const next = readChatBackground();
      setSaved(next);
      if (!isDirtyRef.current) setDraft(next);
    };

    window.addEventListener('anticeil_user_settings_updated', onUpdate);
    return () => window.removeEventListener('anticeil_user_settings_updated', onUpdate);
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('anticeil_chat_background_preview', {
        detail: isDirty
          ? {
              imageUrl: effectivePreviewUrl,
              overlayOpacity: draftOpacity,
              positionX: dragPositionX,
              positionY: dragPositionY,
            }
          : null,
      }),
    );
  }, [isDirty, effectivePreviewUrl, draftOpacity, dragPositionX, dragPositionY]);

  useEffect(
    () => () => {
      window.dispatchEvent(new CustomEvent('anticeil_chat_background_preview', { detail: null }));
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    },
    [],
  );

  const clearPendingFile = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewUrl(null);
    setPendingFile(null);
  };

  const persistSettings = async (next: ChatBackgroundSettings) => {
    const res = await api.put<UserSettings>('/v1/users/me/settings', {
      appearance: { chatBackground: next },
    });

    const current = readCachedUserSettings();
    const merged = mergeUserSettings(current, res && typeof res === 'object' ? res : current);

    const finalSettings = {
      ...merged,
      appearance: { ...merged.appearance, chatBackground: next },
    };

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(finalSettings));
    emitUserSettingsUpdated(finalSettings);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(t('Pilih file gambar.'));
      return;
    }

    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPreviewUrl(url);
    setPendingFile(file);
    setDraft((prev) => ({ ...prev, positionX: 50, positionY: 50 }));
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleSave = async () => {
    setIsSaving(true);

    try {
      let imageUrl = draft.imageUrl ?? null;

      if (pendingFile) {
        const prepared = await compressImageForUpload(pendingFile);

        if (prepared.size > MAX_FILE_BYTES) {
          toast.error(t('Ukuran gambar maksimal 10 MB.'));
          return;
        }

        const uploaded = await uploadMediaToR2(prepared, prepared.name, { scope: 'asset' });
        if (!uploaded.url) throw new Error(t('Gagal mengunggah gambar.'));
        imageUrl = uploaded.url;
      }

      const next: ChatBackgroundSettings = {
        imageUrl,
        overlayOpacity: draftOpacity,
        positionX: dragPositionX,
        positionY: dragPositionY,
      };
      await persistSettings(next);
      setSaved(next);
      setDraft(next);
      clearPendingFile();
      toast.success(t('Latar belakang chat diperbarui.'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('Gagal mengunggah gambar.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    clearPendingFile();
    setDraft(saved);
  };

  const handleRemove = () => {
    clearPendingFile();
    setDraft((prev) => ({ ...prev, imageUrl: null }));
  };

  return (
    <div className="space-y-3">
      <div className="text-2xs font-bold label-caps text-muted-foreground">
        {t('Latar Belakang Chat')}
      </div>

      <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-2xs font-semibold text-muted-foreground label-caps">
            {t('Pratinjau')}
          </div>
          <div className="flex items-center gap-0.5 rounded-lg border border-border/70 p-0.5">
            {(['mobile', 'tablet', 'desktop'] as PreviewDevice[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDevice(mode)}
                className={cn(
                  'rounded-md px-2 py-0.5 text-2xs font-semibold transition-colors cursor-pointer',
                  device === mode
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {mode === 'mobile' ? t('Ponsel') : mode === 'tablet' ? t('Tablet') : t('Desktop')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={cn(
              'relative flex items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/30 touch-none select-none transition-[width] duration-200',
              effectivePreviewUrl ? 'cursor-grab active:cursor-grabbing' : '',
              DEVICE_CLASSES[device],
            )}
            style={previewBackgroundStyle({
              imageUrl: effectivePreviewUrl,
              overlayOpacity: draftOpacity,
              positionX: dragPositionX,
              positionY: dragPositionY,
            })}
          >
            {!effectivePreviewUrl && (
              <div className="flex flex-col items-center gap-1.5 px-4 text-center text-muted-foreground">
                <ImageIcon className="size-6" />
                <span className="text-2xs">{t('Pilih gambar dulu untuk melihat pratinjau.')}</span>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-end gap-2">
              <div className="rounded-2xl rounded-bl-md bg-primary px-2.5 py-1.5 text-2xs font-semibold text-primary-foreground shadow-sm">
                {t('Contoh pesan yang dikirim')}
              </div>
              <div className="rounded-2xl rounded-br-md border border-border/70 bg-card px-2.5 py-1.5 text-2xs text-foreground shadow-sm">
                {t('Contoh balasan teman')}
              </div>
            </div>
          </div>
        </div>

        {effectivePreviewUrl && (
          <div className="text-center text-2xs text-muted-foreground">
            {t('Geser gambar untuk mengatur posisi, lalu simpan.')}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isSaving}
            onClick={() => inputRef.current?.click()}
            className="h-8 text-xs font-semibold cursor-pointer"
          >
            <Upload className="size-3.5" />
            {draft.imageUrl || pendingFile ? t('Ganti') : t('Pilih gambar')}
          </Button>

          {(draft.imageUrl || pendingFile) && (
            <button
              type="button"
              onClick={handleRemove}
              className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-colors cursor-pointer"
              title={t('Hapus')}
            >
              <Trash2 className="size-3.5" />
            </button>
          )}

          <span className="ml-auto text-2xs text-muted-foreground">
            {t('PNG/JPG, maksimal 10 MB.')}
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-foreground">
            <span>{t('Kegelapan overlay')}</span>
            <span className="text-muted-foreground">{draftOpacity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={MAX_CHAT_BACKGROUND_OPACITY}
            step={5}
            value={draftOpacity}
            onChange={(event) =>
              setDraft((prev) => ({ ...prev, overlayOpacity: Number(event.target.value) }))
            }
            className="w-full accent-primary cursor-pointer"
          />
          <div className="text-2xs text-muted-foreground">
            {t('Overlay hitam di atas gambar agar teks pesan tetap terbaca.')}
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      </div>

      {isDirty && (
        <div className="fixed inset-x-0 bottom-4 z-[80] flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-border bg-card/95 px-3 py-2 shadow-xl backdrop-blur">
            <span className="text-xs font-medium text-muted-foreground">
              {t('Perubahan belum disimpan')}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={isSaving}
              onClick={handleCancel}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              {t('Batalkan')}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSaving}
              onClick={() => void handleSave()}
              className="h-8 text-xs font-bold cursor-pointer"
            >
              {isSaving && <Loader2 className="size-3.5 animate-spin" />}
              {isSaving ? t('Menyimpan...') : t('Simpan')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function clampPercent(value: number): number {
  return Math.min(Math.max(Math.round(value), 0), 100);
}
