import React from 'react';
import { UploadCloud, Trash2, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { useTranslation } from '@/core/i18n/index';
import type { ShopExtraMediaSlot } from '@/features/shop/presentation/hooks/use-shop-view';

export interface ShopProductProfilePreviewProps {
  category: string;
  productImagePreview: string | null;
  extraMediaPreviews: Record<ShopExtraMediaSlot, string>;
  productFileInputRef: React.RefObject<HTMLInputElement | null>;
  onRemoveProductImage: () => void;
}

export function ShopProductProfilePreview({
  category,
  productImagePreview,
  extraMediaPreviews,
  productFileInputRef,
  onRemoveProductImage,
}: ShopProductProfilePreviewProps) {
  const { t } = useTranslation();

  return (
    <div className="rounded-xl border border-border/80 bg-gradient-to-b from-card/80 to-muted/20 p-3.5 flex flex-col items-center justify-center space-y-3">
      <div className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-primary" />
        <span>
          {category === 'profile_frame'
            ? t('Pratinjau Manekin Bingkai Profil')
            : t('Pratinjau Manekin Efek Profil')}
        </span>
      </div>

      <div
        onClick={() => productFileInputRef.current?.click()}
        className="w-full flex justify-center cursor-pointer transition-transform hover:scale-[1.02]"
        title={t('Klik untuk upload / ganti file pratinjau')}
      >
        <ProfilePopupSkeleton
          size="md"
          effectImageUrl={category === 'profile_effect' ? productImagePreview : null}
          effectWebpUrl={category === 'profile_effect' ? extraMediaPreviews.webp || null : null}
          effectStaticUrl={category === 'profile_effect' ? extraMediaPreviews.staticPng || null : null}
          frameImageUrl={category === 'profile_frame' ? productImagePreview : null}
          frameWebpUrl={category === 'profile_frame' ? extraMediaPreviews.webp || null : null}
          frameStaticUrl={category === 'profile_frame' ? extraMediaPreviews.staticPng || null : null}
          frameClassName={
            !productImagePreview
              ? 'border-2 border-dashed border-primary/35 shadow-xl'
              : 'border border-border/80 shadow-2xl'
          }
        />
      </div>

      <p className="text-xss text-muted-foreground text-center max-w-[300px] leading-tight">
        {productImagePreview
          ? category === 'profile_frame'
            ? t('Bingkai profil terpasang pada template pop-up profil Anticeil.')
            : t('Efek profil terpasang pada template pop-up profil Anticeil.')
          : t('Klik template pop-up di atas atau tombol di bawah untuk upload file animasi.')}
      </p>

      {productImagePreview ? (
        <div className="flex items-center gap-2 pt-0.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => productFileInputRef.current?.click()}
            className="h-7 text-xs gap-1.5 shadow-md cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{t('Ganti File')}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            onClick={onRemoveProductImage}
            className="h-7 text-xs gap-1.5 shadow-md cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('Hapus')}</span>
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => productFileInputRef.current?.click()}
          className="h-7 text-xs gap-1.5 border-dashed border-primary/50 text-primary hover:bg-primary/10 cursor-pointer"
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>
            {category === 'profile_frame'
              ? t('Pilih Bingkai Profil (APNG / WebP / GIF)')
              : t('Pilih Efek Profil (APNG / WebP / GIF)')}
          </span>
        </Button>
      )}
    </div>
  );
}
