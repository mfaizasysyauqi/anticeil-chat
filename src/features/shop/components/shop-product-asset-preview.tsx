import React from 'react';
import { UploadCloud, Trash2, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { CosmeticMedia } from '@/shared/ui/smart-gif-image';
import { useTranslation } from '@/core/i18n';
import type { ShopExtraMediaSlot } from '../hooks/use-shop-view';

export interface ShopProductAssetPreviewProps {
  category: string;
  productImagePreview: string | null;
  productImageFile: File | null;
  extraMediaPreviews: Record<ShopExtraMediaSlot, string>;
  productFileInputRef: React.RefObject<HTMLInputElement | null>;
  onProductFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveProductImage: () => void;
  primaryFormatBadge: string | null;
}

export function ShopProductAssetPreview({
  category,
  productImagePreview,
  productImageFile,
  extraMediaPreviews,
  productFileInputRef,
  onProductFileChange,
  onRemoveProductImage,
  primaryFormatBadge,
}: ShopProductAssetPreviewProps) {
  const { t } = useTranslation();

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <label className="text-xs font-semibold text-foreground">
          {category === 'avatar_decoration'
            ? t('Aset Utama Avatar Decoration (APNG / WebP / GIF / SVG)')
            : category === 'nameplate'
            ? t('Aset Utama Nameplate (APNG / WebP / GIF / SVG)')
            : category === 'profile_effect'
            ? t('Aset Utama Profile Effect (APNG / WebP / GIF / SVG)')
            : category === 'profile_frame'
            ? t('Aset Utama Profile Frame (APNG / WebP / GIF / SVG)')
            : category === 'profile_banner'
            ? t('Aset Utama Animated Banner (APNG / WebP / GIF / SVG)')
            : category === 'animated_avatar'
            ? t('Aset Utama Animated Avatar (APNG / WebP / GIF / SVG)')
            : t('Aset Utama Kolektibel (APNG / WebP / GIF / SVG)')}
        </label>
        {primaryFormatBadge && (
          <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25 text-xss font-bold uppercase tracking-wider shrink-0">
            {primaryFormatBadge}
          </span>
        )}
      </div>
      <input
        ref={productFileInputRef}
        type="file"
        accept="image/apng,image/png,.apng,.png,image/webp,.webp,image/gif,.gif,image/svg+xml,.svg"
        onChange={onProductFileChange}
        className="hidden"
      />

      {category === 'avatar_decoration' ? (
        <div className="rounded-xl border border-border/80 bg-gradient-to-b from-card/80 to-muted/20 p-3.5 flex flex-col items-center justify-center space-y-2.5">
          <div className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>{t('Pratinjau Manekin Avatar')}</span>
          </div>

          <div
            onClick={() => productFileInputRef.current?.click()}
            className="relative size-24 sm:size-26 rounded-full bg-card border-2 border-border/80 flex items-center justify-center shadow-2xl z-10 select-none cursor-pointer group/mannequin transition-transform hover:scale-105"
            title={t('Klik untuk upload / ganti file dekorasi avatar')}
          >
            <div className="size-12 text-muted-foreground/45 flex items-center justify-center pointer-events-none select-none transition-colors group-hover/mannequin:text-muted-foreground/70">
              <AnticeilLogo useGradient={false} className="size-full" />
            </div>

            {productImagePreview ? (
              <CosmeticMedia
                src={productImagePreview}
                webpSrc={extraMediaPreviews.webp || undefined}
                staticSrc={extraMediaPreviews.staticPng || undefined}
                alt={t('Avatar Decoration Preview')}
                className="absolute -inset-4 sm:-inset-4.5 size-[calc(100%+32px)] sm:size-[calc(100%+36px)] object-contain pointer-events-none select-none z-20 drop-shadow-[0_0_16px_rgba(0,0,0,0.9)] animate-in fade-in zoom-in-95 duration-200"
              />
            ) : (
              <div className="absolute -inset-2.5 rounded-full border-2 border-dashed border-primary/40 pointer-events-none select-none animate-pulse" />
            )}
          </div>

          <p className="text-xss text-muted-foreground text-center max-w-[280px] leading-tight">
            {productImagePreview
              ? t('Bingkai dekorasi dipasang mengelilingi avatar manekin logo Anticeil.')
              : t('Klik lingkaran manekin atau tombol di bawah untuk upload animasi bingkai avatar.')}
          </p>

          {productImagePreview ? (
            <div className="flex items-center gap-2 pt-1">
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
              <span>{t('Pilih Aset Utama (APNG / WebP / GIF)')}</span>
            </Button>
          )}
        </div>
      ) : category === 'nameplate' ? (
        <div className="rounded-xl border border-border/80 bg-gradient-to-b from-card/80 to-muted/20 p-3.5 flex flex-col items-center justify-center space-y-3">
          <div className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" />
            <span>{t('Pratinjau Manekin Nameplate')}</span>
          </div>

          <div
            onClick={() => productFileInputRef.current?.click()}
            className="relative w-full max-w-[340px] h-14 sm:h-15 rounded-2xl bg-card border border-border/80 flex items-center px-3.5 gap-3 overflow-hidden shadow-2xl z-10 select-none cursor-pointer group/nameplate transition-transform hover:scale-[1.02]"
            title={t('Klik untuk upload / ganti file animasi nameplate')}
          >
            {productImagePreview ? (
              <CosmeticMedia
                src={productImagePreview}
                webpSrc={extraMediaPreviews.webp || undefined}
                staticSrc={extraMediaPreviews.staticPng || undefined}
                alt={t('Nameplate Preview')}
                className="absolute inset-0 size-full object-cover pointer-events-none select-none z-0 opacity-95 animate-in fade-in duration-200"
              />
            ) : (
              <div className="absolute inset-0 size-full bg-gradient-to-r from-accent-purple/20 via-primary/15 to-info/20 border-2 border-dashed border-primary/30 rounded-2xl pointer-events-none" />
            )}

            <div className="absolute inset-0 bg-gradient-to-r from-scrim/80 via-scrim/40 to-transparent pointer-events-none z-[1]" />

            <AnticeilAvatarMannequin
              size="sm"
              statusDot
              statusColor="hsl(var(--status-online))"
            />

            <div className="w-28 sm:w-36 h-4 sm:h-4.5 rounded-full bg-scrim-foreground/20 backdrop-blur-md z-10" />
          </div>

          <p className="text-xss text-muted-foreground text-center max-w-[300px] leading-tight">
            {productImagePreview
              ? t('Desain nameplate terpasang pada strip profil dengan manekin logo Anticeil.')
              : t('Klik strip manekin di atas atau tombol di bawah untuk upload desain nameplate.')}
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
              <span>{t('Pilih Aset Nameplate (APNG / WebP / GIF)')}</span>
            </Button>
          )}
        </div>
      ) : category === 'profile_effect' || category === 'profile_frame' ? (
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
      ) : productImagePreview ? (
        <div className="relative group rounded-xl border border-border/80 bg-muted/20 overflow-hidden p-2">
          <div className="relative w-full h-28 rounded-lg overflow-hidden bg-scrim/70 flex items-center justify-center p-2">
            <CosmeticMedia
              src={productImagePreview}
              webpSrc={extraMediaPreviews.webp || undefined}
              staticSrc={extraMediaPreviews.staticPng || undefined}
              videoSrc={extraMediaPreviews.video || undefined}
              preferVideo={Boolean(extraMediaPreviews.video)}
              alt={t('Product Preview')}
              className="max-h-full max-w-full object-contain"
            />
            <div className="absolute inset-0 bg-scrim/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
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
          </div>
          <div className="mt-1.5 flex items-center justify-between text-2xs text-muted-foreground px-1">
            <span className="truncate max-w-[240px]">
              {productImageFile ? productImageFile.name : t('Aset animasi tersimpan')}
            </span>
            <span className="text-xss text-success-text font-medium shrink-0">
              {productImageFile ? t('Pratinjau lokal • disimpan ke R2') : t('Tersimpan di Cloudflare R2')}
            </span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => productFileInputRef.current?.click()}
          className="w-full h-24 border-2 border-dashed border-border/70 hover:border-primary/60 rounded-xl bg-muted/20 hover:bg-muted/40 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer p-3 group"
        >
          <div className="p-1.5 rounded-full bg-primary/10 text-primary group-hover:scale-105 transition-transform">
            <UploadCloud className="w-4 h-4" />
          </div>
          <div className="text-center">
            <p className="text-xs font-medium text-foreground">
              {t('Klik untuk upload aset utama APNG, WebP, GIF, atau SVG')}
            </p>
            <p className="text-xss text-muted-foreground">
              {t('APNG (.png/.apng) alpha 24/32-bit, WebP (.webp), GIF, atau SVG. Frame 0 diekstrak otomatis ke PNG statis.')}
            </p>
          </div>
        </button>
      )}
    </div>
  );
}
