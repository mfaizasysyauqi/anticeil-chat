import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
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
  compressImageForUpload,
  readChatBackground,
} from '@/shared/utils/chat-background';
import type { ChatBackgroundSettings } from '@/shared/contracts/user-settings/user-settings';

const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function AppearanceChatBackgroundSection() {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [background, setBackground] = useState<ChatBackgroundSettings>(readChatBackground);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const onUpdate = () => setBackground(readChatBackground());
    window.addEventListener('anticeil_user_settings_updated', onUpdate);
    return () => window.removeEventListener('anticeil_user_settings_updated', onUpdate);
  }, []);

  const persist = async (next: ChatBackgroundSettings) => {
    setBackground(next);

    try {
      const res = await api.put<UserSettings>('/v1/users/me/settings', {
        appearance: { chatBackground: next },
      });

      const current = readCachedUserSettings();
      const merged = mergeUserSettings(
        current,
        res && typeof res === 'object' ? res : current,
      );

      const finalSettings = {
        ...merged,
        appearance: { ...merged.appearance, chatBackground: next },
      };

      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(finalSettings));
      emitUserSettingsUpdated(finalSettings);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t('Gagal menyimpan latar belakang chat.'),
      );
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error(t('Pilih file gambar.'));
      return;
    }

    setIsUploading(true);

    try {
      const prepared = await compressImageForUpload(file);

      if (prepared.size > MAX_FILE_BYTES) {
        toast.error(t('Ukuran gambar maksimal 10 MB.'));
        return;
      }

      const uploaded = await uploadMediaToR2(prepared, prepared.name, { scope: 'asset' });
      if (!uploaded.url) throw new Error(t('Gagal mengunggah gambar.'));

      await persist({ ...background, imageUrl: uploaded.url });
      toast.success(t('Latar belakang chat diperbarui.'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('Gagal mengunggah gambar.'));
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const opacity = background.overlayOpacity ?? DEFAULT_CHAT_BACKGROUND_OPACITY;

  return (
    <div className="space-y-3">
      <div className="text-2xs font-bold label-caps text-muted-foreground">
        {t('Latar Belakang Chat')}
      </div>

      <div className="rounded-xl border border-border/70 bg-card p-3.5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-lg border border-border/60 bg-muted/40 overflow-hidden flex items-center justify-center shrink-0">
            {background.imageUrl ? (
              <img src={background.imageUrl} alt="" className="size-full object-cover" />
            ) : (
              <ImageIcon className="size-5 text-muted-foreground" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-foreground">{t('Gambar latar chat')}</div>
            <div className="text-2xs text-muted-foreground">{t('PNG/JPG, maksimal 5 MB.')}</div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isUploading}
              onClick={() => inputRef.current?.click()}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              {isUploading ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Upload className="size-3.5" />
              )}
              {isUploading
                ? t('Mengunggah...')
                : background.imageUrl
                  ? t('Ganti')
                  : t('Pilih gambar')}
            </Button>

            {background.imageUrl && (
              <button
                type="button"
                onClick={() => void persist({ ...background, imageUrl: null })}
                className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-colors cursor-pointer"
                title={t('Hapus')}
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        <div
          className={
            background.imageUrl
              ? 'space-y-1.5'
              : 'space-y-1.5 opacity-50 pointer-events-none select-none'
          }
        >
          <div className="flex items-center justify-between text-xs font-semibold text-foreground">
            <span>{t('Kegelapan overlay')}</span>
            <span className="text-muted-foreground">{opacity}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={MAX_CHAT_BACKGROUND_OPACITY}
            step={5}
            value={opacity}
            onChange={(event) =>
              setBackground((prev) => ({ ...prev, overlayOpacity: Number(event.target.value) }))
            }
            onMouseUp={(event) =>
              void persist({ ...background, overlayOpacity: Number(event.currentTarget.value) })
            }
            onTouchEnd={(event) =>
              void persist({ ...background, overlayOpacity: Number(event.currentTarget.value) })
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
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
      </div>
    </div>
  );
}
