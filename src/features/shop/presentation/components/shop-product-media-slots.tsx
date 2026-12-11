import React from 'react';
import { Zap, Image as ImageIcon, Film, UploadCloud, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { detectShopMediaFormat } from '@/shared/utils/upload';
import type { ShopExtraMediaSlot } from '@/features/shop/presentation/hooks/use-shop-view';

interface DiscordMediaSlotConfig {
  key: ShopExtraMediaSlot;
  titleKey: string;
  descKey: string;
  accept: string;
  badgeText: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const DISCORD_MEDIA_SLOTS: DiscordMediaSlotConfig[] = [
  {
    key: 'webp',
    titleKey: 'Animated WebP (.webp)',
    descKey: '60 fps hemat memori untuk katalog & member list',
    accept: 'image/webp,.webp',
    badgeText: 'WEBP',
    Icon: Zap,
  },
  {
    key: 'staticPng',
    titleKey: 'PNG Statis (.png)',
    descKey: 'Thumbnail & fallback Reduced Motion (auto Frame 0)',
    accept: 'image/png,.png',
    badgeText: 'PNG',
    Icon: ImageIcon,
  },
  {
    key: 'video',
    titleKey: 'Video Promo (.webm / .mp4)',
    descKey: 'Pratinjau penuh & banner toko di detail item',
    accept: 'video/webm,.webm,video/mp4,.mp4',
    badgeText: 'WEBM/MP4',
    Icon: Film,
  },
];

export interface ShopProductMediaSlotsProps {
  extraMediaFiles: Record<ShopExtraMediaSlot, File | null>;
  extraMediaPreviews: Record<ShopExtraMediaSlot, string>;
  onExtraMediaFileChange: (slot: ShopExtraMediaSlot, e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveExtraMedia: (slot: ShopExtraMediaSlot) => void;
}

export function ShopProductMediaSlots({
  extraMediaFiles,
  extraMediaPreviews,
  onExtraMediaFileChange,
  onRemoveExtraMedia,
}: ShopProductMediaSlotsProps) {
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border border-border/80 bg-muted/15 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Varian Media Format Discord (Opsional)')}
        </span>
        <span className="text-xss text-muted-foreground/80">
          {t('APNG + WebP 60fps + PNG Statis + Video')}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {DISCORD_MEDIA_SLOTS.map((slot) => {
          const preview = extraMediaPreviews[slot.key];
          const file = extraMediaFiles[slot.key];
          const SlotIcon = slot.Icon;
          const inputId = `shop-extra-media-${slot.key}`;
          const badge = detectShopMediaFormat(preview, file?.name, slot.key === 'staticPng' ? 'static' : slot.key) || slot.badgeText;

          return (
            <div
              key={slot.key}
              className="rounded-lg border border-border/70 bg-card/70 p-2 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-2xs font-semibold text-foreground">
                    <SlotIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate">{t(slot.titleKey)}</span>
                  </div>
                  <p className="text-xss text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                    {t(slot.descKey)}
                  </p>
                </div>
                <span className="px-1.5 py-0.5 rounded bg-muted text-[9px] font-bold text-muted-foreground shrink-0">
                  {badge}
                </span>
              </div>

              <input
                id={inputId}
                type="file"
                accept={slot.accept}
                onChange={(e) => onExtraMediaFileChange(slot.key, e)}
                className="hidden"
              />

              {preview ? (
                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-border/50">
                  <label
                    htmlFor={inputId}
                    className="text-xss font-medium text-primary hover:underline truncate cursor-pointer flex-1"
                    title={file ? file.name : preview}
                  >
                    {file ? file.name : t('Terpasang • Ganti')}
                  </label>
                  <button
                    type="button"
                    onClick={() => onRemoveExtraMedia(slot.key)}
                    className="p-1 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-colors cursor-pointer shrink-0"
                    title={t('Hapus')}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor={inputId}
                  className="mt-auto w-full py-1.5 px-2 rounded-md border border-dashed border-border hover:border-primary/60 bg-muted/30 hover:bg-primary/5 text-xss font-semibold text-muted-foreground hover:text-primary flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <UploadCloud className="w-3 h-3" />
                  <span>{t('Unggah')}</span>
                </label>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
