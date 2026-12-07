import React from 'react';
import {
  Pencil,
  Plus,
  UploadCloud,
  Trash2,
  Loader2,
  Check,
  Sparkles,
  Droplet,
  Zap,
  Image as ImageIcon,
  Film,
  X,
} from 'lucide-react';
import { MediumDialog } from '@/components/ui/medium-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { FormDropdown } from '@/components/ui/select';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import { AnticeilAvatarMannequin } from '@/components/ui/anticeil-avatar-mannequin';
import { ProfilePopupSkeleton } from '@/components/ui/profile-popup-skeleton';
import { CosmeticMedia } from '@/components/ui/smart-gif-image';
import { useTranslation } from '@/core/i18n';
import { detectShopMediaFormat } from '@/lib/upload';
import { ITEM_TYPE_OPTIONS } from '../data/shop-constants';
import type { ShopItem } from '../api/shop-api';
import type { ShopExtraMediaSlot } from '../hooks/use-shop-view';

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

export interface ShopAddProductModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingProduct: ShopItem | null;
  newProductForm: any;
  setNewProductForm: React.Dispatch<React.SetStateAction<any>>;
  productImagePreview: string | null;
  productImageFile: File | null;
  extraMediaFiles: Record<ShopExtraMediaSlot, File | null>;
  extraMediaPreviews: Record<ShopExtraMediaSlot, string>;
  isCreatingProduct: boolean;
  onSaveProduct: (e: React.FormEvent) => void;
  onProductFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveProductImage: () => void;
  onExtraMediaFileChange: (slot: ShopExtraMediaSlot, e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveExtraMedia: (slot: ShopExtraMediaSlot) => void;
  productFileInputRef: React.RefObject<HTMLInputElement | null>;
}

export function ShopAddProductModal({
  open,
  onOpenChange,
  editingProduct,
  newProductForm,
  setNewProductForm,
  productImagePreview,
  productImageFile,
  extraMediaFiles,
  extraMediaPreviews,
  isCreatingProduct,
  onSaveProduct,
  onProductFileChange,
  onRemoveProductImage,
  onExtraMediaFileChange,
  onRemoveExtraMedia,
  productFileInputRef,
}: ShopAddProductModalProps) {
  const { t } = useTranslation();
  const primaryFormatBadge = detectShopMediaFormat(productImagePreview, productImageFile?.name, 'primary');

  const currentCategoryValue = (() => {
    const raw = String(newProductForm.category || '').toLowerCase();
    if (raw === 'profile_frame' || (raw.includes('profile') && raw.includes('frame'))) {
      return 'profile_frame';
    }
    if (raw === 'profile_banner' || raw.includes('banner')) {
      return 'profile_banner';
    }
    if (raw === 'animated_avatar') {
      return 'animated_avatar';
    }
    if (raw.includes('avatar') || raw.includes('decoration')) {
      return 'avatar_decoration';
    }
    if (raw.includes('nameplate') || raw.includes('namecard')) {
      return 'nameplate';
    }
    if (raw.includes('effect') || raw.includes('overlay') || raw.includes('efek')) {
      return 'profile_effect';
    }
    if (raw.includes('bundle') || raw.includes('bundel')) {
      return 'bundle';
    }
    return 'avatar_decoration';
  })();

  return (
    <MediumDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={editingProduct ? <Pencil className="w-4 h-4 text-primary" /> : <Plus className="w-4 h-4 text-primary" />}
      title={editingProduct ? t('Edit Item Katalog Shop') : t('Tambah Produk ke Database Shop')}
      onSubmit={onSaveProduct}
      className="sm:max-w-lg"
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="h-8 text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={isCreatingProduct}
            className="h-8 px-4 text-xs font-bold gap-1.5 cursor-pointer bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs"
          >
            {isCreatingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>{t('Simpan ke Database')}</span>
          </Button>
        </>
      }
    >
      <div>
        <label className="text-xs font-semibold text-foreground block mb-1">{t('Nama Produk')}</label>
            <Input
              value={newProductForm.name}
              onChange={(e) => setNewProductForm({ ...newProductForm, name: e.target.value })}
              placeholder={t('Contoh: Neon Cyber Shield')}
              className="h-8 text-xs bg-muted/40 border-border"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3 items-end">
            <FormDropdown
              label={t('Kategori')}
              value={currentCategoryValue}
              onChange={(val) => setNewProductForm({ ...newProductForm, category: val as any })}
              size="sm"
              contentClassName="z-[350]"
              options={ITEM_TYPE_OPTIONS.map((opt) => ({
                value: opt.id,
                label: t(opt.label),
              }))}
            />

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">{t('Koleksi Anticeil')}</label>
              <Input
                value={newProductForm.collection}
                onChange={(e) => setNewProductForm({ ...newProductForm, collection: e.target.value })}
                placeholder={t('Contoh: Anticeil Cyber Core')}
                className="h-8 text-xs bg-muted/40 border-border"
              />
            </div>
          </div>

          {/* Toggle Exclusive Dew vs IDR */}
          <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/80 bg-muted/20">
            <div className="space-y-0.5 pr-2">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 cursor-pointer">
                <Droplet className="w-3.5 h-3.5 text-currency-dew-text shrink-0" />
                <span>{t('Eksklusif Toko Dew (Beli dengan Dew)')}</span>
              </label>
              <p className="text-[11px] text-muted-foreground">
                {newProductForm.allowDew
                  ? t('Item ini hanya dapat dibeli menggunakan saldo Dew (tidak memakai IDR).')
                  : t('Item ini hanya dapat dibeli menggunakan uang asli (IDR).')}
              </p>
            </div>
            <Switch
              checked={newProductForm.allowDew}
              onCheckedChange={(checked) =>
                setNewProductForm((f: any) => ({
                  ...f,
                  allowDew: checked,
                  paidOnly: checked ? Boolean(f.paidOnly) : false,
                  priceIdr: checked ? 0 : (f.priceIdr || 45000),
                  priceDew: checked ? (f.priceDew || 160) : 0,
                }))
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-3">
            {newProductForm.allowDew ? (
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1">{t('Harga Dew (Poin)')}</label>
                  <Input
                    type="number"
                    value={newProductForm.priceDew}
                    onChange={(e) => setNewProductForm({ ...newProductForm, priceDew: Number(e.target.value), priceIdr: 0 })}
                    className="h-8 text-xs bg-muted/40 border-border"
                  />
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 border border-border/70">
                  <div>
                    <div
                      className={`text-xs font-semibold ${newProductForm.paidOnly ? 'text-currency-dew-paid-text' : 'text-foreground'}`}
                    >
                      {t('Khusus Dew Permanen (Kolektor)')}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {t('Hanya bisa dibeli dengan Dew Top-Up / Langganan, bukan Dew Musiman dari Misi.')}
                    </p>
                  </div>
                  <Switch
                    checked={Boolean(newProductForm.paidOnly)}
                    onCheckedChange={(checked) =>
                      setNewProductForm((f: any) => ({
                        ...f,
                        paidOnly: checked,
                      }))
                    }
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">{t('Harga IDR (Uang Asli)')}</label>
                <Input
                  type="number"
                  value={newProductForm.priceIdr}
                  onChange={(e) => setNewProductForm({ ...newProductForm, priceIdr: Number(e.target.value), priceDew: 0 })}
                  className="h-8 text-xs bg-muted/40 border-border"
                />
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="text-xs font-semibold text-foreground">
                {newProductForm.category === 'avatar_decoration'
                  ? t('Aset Utama Avatar Decoration (APNG / WebP / GIF / SVG)')
                  : newProductForm.category === 'nameplate'
                  ? t('Aset Utama Nameplate (APNG / WebP / GIF / SVG)')
                  : newProductForm.category === 'profile_effect'
                  ? t('Aset Utama Profile Effect (APNG / WebP / GIF / SVG)')
                  : newProductForm.category === 'profile_frame'
                  ? t('Aset Utama Profile Frame (APNG / WebP / GIF / SVG)')
                  : newProductForm.category === 'profile_banner'
                  ? t('Aset Utama Animated Banner (APNG / WebP / GIF / SVG)')
                  : newProductForm.category === 'animated_avatar'
                  ? t('Aset Utama Animated Avatar (APNG / WebP / GIF / SVG)')
                  : t('Aset Utama Kolektibel (APNG / WebP / GIF / SVG)')}
              </label>
              {primaryFormatBadge && (
                <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25 text-[10px] font-bold uppercase tracking-wider shrink-0">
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

            {/* ── Discord-Style Mannequin Avatar Preview for Avatar Decorations ── */}
            {newProductForm.category === 'avatar_decoration' ? (
              <div className="rounded-xl border border-border/80 bg-gradient-to-b from-card/80 to-muted/20 p-3.5 flex flex-col items-center justify-center space-y-2.5">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Pratinjau Manekin Avatar')}</span>
                </div>

                {/* Circular Mannequin Avatar with Anticeil Logo */}
                <div
                  onClick={() => productFileInputRef.current?.click()}
                  className="relative size-24 sm:size-26 rounded-full bg-card border-2 border-border/80 flex items-center justify-center shadow-2xl z-10 select-none cursor-pointer group/mannequin transition-transform hover:scale-105"
                  title={t('Klik untuk upload / ganti file dekorasi avatar')}
                >
                  {/* Anticeil Logo Silhouette (mirroring Discord Clyde mannequin) */}
                  <div className="size-12 text-muted-foreground/45 flex items-center justify-center pointer-events-none select-none transition-colors group-hover/mannequin:text-muted-foreground/70">
                    <AnticeilLogo useGradient={false} className="size-full" />
                  </div>

                  {/* Overlaid Animated Decoration / Frame */}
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

                <p className="text-[10px] text-muted-foreground text-center max-w-[280px] leading-tight">
                  {productImagePreview
                    ? t('Bingkai dekorasi dipasang mengelilingi avatar manekin logo Anticeil.')
                    : t('Klik lingkaran manekin atau tombol di bawah untuk upload animasi bingkai avatar.')}
                </p>

                {/* Actions / Upload Bar */}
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
            ) : newProductForm.category === 'nameplate' ? (
              /* ── Discord-Style Mannequin Capsule Preview for Nameplates ── */
              <div className="rounded-xl border border-border/80 bg-gradient-to-b from-card/80 to-muted/20 p-3.5 flex flex-col items-center justify-center space-y-3">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Pratinjau Manekin Nameplate')}</span>
                </div>

                {/* Nameplate Strip Container (identical to Discord nameplate mannequin) */}
                <div
                  onClick={() => productFileInputRef.current?.click()}
                  className="relative w-full max-w-[340px] h-14 sm:h-15 rounded-2xl bg-card border border-border/80 flex items-center px-3.5 gap-3 overflow-hidden shadow-2xl z-10 select-none cursor-pointer group/nameplate transition-transform hover:scale-[1.02]"
                  title={t('Klik untuk upload / ganti file animasi nameplate')}
                >
                  {/* Background Graphic / Animation of the Nameplate */}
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

                  {/* Scrim overlay to ensure avatar and text stand out crisp like Discord */}
                  <div className="absolute inset-0 bg-gradient-to-r from-scrim/80 via-scrim/40 to-transparent pointer-events-none z-[1]" />

                  {/* Left Mannequin Circular Avatar with Anticeil Logo */}
                  <AnticeilAvatarMannequin
                    size="sm"
                    statusDot
                    statusColor="hsl(var(--status-online))"
                  />

                  {/* Translucent Rounded Pill Placeholder for Username (Exactly like Discord) */}
                  <div className="w-28 sm:w-36 h-4 sm:h-4.5 rounded-full bg-scrim-foreground/20 backdrop-blur-md z-10" />
                </div>

                <p className="text-[10px] text-muted-foreground text-center max-w-[300px] leading-tight">
                  {productImagePreview
                    ? t('Desain nameplate terpasang pada strip profil dengan manekin logo Anticeil.')
                    : t('Klik strip manekin di atas atau tombol di bawah untuk upload desain nameplate.')}
                </p>

                {/* Actions / Upload Bar */}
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
            ) : newProductForm.category === 'profile_effect' || newProductForm.category === 'profile_frame' ? (
              /* ── Anticeil Profile Popup Skeleton Container for Profile Effects & Frames ── */
              <div className="rounded-xl border border-border/80 bg-gradient-to-b from-card/80 to-muted/20 p-3.5 flex flex-col items-center justify-center space-y-3">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>
                    {newProductForm.category === 'profile_frame'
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
                    effectImageUrl={
                      newProductForm.category === 'profile_effect' ? productImagePreview : null
                    }
                    effectWebpUrl={
                      newProductForm.category === 'profile_effect' ? extraMediaPreviews.webp || null : null
                    }
                    effectStaticUrl={
                      newProductForm.category === 'profile_effect' ? extraMediaPreviews.staticPng || null : null
                    }
                    frameImageUrl={
                      newProductForm.category === 'profile_frame' ? productImagePreview : null
                    }
                    frameWebpUrl={
                      newProductForm.category === 'profile_frame' ? extraMediaPreviews.webp || null : null
                    }
                    frameStaticUrl={
                      newProductForm.category === 'profile_frame' ? extraMediaPreviews.staticPng || null : null
                    }
                    frameClassName={
                      !productImagePreview
                        ? 'border-2 border-dashed border-primary/35 shadow-xl'
                        : 'border border-border/80 shadow-2xl'
                    }
                  />
                </div>

                <p className="text-[10px] text-muted-foreground text-center max-w-[300px] leading-tight">
                  {productImagePreview
                    ? newProductForm.category === 'profile_frame'
                      ? t('Bingkai profil terpasang pada template pop-up profil Anticeil.')
                      : t('Efek profil terpasang pada template pop-up profil Anticeil.')
                    : t('Klik template pop-up di atas atau tombol di bawah untuk upload file animasi.')}
                </p>

                {/* Actions / Upload Bar */}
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
                      {newProductForm.category === 'profile_frame'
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
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground px-1">
                  <span className="truncate max-w-[240px]">
                    {productImageFile ? productImageFile.name : t('Aset animasi tersimpan')}
                  </span>
                  <span className="text-[10px] text-success-text font-medium shrink-0">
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
                  <p className="text-[10px] text-muted-foreground">
                    {t('APNG (.png/.apng) alpha 24/32-bit, WebP (.webp), GIF, atau SVG. Frame 0 diekstrak otomatis ke PNG statis.')}
                  </p>
                </div>
              </button>
            )}
          </div>

          {/* ── Discord Collectible Companion Formats (WebP 60fps, PNG Reduced Motion, WebM/MP4 Promo) ── */}
          <div className="rounded-xl border border-border/80 bg-muted/15 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Varian Media Format Discord (Opsional)')}
              </span>
              <span className="text-[10px] text-muted-foreground/80">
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
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-foreground">
                          <SlotIcon className="w-3.5 h-3.5 text-primary shrink-0" />
                          <span className="truncate">{t(slot.titleKey)}</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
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
                          className="text-[10px] font-medium text-primary hover:underline truncate cursor-pointer flex-1"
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
                        className="mt-auto w-full py-1.5 px-2 rounded-md border border-dashed border-border hover:border-primary/60 bg-muted/30 hover:bg-primary/5 text-[10px] font-semibold text-muted-foreground hover:text-primary flex items-center justify-center gap-1 cursor-pointer transition-colors"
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

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">{t('Deskripsi Singkat')}</label>
            <Input
              value={newProductForm.description}
              onChange={(e) => setNewProductForm({ ...newProductForm, description: e.target.value })}
              placeholder={t('Efek visual neon berkilau untuk kartu profil Anticeil...')}
              className="h-8 text-xs bg-muted/40 border-border"
            />
          </div>

    </MediumDialog>
  );
}
