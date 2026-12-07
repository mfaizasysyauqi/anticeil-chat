import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import {
  uploadMediaToR2,
  isAnimatedShopAssetFile,
  isWebpAssetFile,
  isStaticPngFile,
  isShopVideoFile,
  extractStaticFrameFile,
} from '@/lib/upload';
import { api } from '@/lib/api';
import { isOfficialDeveloperUser } from '@/lib/utils';
import { subscriptionsApi } from '@/features/billing/api/subscriptions-api';
import { shopApi, type ShopItem, type ShopCollection, type ShopBalance } from '../api/shop-api';
import { emitBadgesUpdated } from '@/features/badges';
import { COLOR_OPTIONS, THEME_OPTIONS, APP_SHOPS_ITEMS, mapAppsToShopItems, type AppShopEntry } from '../data/shop-constants';
import { appsApi } from '@/features/apps/api/apps-api';

export interface UseShopViewOptions {
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export type ShopExtraMediaSlot = 'webp' | 'staticPng' | 'video';

const EMPTY_EXTRA_MEDIA_FILES: Record<ShopExtraMediaSlot, File | null> = {
  webp: null,
  staticPng: null,
  video: null,
};

const EMPTY_EXTRA_MEDIA_PREVIEWS: Record<ShopExtraMediaSlot, string> = {
  webp: '',
  staticPng: '',
  video: '',
};

const DEFAULT_PRODUCT_FORM = {
  name: '',
  collection: 'Anticeil Cyber Core',
  category: 'avatar_decoration' as ShopItem['category'],
  description: '',
  priceIdr: 0,
  priceDew: 160,
  allowDew: true,
  paidOnly: false,
  previewIcon: '',
  animatedUrl: '',
  webpUrl: '',
  staticFrameSrc: '',
  videoUrl: '',
  badge: 'Baru',
  featured: true,
};

export function useShopView({ currentUser, requireAuth }: UseShopViewOptions) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'featured' | 'browse' | 'dew' | 'app_shops' | 'all'>('featured');
  const [isBrowseOpen, setIsBrowseOpen] = useState(false);
  const [isAppShopsOpen, setIsAppShopsOpen] = useState(false);
  const [browseCategory, setBrowseCategory] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [expandedMoreSubmenu, setExpandedMoreSubmenu] = useState<'browse' | 'app_shops' | null>(null);

  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const tabWidthsRef = useRef<{ [key: string]: number }>({
    featured: 78,
    browse: 88,
    dew: 88,
    app_shops: 110,
    more: 74,
  });
  const [collapsedCount, setCollapsedCount] = useState<number>(0);

  const updateTabsLayout = useCallback(() => {
    const el = tabsContainerRef.current;
    if (!el) return;

    const children = Array.from(el.children) as HTMLElement[];
    for (const child of children) {
      const tabId = child.getAttribute('data-tab-id');
      if (tabId && child.offsetWidth > 0) {
        tabWidthsRef.current[tabId] = child.offsetWidth;
      }
    }

    const availableWidth = el.clientWidth;
    if (availableWidth <= 0) return;

    const gap = 4;
    const hysteresis = 4;
    const wFeatured = tabWidthsRef.current.featured || 78;
    const wBrowse = tabWidthsRef.current.browse || 88;
    const wDew = tabWidthsRef.current.dew || 88;
    const wAppShops = tabWidthsRef.current.app_shops || 110;
    const wMore = tabWidthsRef.current.more || 74;

    const widthAll = wFeatured + gap + wBrowse + gap + wDew + gap + wAppShops + hysteresis;
    const width3PlusMore = wFeatured + gap + wBrowse + gap + wDew + gap + wMore + hysteresis;
    const width2PlusMore = wFeatured + gap + wBrowse + gap + wMore + hysteresis;

    let targetCollapsed = 0;
    if (availableWidth >= widthAll) {
      targetCollapsed = 0;
    } else if (availableWidth >= width3PlusMore) {
      targetCollapsed = 1;
    } else if (availableWidth >= width2PlusMore) {
      targetCollapsed = 2;
    } else {
      targetCollapsed = 3;
    }

    setCollapsedCount(targetCollapsed);
  }, []);

  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    updateTabsLayout();

    const observer = new ResizeObserver(() => {
      updateTabsLayout();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateTabsLayout]);

  useLayoutEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth + 1 && collapsedCount < 3) {
      setCollapsedCount((prev) => Math.min(3, prev + 1));
    }
  });

  const showAppShops = collapsedCount < 1;
  const showDewShop = collapsedCount < 2;
  const showBrowse = collapsedCount < 3;
  const hasOverflow = collapsedCount > 0;

  const isMoreActive =
    (!showAppShops && activeTab === 'app_shops') ||
    (!showDewShop && activeTab === 'dew') ||
    (!showBrowse && (activeTab === 'browse' || activeTab === 'all'));

  const [items, setItems] = useState<ShopItem[]>([]);
  const [appShops, setAppShops] = useState<AppShopEntry[]>(APP_SHOPS_ITEMS);

  useEffect(() => {
    let mounted = true;
    appsApi.getApps().then((apps) => {
      if (mounted && Array.isArray(apps) && apps.length > 0) {
        setAppShops(mapAppsToShopItems(apps));
      }
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);
  const [collections, setCollections] = useState<ShopCollection[]>([]);
  const [heroCollection, setHeroCollection] = useState<ShopCollection | null>(null);
  const [balance, setBalance] = useState<ShopBalance>({ dew: 0, currencyCode: 'IDR' });
  const [inventory, setInventory] = useState<ShopItem[]>([]);
  const [wishlist, setWishlist] = useState<ShopItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const [activeModalItem, setActiveModalItem] = useState<ShopItem | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isEquipping, setIsEquipping] = useState(false);
  const [isWishlistDrawerOpen, setIsWishlistDrawerOpen] = useState(false);

  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ShopItem | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [productImageFile, setProductImageFile] = useState<File | null>(null);
  const [productImagePreview, setProductImagePreview] = useState<string>('');
  const [extraMediaFiles, setExtraMediaFiles] = useState<Record<ShopExtraMediaSlot, File | null>>(EMPTY_EXTRA_MEDIA_FILES);
  const [extraMediaPreviews, setExtraMediaPreviews] = useState<Record<ShopExtraMediaSlot, string>>(EMPTY_EXTRA_MEDIA_PREVIEWS);
  const productFileInputRef = useRef<HTMLInputElement>(null);

  const [newProductForm, setNewProductForm] = useState(DEFAULT_PRODUCT_FORM);
  const isAdmin = isOfficialDeveloperUser(currentUser);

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
        setExtraMediaPreviews((prev) => (prev.staticPng ? prev : { ...prev, staticPng: URL.createObjectURL(staticFile) }));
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
    setExtraMediaPreviews((prev) => ({ ...prev, [slot]: URL.createObjectURL(file) }));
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

  const fetchShopData = async () => {
    setIsLoading(true);
    try {
      const isAuth = Boolean(currentUser && (currentUser.id || currentUser.email));
      const [allItems, featuredRes, userBal, userInv, userWish] = await Promise.all([
        shopApi.getItems(),
        shopApi.getFeatured(),
        isAuth ? shopApi.getBalance() : Promise.resolve({ dew: 0, currencyCode: 'IDR' }),
        isAuth ? shopApi.getInventory() : Promise.resolve([]),
        isAuth ? shopApi.getWishlist() : Promise.resolve([]),
      ]);
      if (Array.isArray(allItems)) setItems(allItems);
      if (featuredRes && featuredRes.heroCollection) {
        setHeroCollection(featuredRes.heroCollection);
        setCollections(featuredRes.collections || []);
      }
      if (userBal && typeof (userBal as any).dew === 'number') {
        setBalance(userBal as any);
      } else if (!isAuth) {
        setBalance({ dew: 0, currencyCode: 'IDR' });
      }
      if (Array.isArray(userInv)) {
        setInventory(isAuth ? userInv : []);
      }
      if (Array.isArray(userWish)) {
        setWishlist(isAuth ? userWish : []);
      } else if (!isAuth) {
        setWishlist([]);
      }
    } catch (err) {
      console.warn('Failed to fetch shop data from API', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchShopData();
    const handleBalanceChanged = (e: any) => {
      if (e.detail) {
        setBalance(e.detail);
      } else if (currentUser) {
        shopApi.getBalance().then((b) => b && setBalance(b));
      }
    };
    window.addEventListener('anticeil_balance_changed', handleBalanceChanged);
    return () => window.removeEventListener('anticeil_balance_changed', handleBalanceChanged);
  }, [currentUser?.id, Boolean(currentUser)]);

  const ownedItemIds = useMemo(() => new Set(inventory.map((i) => i.id)), [inventory]);
  const wishlistedItemIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(wishlist.map((i) => i.id));
  }, [currentUser, wishlist]);

  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'price_asc' | 'price_desc' | 'name_asc'>('recent');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [showOnlyDew, setShowOnlyDew] = useState(false);
  const [showOnlyFeatured, setShowOnlyFeatured] = useState(false);
  const [showOnlyDiscount, setShowOnlyDiscount] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);

  useEffect(() => {
    const handleCategoryEvent = (e: any) => {
      const cat = typeof e.detail === 'string' ? e.detail : e.detail?.category;
      if (cat) {
        setActiveTab('browse');
        setBrowseCategory(cat);
        setSelectedTypes([cat]);
      }
    };
    window.addEventListener('anticeil:shop-category', handleCategoryEvent);
    return () => window.removeEventListener('anticeil:shop-category', handleCategoryEvent);
  }, []);

  const toggleType = (typeId: string) => {
    setSelectedTypes((prev) =>
      prev.includes(typeId) ? prev.filter((item) => item !== typeId) : [...prev, typeId]
    );
  };

  const toggleTheme = (themeId: string) => {
    setSelectedThemes((prev) =>
      prev.includes(themeId) ? prev.filter((item) => item !== themeId) : [...prev, themeId]
    );
  };

  const toggleColor = (colorId: string) => {
    setSelectedColor((prev) => (prev === colorId ? null : colorId));
  };

  const activeFilterCount = useMemo(() => {
    let count = selectedTypes.length + selectedThemes.length;
    if (showOnlyDew) count += 1;
    if (showOnlyFeatured) count += 1;
    if (showOnlyDiscount) count += 1;
    if (selectedColor) count += 1;
    return count;
  }, [selectedTypes, showOnlyDew, showOnlyFeatured, showOnlyDiscount, selectedColor, selectedThemes]);

  const handleResetFilters = () => {
    setSelectedTypes([]);
    setShowOnlyDew(false);
    setShowOnlyFeatured(false);
    setShowOnlyDiscount(false);
    setSelectedColor(null);
    setSelectedThemes([]);
  };

  const handleShowAllCatalog = () => {
    setActiveTab('all');
    setBrowseCategory(null);
    setSelectedApp(null);
    setSearchQuery('');
    handleResetFilters();
    setIsFilterDrawerOpen(false);
    setIsBrowseOpen(false);
    setIsMoreOpen(false);
  };

  const filteredItems = useMemo(() => {
    let list = [...items];

    if (activeTab === 'dew') {
      list = list.filter((i) => i.allowDew !== false && (i.priceDew ?? i.priceOrbs ?? 0) > 0);
    } else if (activeTab === 'featured') {
      list = list.filter((i) => i.featured);
    } else if (activeTab === 'app_shops' && selectedApp) {
      const targetApp = appShops.find((a) => a.name === selectedApp);
      const q = (targetApp?.query || selectedApp).toLowerCase();
      list = list.filter(
        (i) =>
          i.collection?.toLowerCase().includes(q) ||
          i.name?.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q)
      );
    } else if (activeTab === 'browse' && browseCategory && browseCategory !== 'all') {
      if (browseCategory === 'collabs') {
        list = list.filter((i) => i.featured || i.collection?.toLowerCase().includes('anticeil'));
      } else {
        list = list.filter((i) => i.category === browseCategory);
      }
    }

    if (selectedTypes.length > 0) {
      list = list.filter((i) => selectedTypes.includes(i.category));
    }
    if (showOnlyDew) {
      list = list.filter((i) => i.allowDew !== false && (i.priceDew ?? i.priceOrbs ?? 0) > 0);
    }
    if (showOnlyFeatured) {
      list = list.filter((i) => Boolean(i.featured));
    }
    if (showOnlyDiscount) {
      list = list.filter((i) =>
        Boolean(
          (i.discountPercent && i.discountPercent > 0) ||
            i.badge?.toLowerCase().includes('diskon') ||
            i.badge?.toLowerCase().includes('promo')
        )
      );
    }
    if (selectedColor) {
      const colorOpt = COLOR_OPTIONS.find((c) => c.id === selectedColor);
      if (colorOpt) {
        list = list.filter((i) => {
          const text = `${i.name} ${i.description} ${i.collection} ${i.badge || ''}`.toLowerCase();
          return colorOpt.keywords.some((kw) => text.includes(kw));
        });
      }
    }
    if (selectedThemes.length > 0) {
      list = list.filter((i) => {
        const text = `${i.name} ${i.description} ${i.collection} ${i.badge || ''}`.toLowerCase();
        return selectedThemes.some((themeId) => {
          const themeOpt = THEME_OPTIONS.find((opt) => opt.id === themeId);
          return themeOpt ? themeOpt.keywords.some((kw) => text.includes(kw)) : false;
        });
      });
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.name?.toLowerCase().includes(q) ||
          i.description?.toLowerCase().includes(q) ||
          i.collection?.toLowerCase().includes(q)
      );
    }
    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.priceIdr || (a.priceDew || 0) * 250) - (b.priceIdr || (b.priceDew || 0) * 250));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.priceIdr || (b.priceDew || 0) * 250) - (a.priceIdr || (a.priceDew || 0) * 250));
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [
    items,
    activeTab,
    browseCategory,
    selectedApp,
    selectedTypes,
    setSelectedTypes,
    showOnlyDew,
    showOnlyFeatured,
    showOnlyDiscount,
    selectedColor,
    setSelectedColor,
    selectedThemes,
    setSelectedThemes,
    searchQuery,
    sortBy,
  ]);

  const handleToggleWishlist = async (e: React.MouseEvent, item: ShopItem) => {
    e.stopPropagation();
    if (!currentUser) {
      if (requireAuth) {
        requireAuth(
          () => handleToggleWishlist(e, item),
          t('Wishlist Shop'),
          t('Masuk ke Anticeil untuk menambahkan item ke wishlist Anda.'),
        );
      } else {
        toast.info(t('Masuk ke Anticeil untuk menambahkan item ke wishlist Anda.'));
      }
      return;
    }
    try {
      const res = await shopApi.toggleWishlist(item.id, item);
      if (res.success) {
        if (Array.isArray(res.wishlist)) {
          setWishlist(res.wishlist);
        } else if (res.isWishlisted) {
          setWishlist((prev) => [...prev.filter((i) => i.id !== item.id), item]);
        } else {
          setWishlist((prev) => prev.filter((i) => i.id !== item.id));
        }
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('anticeil:wishlist-updated', { detail: res.wishlist }));
        }
        if (res.isWishlisted) {
          toast.success(t('Item ditambahkan ke Wishlist! ❤️'));
        } else {
          toast.info(t('Item dihapus dari Wishlist.'));
        }
      } else {
        toast.error(t('Gagal mengubah wishlist'));
      }
    } catch {
      toast.error(t('Gagal mengubah wishlist'));
    }
  };

  const handlePurchase = async (item: ShopItem, currency: 'dew' | 'idr') => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handlePurchase(item, currency),
        t('Beli Item Shop'),
        t('Masuk ke Anticeil untuk membeli avatar deco dan kosmetik.'),
      );
      return;
    }
    const isDewOnly = item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0;
    if (isDewOnly && currency === 'idr') {
      toast.error(t('Item Toko Dew eksklusif hanya dapat dibeli menggunakan Dew.'));
      return;
    }
    if (!isDewOnly && currency === 'dew') {
      toast.error(t('Item ini hanya dapat dibeli menggunakan uang asli (IDR).'));
      return;
    }
    setIsPurchasing(true);
    try {
      if (currency === 'idr') {
        const onShopPaid = async (verifyRes: any, gatewayLabel?: string) => {
          const verifiedItem = verifyRes?.item as ShopItem | undefined;
          if (verifiedItem?.id) {
            setInventory((prev) => [...prev.filter((i) => i.id !== verifiedItem.id), verifiedItem]);
            emitBadgesUpdated();
            toast.success(
              verifyRes?.message || (gatewayLabel ? t('Pembelian via {{gateway}} berhasil! 🎉', { gateway: gatewayLabel }) : t('Pembelian berhasil! 🎉')),
            );
            setActiveModalItem(null);
            return;
          }
          const refreshedInv = await shopApi.getInventory();
          if (Array.isArray(refreshedInv) && refreshedInv.some((i) => i.id === item.id)) {
            setInventory(refreshedInv);
            emitBadgesUpdated();
            toast.success((gatewayLabel ? t('Pembelian via {{gateway}} berhasil! 🎉', { gateway: gatewayLabel }) : t('Pembelian berhasil! 🎉')));
            setActiveModalItem(null);
            return;
          }
          const res = await shopApi.purchaseItem(item.id, 'idr', verifyRes?.orderId);
          if (res.success) {
            toast.success(
              res.message || (gatewayLabel ? t('Pembelian via {{gateway}} berhasil! 🎉', { gateway: gatewayLabel }) : t('Pembelian berhasil! 🎉')),
            );
            if (res.item) {
              setInventory((prev) => [...prev.filter((i) => i.id !== res.item!.id), res.item!]);
            }
            setActiveModalItem(null);
          } else {
            toast.error(res.message || t('Pembayaran belum terverifikasi lunas.'));
          }
        };
        await subscriptionsApi.runGatewayCheckout({
          mayarPayload: { isShop: true, itemId: item.id, itemName: item.name, price: item.priceIdr, allowDew: false },
          createMidtransToken: () =>
            api.request<{ snapToken: string; redirectUrl?: string; orderId: string; clientKey?: string }>(
              'POST',
              '/v1/billing/midtrans-token',
              { isShop: true, itemId: item.id, itemName: item.name, price: item.priceIdr },
            ),
          verifyMidtransPayment: (orderId) =>
            api.request<{ success?: boolean; message?: string; item?: ShopItem; orderId?: string }>(
              'POST',
              '/v1/billing/midtrans-verify',
              { orderId },
            ),
          mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengklaim item.'),
          verifyLoadingMessage: t('Memverifikasi transaksi...'),
          errorMessage: t('Pembayaran dibatalkan atau terjadi kesalahan'),
          onDone: () => setIsPurchasing(false),
          onVerified: async (verifyRes, gateway) => {
            await onShopPaid(verifyRes, gateway === 'Mayar' ? 'Mayar' : 'Midtrans');
          },
        });
        return;
      }

      const res = await shopApi.purchaseItem(item.id, currency);
      if (res.success) {
        toast.success(res.message || t('Pembelian berhasil! 🎉'));
        if (res.item) {
          setInventory((prev) => [...prev.filter((i) => i.id !== res.item!.id), res.item!]);
        }
        if (res.newBalance) {
          setBalance(res.newBalance);
          window.dispatchEvent(new CustomEvent('anticeil_balance_changed', { detail: res.newBalance }));
        }
        emitBadgesUpdated();
        setActiveModalItem(null);
      } else {
        toast.error(res.message || t('Gagal melakukan pembelian'));
      }
    } catch {
      toast.error(t('Terjadi kesalahan saat memproses pembelian'));
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleEquip = async (item: ShopItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleEquip(item),
        t('Pasang Item'),
        t('Masuk ke Anticeil untuk memasang item ke profil Anda.'),
      );
      return;
    }
    setIsEquipping(true);
    try {
      const slotMap: Record<string, string> = {
        avatar_decoration: 'avatarDecoration',
        profile_effect: 'profileEffect',
        profile_frame: 'profileFrame',
        nameplate: 'nameplate',
        profile_banner: 'bannerUrl',
        animated_avatar: 'avatarUrl',
        bundle: 'bundle',
      };
      const slot = slotMap[item.category] || 'profileTheme';
      const res = await shopApi.equipItem(item.id, slot);
      if (res.success) {
        if (res.profile && typeof window !== 'undefined') {
          try {
            localStorage.setItem('anticeil_user_profile', JSON.stringify(res.profile));
          } catch {}
          window.dispatchEvent(new CustomEvent('anticeil_profile_updated', { detail: res.profile }));
        }
        toast.success(t('Item berhasil dipasang ke profil Anda! ✨'));
        setActiveModalItem(null);
      } else {
        toast.error((res as any).message || t('Gagal memasang item'));
      }
    } catch {
      toast.error(t('Gagal memasang item'));
    } finally {
      setIsEquipping(false);
    }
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
        const res = await shopApi.updateItem(editingProduct.id, payload);
        if (res.success && res.item) {
          setItems((prev) => prev.map((i) => (i.id === editingProduct.id ? res.item! : i)));
          toast.success(res.message || t('Produk berhasil diperbarui! ✨'));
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
        const res = await shopApi.createItem(payload);
        if (res.success && res.item) {
          setItems((prev) => [res.item!, ...prev]);
          toast.success(res.message || t('Produk baru berhasil ditambahkan! 🎉'));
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
      const res = await shopApi.deleteItem(itemId);
      if (res.success) {
        setItems((prev) => prev.filter((i) => i.id !== itemId));
        toast.info(res.message || t('Item berhasil dihapus dari database Shop'));
      }
    } catch {
      toast.error(t('Gagal menghapus produk'));
    }
  };

  const handleOpenItemDetail = (item: ShopItem) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenItemDetail(item),
        t('Buka Detail Produk'),
        t('Masuk ke Anticeil untuk melihat dan membeli item di Shop.'),
      );
      return;
    }
    setActiveModalItem(item);
  };

  return {
    activeTab,
    setActiveTab,
    isBrowseOpen,
    setIsBrowseOpen,
    isAppShopsOpen,
    setIsAppShopsOpen,
    browseCategory,
    setBrowseCategory,
    selectedApp,
    setSelectedApp,
    searchQuery,
    setSearchQuery,
    isMoreOpen,
    setIsMoreOpen,
    expandedMoreSubmenu,
    setExpandedMoreSubmenu,
    tabsContainerRef,
    showAppShops,
    showDewShop,
    showBrowse,
    hasOverflow,
    isMoreActive,
    items,
    collections,
    heroCollection,
    balance,
    inventory,
    wishlist,
    isLoading,
    activeModalItem,
    setActiveModalItem,
    isPurchasing,
    isEquipping,
    isWishlistDrawerOpen,
    setIsWishlistDrawerOpen,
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
    isAdmin,
    ownedItemIds,
    wishlistedItemIds,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    sortBy,
    setSortBy,
    selectedTypes,
    setSelectedTypes,
    showOnlyDew,
    setShowOnlyDew,
    showOnlyFeatured,
    setShowOnlyFeatured,
    showOnlyDiscount,
    setShowOnlyDiscount,
    selectedColor,
    setSelectedColor,
    selectedThemes,
    setSelectedThemes,
    activeFilterCount,
    filteredItems,
    toggleType,
    toggleTheme,
    toggleColor,
    handleResetFilters,
    handleShowAllCatalog,
    handleOpenCreateProduct,
    handleOpenEditProduct,
    handleProductFileChange,
    handleRemoveProductImage,
    handleExtraMediaFileChange,
    handleRemoveExtraMedia,
    handleToggleWishlist,
    handlePurchase,
    handleEquip,
    handleSaveProduct,
    handleDeleteProduct,
    handleOpenItemDetail,
    appShops,
  };
}
