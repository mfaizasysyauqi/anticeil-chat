import React from 'react';
import { Pencil, Plus, Loader2, Check, Droplet } from 'lucide-react';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import { FormDropdown } from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';
import { detectShopMediaFormat } from '@/shared/utils/upload';
import { ITEM_TYPE_OPTIONS } from '@/shared/contracts/shop/shop-constants';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';
import type { ShopExtraMediaSlot } from '@/features/shop/presentation/hooks/use-shop-view';
import { ShopProductAssetPreview } from '@/features/shop/presentation/components/shop-product-asset-preview';
import { ShopProductMediaSlots } from '@/features/shop/presentation/components/shop-product-media-slots';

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

      <div className="flex items-center justify-between p-2.5 rounded-lg border border-border/80 bg-muted/20">
        <div className="space-y-0.5 pr-2">
          <label className="text-xs font-semibold text-foreground flex items-center gap-1.5 cursor-pointer">
            <Droplet className="w-3.5 h-3.5 text-currency-dew-text shrink-0" />
            <span>{t('Eksklusif Toko Dew (Beli dengan Dew)')}</span>
          </label>
          <p className="text-2xs text-muted-foreground">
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
                <p className="text-2xs text-muted-foreground">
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

      <ShopProductAssetPreview
        category={String(newProductForm.category || '')}
        productImagePreview={productImagePreview}
        productImageFile={productImageFile}
        extraMediaPreviews={extraMediaPreviews}
        productFileInputRef={productFileInputRef}
        onProductFileChange={onProductFileChange}
        onRemoveProductImage={onRemoveProductImage}
        primaryFormatBadge={primaryFormatBadge}
      />

      <ShopProductMediaSlots
        extraMediaFiles={extraMediaFiles}
        extraMediaPreviews={extraMediaPreviews}
        onExtraMediaFileChange={onExtraMediaFileChange}
        onRemoveExtraMedia={onRemoveExtraMedia}
      />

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
