import React, { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import {
  uploadMediaToR2,
  isAnimatedShopAssetFile,
  isWebpAssetFile,
  isStaticPngFile,
  isShopVideoFile,
  extractStaticFrameFile,
} from '@/shared/utils/upload';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { shopApi } from '@/shared/api/shop/shop-api';
import {
  DEFAULT_PRODUCT_FORM,
  EMPTY_EXTRA_MEDIA_FILES,
  EMPTY_EXTRA_MEDIA_PREVIEWS,
} from '@/features/shop/data/shop-form-defaults';
import type { ShopExtraMediaSlot } from '@/features/shop/data/shop-form-defaults';

export interface UseShopAdminOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  isAdmin: boolean;
  activeModalItem: ShopItem | null;
  setActiveModalItem: (item: ShopItem | null) => void;
  setItems: React.Dispatch<React.SetStateAction<ShopItem[]>>;
}

export function useShopAdmin({
  currentUser,
  requireAuth,
  isAdmin,
  activeModalItem,
  setActiveModalItem,
  setItems,
}: UseShopAdminOptions) {
  const { t } = useTranslation();
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ShopItem | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImagePreview, setProductImagePreview] = useState<string>('');
  const [extraMediaFiles, setExtraMediaFiles] = useState<Record<ShopExtraMediaSlot, File | null>>(EMPTY_EXTRA_MEDIA_FILES);
  const [extraMediaPreviews, setExtraMediaPreviews] = useState<Record<ShopExtraMediaSlot, string>>(EMPTY_EXTRA_MEDIA_PREVIEWS);
  usePreviewUrlCleanup(productImagePreview);
  usePreviewUrlCleanup(extraMediaPreviews.webp);
  usePreviewUrlCleanup(extraMediaPreviews.staticPng);
  usePreviewUrlCleanup(extraMediaPreviews.video);
  const productFileInputRef = useRef<HTMLInputElement>(null);

  const [newProductForm, setNewProductForm] = useState(DEFAULT_PRODUCT_FORM);

  const updateItemMutation = useMutation({
    mutationFn: (params: { id: string; payload: Parameters<typeof shopApi.updateItem>[1] }) =>
      shopApi.updateItem(params.id, params.payload),
  });

  const createItemMutation = useMutation({
    mutationFn: (payload: Parameters<typeof shopApi.createItem>[0]) => shopApi.createItem(payload),
  });

  const deleteItemMutation = useMutation({
    mutationFn: (itemId: string) => shopApi.deleteItem(itemId),
  });

  const handleOpenCreateProduct = () => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenCreateProduct(),
        t('Tambah Produk'),
        t('Masuk ke Anticeil untuk menambahkan produk baru ke Database Shop.'),
      );
      return;
    }
    if (!isAdmin) {
      toast.error(t('Hanya akun admin yang dapat menambahkan produk'));
      return;
    }
    setEditingProduct(null);
    setProductImageFile(null);
    setProductImagePreview('');
    setExtraMediaFiles(EMPTY_EXTRA_MEDIA_FILES);
    setExtraMediaPreviews(EMPTY_EXTRA_MEDIA_PREVIEWS);
    setNewProductForm(DEFAULT_PRODUCT_FORM);
    setIsAddProductOpen(true);
  };

  const handleOpenEditProduct = (item: ShopItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenEditProduct(item),
        t('Edit Produk'),
        t('Masuk ke Anticeil untuk mengedit item di Database Shop.'),
      );
      return;
    }
    if (!isAdmin) {
      toast.error(t('Hanya akun admin yang dapat mengedit produk'));
      return;
    }
    setEditingProduct(item);
    setProductImageFile(null);
    const existingPrimary = item.animatedUrl || item.previewIcon || item.gifUrl || '';
    const existingWebp = item.webpUrl || '';
    const existingStatic = item.staticFrameSrc || item.staticImageUrl || '';
    const existingVideo = item.videoUrl || '';
    setProductImagePreview(existingPrimary);
    setExtraMediaFiles(EMPTY_EXTRA_MEDIA_FILES);
    setExtraMediaPreviews({
      webp: existingWebp,
      staticPng: existingStatic,
      video: existingVideo,
    });
    const itemCanUseDew = item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0;
    setNewProductForm({
      name: item.name,
      collection: item.collection,
      category: item.category,
      description: item.description,
      priceIdr: itemCanUseDew ? 0 : (item.priceIdr || 45000),
      priceDew: itemCanUseDew ? (item.priceDew || item.priceOrbs || 160) : 0,
      allowDew: itemCanUseDew,
      paidOnly: itemCanUseDew ? Boolean(item.paidOnly) : false,
      previewIcon: existingPrimary,
      animatedUrl: existingPrimary,
      webpUrl: existingWebp,
      staticFrameSrc: existingStatic,
      videoUrl: existingVideo,
      badge: item.badge || 'Baru',
      featured: Boolean(item.featured),
    });
    setIsAddProductOpen(true);
  };

  const handleProductFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isAnimatedShopAssetFile(file)) {
      toast.error(t('Gunakan format animasi Discord: APNG (.png / .apng), WebP (.webp), GIF (.gif), atau SVG (.svg)'));
      e.target.value = '';
      return;
    }
    setProductImageFile(file);
    setProductImagePreview(URL.createObjectURL(file));

    if (!extraMediaFiles.staticPng && !extraMediaPreviews.staticPng) {
      void extractStaticFrameFile(file).then((staticFile) => {
        if (!staticFile) return;
        setExtraMediaFiles((prev) => (prev.staticPng ? prev : { ...prev, staticPng: staticFile }));
        const url = URL.createObjectURL(staticFile);
        setExtraMediaPreviews((prev) => ({ ...prev, staticPng: url }));
      });
    }
  };

  const handleRemoveProductImage = () => {
    setProductImageFile(null);
    setProductImagePreview('');
    setNewProductForm((f) => ({ ...f, previewIcon: '', animatedUrl: '' }));
    if (productFileInputRef.current) {
      productFileInputRef.current.value = '';
    }
  };

  const handleExtraMediaFileChange = (slot: ShopExtraMediaSlot, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validators: Record<ShopExtraMediaSlot, { check: (f: File) => boolean; msg: string }> = {
      webp: { check: isWebpAssetFile, msg: t('File optimasi harus berformat WebP (.webp)') },
      staticPng: { check: isStaticPngFile, msg: t('Fallback statis / Reduced Motion harus berformat PNG (.png)') },
      video: { check: isShopVideoFile, msg: t('Video preview / promo harus berformat WebM (.webm) atau MP4 (.mp4)') },
    };
    if (!validators[slot].check(file)) {
      toast.error(validators[slot].msg);
      e.target.value = '';
      return;
    }
    setExtraMediaFiles((prev) => ({ ...prev, [slot]: file }));
    const url = URL.createObjectURL(file);
    setExtraMediaPreviews((prev) => ({ ...prev, [slot]: url }));
  };

  const handleRemoveExtraMedia = (slot: ShopExtraMediaSlot) => {
    const fieldMap: Record<ShopExtraMediaSlot, 'webpUrl' | 'staticFrameSrc' | 'videoUrl'> = {
      webp: 'webpUrl',
      staticPng: 'staticFrameSrc',
      video: 'videoUrl',
    };
    setExtraMediaFiles((prev) => ({ ...prev, [slot]: null }));
    setExtraMediaPreviews((prev) => ({ ...prev, [slot]: '' }));
    setNewProductForm((prev) => ({ ...prev, [fieldMap[slot]]: '' }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductForm.name.trim()) {
      toast.error(t('Nama produk tidak boleh kosong'));
      return;
    }
    if (!productImageFile && !productImagePreview.trim()) {
      toast.error(t('Silakan unggah aset utama APNG / WebP / GIF / SVG produk'));
      return;
    }

    setIsCreatingProduct(true);
    try {
      const ts = Date.now();
      const [primaryRes, webpRes, staticRes, videoRes] = await Promise.all([
        productImageFile ? uploadMediaToR2(productImageFile, `shop_primary_${ts}`) : Promise.resolve(null),
        extraMediaFiles.webp ? uploadMediaToR2(extraMediaFiles.webp, `shop_webp_${ts}`) : Promise.resolve(null),
        extraMediaFiles.staticPng ? uploadMediaToR2(extraMediaFiles.staticPng, `shop_static_${ts}`) : Promise.resolve(null),
        extraMediaFiles.video ? uploadMediaToR2(extraMediaFiles.video, `shop_video_${ts}`) : Promise.resolve(null),
      ]);

      const finalPreviewUrl = primaryRes?.url || newProductForm.previewIcon || productImagePreview;
      const finalWebpUrl = webpRes?.url || newProductForm.webpUrl || extraMediaPreviews.webp || '';
      const finalStaticUrl = staticRes?.url || newProductForm.staticFrameSrc || extraMediaPreviews.staticPng || '';
      const finalVideoUrl = videoRes?.url || newProductForm.videoUrl || extraMediaPreviews.video || '';

      const payload = {
        ...newProductForm,
        allowDew: newProductForm.allowDew,
        paidOnly: newProductForm.allowDew ? Boolean(newProductForm.paidOnly) : false,
        priceIdr: newProductForm.allowDew ? 0 : newProductForm.priceIdr,
        priceDew: newProductForm.allowDew ? newProductForm.priceDew : 0,
        priceOrbs: newProductForm.allowDew ? newProductForm.priceDew : 0,
        previewIcon: finalPreviewUrl,
        animatedUrl: finalPreviewUrl,
        gifUrl: finalPreviewUrl,
        ...(newProductForm.category === 'profile_banner' ? { bannerUrl: finalPreviewUrl } : {}),
        webpUrl: finalWebpUrl,
        staticFrameSrc: finalStaticUrl,
        staticImageUrl: finalStaticUrl,
        videoUrl: finalVideoUrl,
      };

      if (editingProduct) {
        const res = await updateItemMutation.mutateAsync({ id: editingProduct.id, payload });
        if (res.success && res.item) {
          setItems((prev) => prev.map((i) => (i.id === editingProduct.id ? res.item! : i)));
          toast.success(res.message || t('Produk berhasil diperbarui!'));
          setIsAddProductOpen(false);
          setEditingProduct(null);
          setProductImageFile(null);
          setProductImagePreview('');
          setExtraMediaFiles(EMPTY_EXTRA_MEDIA_FILES);
          setExtraMediaPreviews(EMPTY_EXTRA_MEDIA_PREVIEWS);
          if (activeModalItem?.id === editingProduct.id) {
            setActiveModalItem(res.item);
          }
        } else {
          toast.error(res.message || t('Gagal memperbarui produk'));
        }
      } else {
        const res = await createItemMutation.mutateAsync(payload);
        if (res.success && res.item) {
          setItems((prev) => [res.item!, ...prev]);
          toast.success(res.message || t('Produk baru berhasil ditambahkan!'));
          setIsAddProductOpen(false);
          setEditingProduct(null);
          setProductImageFile(null);
          setProductImagePreview('');
          setExtraMediaFiles(EMPTY_EXTRA_MEDIA_FILES);
          setExtraMediaPreviews(EMPTY_EXTRA_MEDIA_PREVIEWS);
          setNewProductForm(DEFAULT_PRODUCT_FORM);
        } else {
          toast.error(res.message || t('Gagal menambahkan produk'));
        }
      }
    } catch {
      toast.error(t('Terjadi kesalahan saat menyimpan produk'));
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const handleDeleteProduct = async (e: React.MouseEvent, itemId: string) => {
    e.stopPropagation();
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleDeleteProduct(e, itemId),
        t('Hapus Produk'),
        t('Masuk ke Anticeil untuk menghapus item dari Database Shop.'),
      );
      return;
    }
    if (!isAdmin) {
      toast.error(t('Hanya akun admin yang dapat menghapus produk'));
      return;
    }
    try {
      const res = await deleteItemMutation.mutateAsync(itemId);
      if (res.success) {
        setItems((prev) => prev.filter((i) => i.id !== itemId));
        toast.info(res.message || t('Item berhasil dihapus dari database Shop'));
      }
    } catch {
      toast.error(t('Gagal menghapus produk'));
    }
  };

  return {
    isAddProductOpen,
    setIsAddProductOpen,
    editingProduct,
    isCreatingProduct,
    productImageFile,
    productImagePreview,
    extraMediaFiles,
    extraMediaPreviews,
    productFileInputRef,
    newProductForm,
    setNewProductForm,
    handleOpenCreateProduct,
    handleOpenEditProduct,
    handleProductFileChange,
    handleRemoveProductImage,
    handleExtraMediaFileChange,
    handleRemoveExtraMedia,
    handleSaveProduct,
    handleDeleteProduct,
  };
}

function usePreviewUrlCleanup(url: string): void {
  useEffect(() => {
    return () => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    };
  }, [url]);
}
