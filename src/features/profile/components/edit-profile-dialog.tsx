import React, { useState, useEffect, useRef, useCallback } from 'react';
import { uploadMediaToR2 } from '@/lib/upload';
import {
  ChevronDown,
  Pencil,
  Zap,
  Eye,
  X,
  Plus,
  Gamepad2,
  ExternalLink,
  Check,
  Trash2,
  Image as ImageIcon,
  Layers,
  Lock,
} from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FloatingSaveBar } from '@/components/ui/floating-save-bar';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import { useTranslation } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { resolveCssVarHex } from '@/lib/color-utils';
import { toast } from 'sonner';
import { ProfilePreviewCard } from '@/features/user-settings/components/tabs/profiles/profile-preview-card';
import {
  profileApi,
  type UserProfileWidgets,
} from '../api/profile-api';
import {
  gamesAppsApi,
  type UserConnectionItem,
} from '@/features/user-settings/api/games-apps-api';
import { PlatformLogo } from '@/features/user-settings/components/platform-logo';
import { connectGitHubWithOAuth, disconnectGitHubOAuth } from '@/lib/github-oauth';
import { coloniesApi } from '@/features/colonies/api/colonies-api';
import { shopApi, type ShopItem } from '@/features/shop/api/shop-api';
import { subscriptionsApi } from '@/features/billing/api/subscriptions-api';
import { hasNectarThemeAccess } from '@/features/billing/lib/plan-entitlements';
import { AnticeilAvatarMannequin } from '@/components/ui/anticeil-avatar-mannequin';
import { ProfilePopupSkeleton } from '@/components/ui/profile-popup-skeleton';
import type { Colony } from '@/chat/chat-types';
import {
  NAMEPLATE_OPTIONS,
  FRAME_OPTIONS,
  EFFECT_OPTIONS,
  THEME_OPTIONS,
  AVATAR_DECORATION_OPTIONS,
  DISPLAY_NAME_STYLE_OPTIONS,
} from '../data/profile-constants';
import { ProfileBoardSubtab } from './profile-board-subtab';
import { ProfileActivitySubtab } from './profile-activity-subtab';
import { ProfileWishlistSubtab } from './profile-wishlist-subtab';
import { ChangeDisplayNameStyleDialog } from './change-display-name-style-dialog';
import { SelectImageDialog } from './select-image-dialog';
import { PreviewNectarDialog } from './preview-nectar-dialog';
import { ProfileThemeColorPicker } from './profile-theme-color-picker';
import { ChangeAvatarDecorationDialog } from './change-avatar-decoration-dialog';
import { ChangeProfileCosmeticDialog } from './change-profile-cosmetic-dialog';
import { AvatarDecorationRenderer } from './avatar-decoration-renderer';
import { ChangeNameplateDialog } from './change-nameplate-dialog';
import { NameplateRenderer } from './nameplate-renderer';
import { NAMEPLATES_LIST } from '../data/nameplates';
import {
  parseDisplayNameStyle,
  getDisplayNameInlineStyles,
  serializeDisplayNameStyle,
  isLightColor,
  FONT_OPTIONS,
  LIMITED_TIME_FONT,
  EFFECT_OPTIONS as DISPLAY_EFFECT_OPTIONS,
  COLOR_SWATCHES,
} from '../data/display-name-styles';

export interface EditProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser: any;
  currentUserName: string;
  colonies?: Colony[];
  onNavigateSection?: (section: string) => void;
  onOpenUserSettings?: (section?: string) => void;
}

export function EditProfileDialog({
  open,
  onOpenChange,
  currentUser,
  currentUserName,
  colonies: initialColonies,
  onNavigateSection,
  onOpenUserSettings,
}: EditProfileDialogProps) {
  const { t } = useTranslation();
  const { theme: appTheme } = useTheme();
  const getThemeDefaultColors = useCallback(() => {
    const bg = resolveCssVarHex('--background', '#000000');
    return { primary: bg, accent: bg };
  }, [appTheme]);
  const defaultAvatar = currentUser?.imageUrl || currentUser?.avatar || null;
  const [profileSubTab, setProfileSubTab] = useState<'board' | 'activity' | 'wishlist'>('board');
  const [activeViewMode, setActiveViewMode] = useState<'edit' | 'preview' | 'widgets'>('edit');

  // Main Profile Core Fields
  const [profileBannerColor, setProfileBannerColor] = useState(() =>
    resolveCssVarHex('--profile-default-banner', '#5c4d44'),
  );
  const [profileBannerUrl, setProfileBannerUrl] = useState<string | null>(null);
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(defaultAvatar);
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);
  const [pendingAvatarFile, setPendingAvatarFile] = useState<File | null>(null);
  const [hasNectarAccess, setHasNectarAccess] = useState<boolean>(() => hasNectarThemeAccess());

  useEffect(() => {
    const syncPlan = () => setHasNectarAccess(hasNectarThemeAccess());
    window.addEventListener('anticeil_subscription_changed', syncPlan);
    if (open) {
      subscriptionsApi
        .getSubscription()
        .then(() => setHasNectarAccess(hasNectarThemeAccess()))
        .catch(syncPlan);
    }
    return () => window.removeEventListener('anticeil_subscription_changed', syncPlan);
  }, [open]);
  const [profileAvatarDecoration, setProfileAvatarDecoration] = useState<string>('none');
  const [profileStatusThought, setProfileStatusThought] = useState('');
  const [isEditingStatusThought, setIsEditingStatusThought] = useState(false);
  const [profileBioText, setProfileBioText] = useState('');
  const [isEditingBioText, setIsEditingBioText] = useState(false);
  const [profilePronouns, setProfilePronouns] = useState('');
  const [isEditingPronouns, setIsEditingPronouns] = useState(false);

  // Customization fields
  const [profileNameplate, setProfileNameplate] = useState('none');
  const [profileFrame, setProfileFrame] = useState('none');
  const [profileEffect, setProfileEffect] = useState('none');
  const [profileTheme, setProfileTheme] = useState('default');
  const [displayNameStyle, setDisplayNameStyle] = useState('default');

  // Discord-style Profile Customization States (default matches active app theme)
  const [themePrimary, setThemePrimary] = useState(() => getThemeDefaultColors().primary);
  const [themeAccent, setThemeAccent] = useState(() => getThemeDefaultColors().accent);
  const [isNameStyleDialogOpen, setIsNameStyleDialogOpen] = useState(false);
  const [isPreviewNectarOpen, setIsPreviewNectarOpen] = useState(false);
  const [isSelectImageOpen, setIsSelectImageOpen] = useState(false);
  const [selectImageMode, setSelectImageMode] = useState<'avatar' | 'banner'>('banner');
  const [isThemeColorPickerOpen, setIsThemeColorPickerOpen] = useState(false);
  const [themeColorPickerTarget, setThemeColorPickerTarget] = useState<'primary' | 'accent'>('primary');

  // Standalone Avatar Decoration, Nameplate, Effect & Frame Dialog states
  const [isAvatarDecorationDialogOpen, setIsAvatarDecorationDialogOpen] = useState(false);
  const [isNameplateDialogOpen, setIsNameplateDialogOpen] = useState(false);
  const [isProfileEffectDialogOpen, setIsProfileEffectDialogOpen] = useState(false);
  const [isProfileFrameDialogOpen, setIsProfileFrameDialogOpen] = useState(false);

  // Widgets State
  const [profileWidgets, setProfileWidgets] = useState<UserProfileWidgets>({
    customNote: null,
    interests: null,
    socialLinks: null,
    featuredColony: null,
    activity: null,
    showActivity: true,
    showConnections: true,
    dismissedSuggested: false,
  });

  const [userColoniesList, setUserColoniesList] = useState<Colony[]>(initialColonies || []);

  // Real Wishlist & Shop Catalog State
  const [wishlistItems, setWishlistItems] = useState<ShopItem[]>([]);
  const [catalogItems, setCatalogItems] = useState<ShopItem[]>([]);
  const [ownedItemIds, setOwnedItemIds] = useState<string[]>([]);
  const [shopAvatarDecorations, setShopAvatarDecorations] = useState<ShopItem[]>([]);
  const [hoveredShopDecoration, setHoveredShopDecoration] = useState<ShopItem | null>(null);
  const [isLoadingWishlist, setIsLoadingWishlist] = useState(false);
  const [newCustomWishlistInput, setNewCustomWishlistInput] = useState('');

  // Account Connections (GitHub OAuth)
  const [userConnections, setUserConnections] = useState<UserConnectionItem[]>([]);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const compressAndLoadImage = (
    file: File,
    maxWidth: number,
    maxHeight: number,
    onSuccess: (dataUrl: string) => void,
  ) => {
    if (!file.type.startsWith('image/')) {
      toast.error(t('Silakan pilih file gambar (PNG, JPG, WebP)'));
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/webp', 0.85);
          onSuccess(dataUrl);
        } else {
          onSuccess(e.target?.result as string);
        }

        // Upload to Cloudflare R2 and upgrade url if available
        uploadMediaToR2(file).then((remote) => {
          if (remote.isRemote && remote.url) {
            onSuccess(remote.url);
          }
        });
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Helper to persist widgets changes immediately to backend
  const persistWidgets = async (updatedWidgets: UserProfileWidgets) => {
    setProfileWidgets(updatedWidgets);
    try {
      await profileApi.updateProfile({
        widgets: {
          ...updatedWidgets,
          nameplate: profileNameplate,
          profileFrame: profileFrame,
          profileEffect: profileEffect,
          profileTheme: profileTheme,
          avatarDecoration: profileAvatarDecoration,
          displayNameStyle: displayNameStyle,
        },
      });
    } catch {}
  };

  // Load Profile, Connections, Colonies, Wishlist & Catalog
  // Keep default Profile Theme swatches synced when app theme changes (unless custom gradient is set)
  useEffect(() => {
    if (!profileTheme || !profileTheme.startsWith('custom:')) {
      const defaults = getThemeDefaultColors();
      setThemePrimary(defaults.primary);
      setThemeAccent(defaults.accent);
    }
  }, [appTheme, profileTheme, getThemeDefaultColors]);

  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);

  const buildProfileSnapshot = useCallback(
    (vals: {
      bannerColor: string;
      bannerUrl: string | null;
      avatarUrl: string | null;
      avatarDecoration: string;
      statusThought: string;
      bio: string;
      pronouns: string;
      nameplate: string;
      profileFrame: string;
      profileEffect: string;
      theme: string;
      displayNameStyle: string;
    }) => JSON.stringify(vals),
    [],
  );

  useEffect(() => {
    if (!open) {
      setSavedSnapshot(null);
      return;
    }

    const initialAvatar = profileAvatarUrl || defaultAvatar || null;
    if (defaultAvatar && !profileAvatarUrl) {
      setProfileAvatarUrl(defaultAvatar);
    }

    // Load main profile
    profileApi.getProfile().then((data) => {
      const nextBannerColor = data.bannerColor || profileBannerColor;
      const nextBannerUrl = data.bannerUrl !== undefined ? data.bannerUrl : profileBannerUrl;
      const nextAvatarUrl = data.avatarUrl || defaultAvatar || initialAvatar;
      const nextAvatarDecoration = data.avatarDecoration || profileAvatarDecoration;
      const nextStatusThought = data.statusThought !== undefined ? data.statusThought : profileStatusThought;
      const nextBio = data.bio !== undefined ? data.bio : profileBioText;
      const nextPronouns = data.pronouns !== undefined ? data.pronouns : profilePronouns;
      const nextNameplate = data.nameplate || profileNameplate;
      const nextProfileFrame = data.profileFrame || profileFrame;
      const nextProfileEffect = data.profileEffect || profileEffect;
      const nextTheme = data.theme || profileTheme;
      const nextDisplayNameStyle = data.displayNameStyle || displayNameStyle;

      if (data.bannerColor) setProfileBannerColor(data.bannerColor);
      if (data.bannerUrl !== undefined) setProfileBannerUrl(data.bannerUrl);
      if (data.avatarUrl) {
        setProfileAvatarUrl(data.avatarUrl);
      } else if (defaultAvatar) {
        setProfileAvatarUrl(defaultAvatar);
      }
      if (data.avatarDecoration) setProfileAvatarDecoration(data.avatarDecoration);
      if (data.statusThought !== undefined) setProfileStatusThought(data.statusThought);
      if (data.bio !== undefined) setProfileBioText(data.bio);
      if (data.pronouns !== undefined) setProfilePronouns(data.pronouns);
      if (data.nameplate) setProfileNameplate(data.nameplate);
      if (data.profileFrame) setProfileFrame(data.profileFrame);
      if (data.profileEffect) setProfileEffect(data.profileEffect);
      if (data.theme) {
        setProfileTheme(data.theme);
        if (data.theme.startsWith('custom:')) {
          const parts = data.theme.replace('custom:', '').split(',');
          if (parts[0]) setThemePrimary(parts[0]);
          if (parts[1]) setThemeAccent(parts[1]);
        } else {
          const defaults = getThemeDefaultColors();
          setThemePrimary(defaults.primary);
          setThemeAccent(defaults.accent);
        }
      } else {
        const defaults = getThemeDefaultColors();
        setThemePrimary(defaults.primary);
        setThemeAccent(defaults.accent);
      }
      if (data.displayNameStyle) setDisplayNameStyle(data.displayNameStyle);

      if (data.widgets) {
        setProfileWidgets((prev) => ({ ...prev, ...data.widgets }));
      }

      setSavedSnapshot(
        buildProfileSnapshot({
          bannerColor: nextBannerColor,
          bannerUrl: nextBannerUrl,
          avatarUrl: nextAvatarUrl,
          avatarDecoration: nextAvatarDecoration,
          statusThought: nextStatusThought,
          bio: nextBio,
          pronouns: nextPronouns,
          nameplate: nextNameplate,
          profileFrame: nextProfileFrame,
          profileEffect: nextProfileEffect,
          theme: nextTheme,
          displayNameStyle: nextDisplayNameStyle,
        }),
      );
    });

    // Load real user connections
    gamesAppsApi.getUserConnections().then(setUserConnections);

    // Load real user wishlist and catalog items
    setIsLoadingWishlist(true);
    Promise.all([
      shopApi.getWishlist(),
      shopApi.getItems(),
      shopApi.getItems('avatar_decoration'),
      shopApi.getInventory().catch(() => []),
    ])
      .then(([wList, cList, dList, invList]) => {
        setWishlistItems(wList || []);
        setCatalogItems(cList || []);
        setOwnedItemIds((invList || []).map((it: any) => it.id || it.itemId).filter(Boolean));
        if (Array.isArray(dList) && dList.length > 0) {
          setShopAvatarDecorations(dList);
        } else if (Array.isArray(cList)) {
          setShopAvatarDecorations(cList.filter(i => i.category === 'avatar_decoration' || i.itemTypes?.includes('avatar_decoration')));
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingWishlist(false));

    // Load colonies if not passed
    if (!initialColonies || initialColonies.length === 0) {
      coloniesApi.getColonies().then((cols) => {
        if (cols && cols.length > 0) setUserColoniesList(cols);
      }).catch(() => {});
    } else {
      setUserColoniesList(initialColonies);
    }
  }, [open, currentUser, defaultAvatar, initialColonies]);

  const handleHoverDecorationBox = useCallback(async () => {
    let list = shopAvatarDecorations;
    if (!list || list.length === 0) {
      if (catalogItems.length > 0) {
        list = catalogItems.filter(i => i.category === 'avatar_decoration' || i.itemTypes?.includes('avatar_decoration'));
      }
      if (!list || list.length === 0) {
        try {
          const items = await shopApi.getItems('avatar_decoration');
          if (Array.isArray(items) && items.length > 0) {
            list = items;
            setShopAvatarDecorations(items);
          }
        } catch {
          // ignore
        }
      }
    }

    if (list && list.length > 0) {
      const randomItem = list[Math.floor(Math.random() * list.length)];
      setHoveredShopDecoration(randomItem);
    }
  }, [shopAvatarDecorations, catalogItems]);

  const effectiveDecoration = hoveredShopDecoration
    ? (hoveredShopDecoration.gifUrl || hoveredShopDecoration.bannerUrl || hoveredShopDecoration.previewIcon || hoveredShopDecoration.id)
    : profileAvatarDecoration;

  const handleSaveProfile = async () => {
    setIsSaving(true);
    try {
      // Save Global Main Profile
      const mergedWidgets: UserProfileWidgets = {
        ...profileWidgets,
        nameplate: profileNameplate,
        profileFrame: profileFrame,
        profileEffect: profileEffect,
        profileTheme: profileTheme,
        avatarDecoration: profileAvatarDecoration,
        displayNameStyle: displayNameStyle,
        wishlist: wishlistItems as any,
      };

      let finalBannerUrl = profileBannerUrl;
      if (pendingBannerFile) {
        const up = await uploadMediaToR2(pendingBannerFile, pendingBannerFile.name, { scope: 'personal' });
        if (up.url) finalBannerUrl = up.url;
      }

      let finalAvatarUrl = profileAvatarUrl === defaultAvatar ? null : profileAvatarUrl;
      if (pendingAvatarFile) {
        const up = await uploadMediaToR2(pendingAvatarFile, pendingAvatarFile.name, { scope: 'personal' });
        if (up.url) finalAvatarUrl = up.url;
      }

      await profileApi.updateProfile({
        bannerColor: profileBannerColor,
        bannerUrl: finalBannerUrl,
        avatarUrl: finalAvatarUrl,
        avatarDecoration: profileAvatarDecoration,
        statusThought: profileStatusThought,
        bio: profileBioText,
        pronouns: profilePronouns,
        nameplate: profileNameplate,
        profileFrame: profileFrame,
        profileEffect: profileEffect,
        theme: profileTheme,
        displayNameStyle: displayNameStyle,
        widgets: mergedWidgets,
      });
      if (finalBannerUrl !== profileBannerUrl) setProfileBannerUrl(finalBannerUrl);
      if (finalAvatarUrl && finalAvatarUrl !== profileAvatarUrl) setProfileAvatarUrl(finalAvatarUrl);
      setPendingBannerFile(null);
      setPendingAvatarFile(null);
      setSavedSnapshot(
        buildProfileSnapshot({
          bannerColor: profileBannerColor,
          bannerUrl: finalBannerUrl,
          avatarUrl: finalAvatarUrl || defaultAvatar || null,
          avatarDecoration: profileAvatarDecoration,
          statusThought: profileStatusThought,
          bio: profileBioText,
          pronouns: profilePronouns,
          nameplate: profileNameplate,
          profileFrame: profileFrame,
          profileEffect: profileEffect,
          theme: profileTheme,
          displayNameStyle: displayNameStyle,
        }),
      );
      toast.success(t('Profil berhasil diperbarui dan disimpan! 🎉'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan profil'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleNectarCta = () => {
    onOpenChange(false);
    if (onOpenUserSettings) {
      onOpenUserSettings('nitro');
    } else if (onNavigateSection) {
      onNavigateSection('nitro');
    }
  };

  const handleThemeColorChange = (newColor: string) => {
    if (themeColorPickerTarget === 'primary') {
      setThemePrimary(newColor);
      setProfileTheme(`custom:${newColor},${themeAccent}`);
    } else {
      setThemeAccent(newColor);
      setProfileTheme(`custom:${themePrimary},${newColor}`);
    }
  };

  const handleRandomizeNectarProfile = () => {
    const allFonts = [...FONT_OPTIONS, LIMITED_TIME_FONT];
    const randomFont = allFonts[Math.floor(Math.random() * allFonts.length)];
    const randomEffect = DISPLAY_EFFECT_OPTIONS[Math.floor(Math.random() * DISPLAY_EFFECT_OPTIONS.length)];
    const randomColor = COLOR_SWATCHES[Math.floor(Math.random() * COLOR_SWATCHES.length)];
    const randomStyle = serializeDisplayNameStyle({
      fontId: randomFont.id,
      effectId: randomEffect.id,
      color: randomColor,
    });
    setDisplayNameStyle(randomStyle);

    const randomPrimary = COLOR_SWATCHES[Math.floor(Math.random() * COLOR_SWATCHES.length)];
    const randomAccent = COLOR_SWATCHES[Math.floor(Math.random() * COLOR_SWATCHES.length)];
    setThemePrimary(randomPrimary);
    setThemeAccent(randomAccent);
    setProfileTheme(`custom:${randomPrimary},${randomAccent}`);
  };

  // Real Wishlist Handlers
  const handleToggleWishlist = async (itemId: string, itemTitle?: string) => {
    const matchedItem =
      catalogItems.find((c) => c.id === itemId) ||
      wishlistItems.find((w) => w.id === itemId);
    const wasWishlisted = wishlistItems.some((w) => w.id === itemId);

    // Optimistic update
    const optimisticList = wasWishlisted
      ? wishlistItems.filter((w) => w.id !== itemId)
      : matchedItem
      ? [...wishlistItems, matchedItem]
      : [...wishlistItems, { id: itemId, name: itemTitle || itemId } as any];
    setWishlistItems(optimisticList);

    try {
      const res = await shopApi.toggleWishlist(itemId, matchedItem);
      if (res.success) {
        const nextList = res.wishlist || (await shopApi.getWishlist());
        setWishlistItems(nextList);
        setProfileWidgets((prev) => ({ ...prev, wishlist: nextList as any }));
        window.dispatchEvent(new CustomEvent('anticeil_wishlist_updated', { detail: nextList }));
        if (res.isWishlisted) {
          toast.success(t('{{name}} ditambahkan ke Wishlist! ❤️', { name: itemTitle || 'Item' }));
        } else {
          toast.info(t('{{name}} dihapus dari Wishlist', { name: itemTitle || 'Item' }));
        }
      } else {
        setWishlistItems(wishlistItems);
        toast.error(t('Gagal memperbarui Wishlist. Pastikan Anda sudah masuk.'));
      }
    } catch {
      setWishlistItems(wishlistItems);
      toast.error(t('Gagal memperbarui Wishlist'));
    }
  };

  const handleRemoveFromWishlist = async (itemId: string) => {
    try {
      const res = await shopApi.toggleWishlist(itemId);
      if (res.success) {
        const nextList = res.wishlist || (await shopApi.getWishlist());
        setWishlistItems(nextList);
        setProfileWidgets((prev) => ({ ...prev, wishlist: nextList as any }));
        toast.info(t('Item dihapus dari Wishlist'));
      }
    } catch {
      toast.error(t('Gagal menghapus item dari Wishlist'));
    }
  };

  const handleAddCustomWishlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomWishlistInput.trim()) return;
    const name = newCustomWishlistInput.trim();
    try {
      const res = await shopApi.createItem({
        name,
        category: 'avatar_decoration',
        collection: 'Kustom Anticeil',
        description: `Item kustom wishlist: ${name}`,
        priceDew: 160,
        priceOrbs: 160,
        priceIdr: 35000,
        previewIcon: '✨',
      });
      if (res && res.item) {
        const toggleRes = await shopApi.toggleWishlist(res.item.id);
        const nextList = toggleRes.wishlist || (await shopApi.getWishlist());
        setWishlistItems(nextList);
        setProfileWidgets((prev) => ({ ...prev, wishlist: nextList as any }));
        const freshCatalog = await shopApi.getItems();
        setCatalogItems(freshCatalog);
        setNewCustomWishlistInput('');
        toast.success(t('Item "{{name}}" berhasil ditambahkan ke Wishlist! 🎁', { name }));
      }
    } catch {
      toast.error(t('Gagal menambahkan item kustom'));
    }
  };

  const handlePreviewShopItem = (item: ShopItem) => {
    if (item.category === 'avatar_decoration' || (item.itemTypes && item.itemTypes.includes('avatar_decoration'))) {
      setProfileAvatarDecoration(item.id);
    } else if (item.category === 'nameplate' || (item.itemTypes && item.itemTypes.includes('nameplate'))) {
      setProfileNameplate(item.id);
    } else if (item.category === 'profile_effect' || (item.itemTypes && item.itemTypes.includes('profile_effect'))) {
      setProfileEffect(item.id);
    } else if (item.category === 'profile_frame' || (item.itemTypes && item.itemTypes.includes('profile_frame'))) {
      setProfileFrame(item.id);
    } else if (item.category === 'profile_banner' || (item.itemTypes && item.itemTypes.includes('profile_banner'))) {
      setProfileBannerUrl(item.gifUrl || item.bannerUrl || item.previewIcon || null);
    } else if (item.category === 'theme' || (item.itemTypes && item.itemTypes.includes('theme'))) {
      setProfileTheme(item.id);
    }
    toast.success(t('Preview "{{name}}" ditampilkan di kartu profil!', { name: item.name }));
  };

  const handleOpenShop = (category?: string) => {
    setIsAvatarDecorationDialogOpen(false);
    setIsNameplateDialogOpen(false);
    setIsSelectImageOpen(false);
    setIsNameStyleDialogOpen(false);
    setIsPreviewNectarOpen(false);
    setIsThemeColorPickerOpen(false);
    setIsConnectModalOpen(false);
    onOpenChange(false);
    window.history.pushState({}, '', '/shop');
    window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
    window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
    if (category) {
      window.dispatchEvent(new CustomEvent('anticeil:shop-category', { detail: category }));
    }
    toast.success(t('Membuka Shop Katalog! 🏪'));
  };

  const [isConnectingPlatform, setIsConnectingPlatform] = useState(false);

  // Connect Account Handler (Real Fullstack GitHub OAuth)
  const handleConnectGitHubOAuth = async () => {
    if (isConnectingPlatform) return;
    setIsConnectingPlatform(true);
    try {
      const gh = await connectGitHubWithOAuth(currentUser?.id);
      const updatedList = await gamesAppsApi.getUserConnections();
      setUserConnections(updatedList);
      setIsConnectModalOpen(false);
      toast.success(t('Akun GitHub (@{{username}}) terverifikasi & terhubung via OAuth!', { username: gh.login || 'GitHub' }));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghubungkan akun GitHub via OAuth'));
    } finally {
      setIsConnectingPlatform(false);
    }
  };

  const handleDisconnectGitHubOAuth = async () => {
    if (isConnectingPlatform) return;
    setIsConnectingPlatform(true);
    try {
      await disconnectGitHubOAuth(currentUser?.id);
      setUserConnections((prev) => prev.filter((c) => c.platformId !== 'github'));
      setIsConnectModalOpen(false);
      toast.success(t('Koneksi GitHub diputus'));
    } catch {
      toast.error(t('Gagal memutus koneksi GitHub'));
    } finally {
      setIsConnectingPlatform(false);
    }
  };

  // Active display values for Middle Preview Card
  const activeAvatar = profileAvatarUrl || defaultAvatar;
  const activeName = currentUserName;
  const activeBannerColor = profileBannerColor;
  const activeBannerUrl = profileBannerUrl;
  const activeBio = profileBioText;

  const applyCosmeticWithUrl = (
    slot: 'avatarDecoration' | 'nameplate' | 'profileEffect' | 'profileFrame',
    newId: string,
  ) => {
    const matched = catalogItems.find((c) => c.id === newId);
    const mediaUrl = matched?.gifUrl || (matched as any)?.bannerUrl || matched?.previewIcon || null;
    setProfileWidgets((prev) => {
      const nextCustom = { ...(prev.customCosmeticUrls || {}) };
      if (newId === 'none' || !mediaUrl) {
        delete nextCustom[slot];
      } else {
        nextCustom[slot] = mediaUrl;
      }
      return { ...prev, customCosmeticUrls: nextCustom };
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="two-pane"
        showCloseButton={false}
        className={cn(LAYOUT_DIALOG_SPACING.TWO_PANE_CONTAINER, 'bg-card z-[70]')}
        overlayClassName="z-[70]"
      >
        <DialogTitle className="sr-only">{t('Edit Profiles')}</DialogTitle>

        <div className="flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden relative">
        {/* Mobile Header (< md) */}
        <div className="flex md:hidden items-center justify-between px-4 py-2.5 border-b border-border/60 bg-card shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-foreground">{t('Edit Profil')}</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title={t('Tutup')}
            aria-label={t('Tutup')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mobile 3-Way Navigation Tab Switcher (< md) */}
        <div className="flex md:hidden items-center px-3 py-2 bg-muted/40 border-b border-border/60 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setActiveViewMode('edit')}
            className={cn(
              'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
              activeViewMode === 'edit'
                ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
            )}
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t('Edit')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveViewMode('preview')}
            className={cn(
              'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
              activeViewMode === 'preview'
                ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
            )}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{t('Pratinjau')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveViewMode('widgets')}
            className={cn(
              'flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
              activeViewMode === 'widgets'
                ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
            )}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t('Widget')}</span>
          </button>
        </div>

        {/* Close Button Top-Right (>= md) */}
        <div className="hidden md:flex absolute top-3.5 right-4 z-50">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title={t('Tutup')}
            aria-label={t('Tutup')}
          >
            <X className="w-4 h-4 stroke-[2.2]" />
          </button>
        </div>

        {/* Main Profile Editor Body (Responsive: Mobile 1-Col | Tablet 2-Col | Desktop 3-Col) */}
        <div className="flex-1 w-full min-h-0 overflow-hidden flex flex-col md:flex-row">
          {/* COLUMN 1: LEFT AREA (Edit Form) */}
          <div
            className={cn(
              'flex-1 min-h-0 md:flex-initial md:h-full bg-background/30 overflow-y-auto custom-scrollbar overflow-x-hidden space-y-4 flex-col',
              LAYOUT_DIALOG_SPACING.COMPACT_PANE_PADDING,
              activeViewMode === 'edit' || (activeViewMode !== 'widgets' && activeViewMode !== 'preview') ? 'flex' : 'hidden',
              activeViewMode !== 'widgets' ? 'md:flex' : 'md:hidden',
              'xl:flex',
              'w-full md:w-1/2 xl:w-[320px] 2xl:w-[360px]',
              'border-b-0 md:border-r border-border/60'
            )}
          >
            {/* Tablet 2-Way Tab Switcher (md to < xl) */}
            <div className="hidden md:flex xl:hidden items-center p-1 bg-muted/60 rounded-xl gap-1 border border-border/50 shrink-0">
              <button
                type="button"
                onClick={() => setActiveViewMode('edit')}
                className={cn(
                  'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  activeViewMode !== 'widgets'
                    ? 'bg-card text-foreground shadow-xs border border-border/80'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t('Edit Profil')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveViewMode('widgets')}
                className={cn(
                  'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  activeViewMode === 'widgets'
                    ? 'bg-card text-foreground shadow-xs border border-border/80'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t('Widget & Tab')}</span>
              </button>
            </div>

            <div className="space-y-4">
              {/* 1. Nameplate Card matching Discord */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Nameplate')}
                </span>
                <div
                  onClick={() => setIsNameplateDialogOpen(true)}
                  className="h-14 rounded-xl border border-border bg-muted/40 hover:border-primary/70 px-4 flex items-center justify-between cursor-pointer group transition-all relative overflow-hidden"
                  title={t('Change Nameplate')}
                >
                  {/* Nameplate background if active */}
                  {profileNameplate && profileNameplate !== 'none' && (
                    <NameplateRenderer nameplateId={profileNameplate} />
                  )}

                  {/* Left avatar placeholder & pill bar */}
                  <div className="flex items-center gap-3 relative z-10 pointer-events-none">
                    <div className="size-8 rounded-full bg-secondary border border-border flex items-center justify-center relative">
                      <Gamepad2 className="w-4 h-4 text-muted-foreground" />
                      <div className="absolute bottom-0 right-0 size-2 rounded-full bg-status-offline border border-card" />
                    </div>
                    {profileNameplate && profileNameplate !== 'none' ? (
                      <span className="font-bold text-xs text-scrim-foreground drop-shadow-sm">
                        {NAMEPLATES_LIST.find((n) => n.id === profileNameplate)?.name || profileNameplate}
                      </span>
                    ) : (
                      <div className="w-24 sm:w-32 h-3 rounded-full bg-muted-foreground/25" />
                    )}
                  </div>

                  {/* Right circle plus icon */}
                  <div className="size-7 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center border border-border group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all relative z-10">
                    <Plus className="w-4 h-4" />
                  </div>
                </div>
              </div>

                {/* 2. Avatar & Frame Decoration */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Avatar & Decoration')}
                  </span>
                  <input
                    type="file"
                    ref={avatarInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        compressAndLoadImage(file, 256, 256, (dataUrl) => {
                          setProfileAvatarUrl(dataUrl);
                          toast.success(t('Foto avatar dipilih!'));
                        });
                      }
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Left Card: Avatar */}
                    <div
                      onClick={() => {
                        setSelectImageMode('avatar');
                        setIsSelectImageOpen(true);
                      }}
                      className="aspect-square rounded-xl border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-center cursor-pointer group relative transition-all"
                      title={t('Pilih Avatar')}
                    >
                      <div className="size-16 sm:size-18 rounded-full overflow-hidden border border-border/80 bg-muted/40 flex items-center justify-center text-xl shadow-inner relative group-hover:scale-105 transition-transform">
                        {activeAvatar ? (
                          <img
                            src={activeAvatar}
                            alt="Avatar"
                            className="size-full object-cover"
                          />
                        ) : (
                          <div className="size-full flex items-center justify-center bg-sidebar-primary/20 text-sidebar-primary font-bold text-base select-none">
                            {currentUserName ? currentUserName.slice(0, 2).toUpperCase() : 'U'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Card: Decoration with smoky ring & (+) badge */}
                    <div
                      onClick={() => setIsAvatarDecorationDialogOpen(true)}
                      onMouseEnter={handleHoverDecorationBox}
                      onMouseLeave={() => setHoveredShopDecoration(null)}
                      className="aspect-square rounded-xl border border-border bg-muted/40 hover:border-primary/70 flex items-center justify-center cursor-pointer group relative transition-all"
                      title={hoveredShopDecoration ? t('Contoh Toko: {{name}}', { name: hoveredShopDecoration.name }) : t('Pilih Dekorasi Avatar')}
                    >
                      <div className="relative size-16 sm:size-18 rounded-full flex items-center justify-center">
                        {effectiveDecoration && effectiveDecoration !== 'none' ? (
                          <>
                            <div className="size-full rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden">
                              <AnticeilAvatarMannequin
                                size="md"
                                statusDot={false}
                                className="size-full"
                              />
                            </div>
                            <AvatarDecorationRenderer decorationId={effectiveDecoration} />
                          </>
                        ) : (
                          <div className="relative size-full rounded-full flex items-center justify-center">
                            <div className="size-full rounded-full bg-muted border border-border/50 flex items-center justify-center overflow-hidden">
                              <AnticeilAvatarMannequin
                                size="md"
                                statusDot={false}
                                className="size-full"
                              />
                            </div>

                            {/* Plus badge in the center only when no decoration */}
                            <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                              <div className="size-7 rounded-full bg-secondary border border-border text-secondary-foreground flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                                <Plus className="w-4 h-4" />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Random Shop Decoration Name Tag when hovered */}
                      {hoveredShopDecoration && (
                        <div className="absolute bottom-1.5 inset-x-2 text-center pointer-events-none z-30">
                          <span className="text-[10px] font-bold text-scrim-foreground bg-scrim/90 px-2 py-0.5 rounded-full border border-scrim-border truncate inline-block max-w-[90%] shadow-xs animate-in fade-in zoom-in-95 duration-150">
                            {hoveredShopDecoration.name}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Banner Color & Image */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Banner Color & Image')}
                  </span>
                  <input
                    type="file"
                    ref={bannerInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        compressAndLoadImage(file, 800, 300, (dataUrl) => {
                          setProfileBannerUrl(dataUrl);
                          toast.success(t('Foto banner dipilih!'));
                        });
                      }
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={profileBannerColor}
                      onChange={(e) => setProfileBannerColor(e.target.value)}
                      className="size-8 rounded-lg border border-border cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={profileBannerColor}
                      onChange={(e) => setProfileBannerColor(e.target.value)}
                      className="w-20 text-xs p-1.5 rounded-lg border border-border/80 bg-card text-foreground font-mono"
                    />
                    <Button
                      size="sm"
                      variant="tealOutline"
                      onClick={() => {
                        setSelectImageMode('banner');
                        setIsSelectImageOpen(true);
                      }}
                      className="flex-1 text-xs h-8 font-semibold cursor-pointer"
                    >
                      <ImageIcon className="w-3.5 h-3.5 mr-1" />
                      {t('Pilih Banner')}
                    </Button>
                    {profileBannerUrl && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setProfileBannerUrl(null)}
                        className="h-8 px-2 text-destructive hover:bg-destructive/10"
                        title={t('Hapus Gambar Banner')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* 4. Profile Effect & Frame (Discord 2-Card Picker) */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Profile Effect & Frame')}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {/* Profile Effect Card */}
                    <button
                      type="button"
                      onClick={() => setIsProfileEffectDialogOpen(true)}
                      title={t('Change Profile Effect')}
                      className="relative aspect-square rounded-xl bg-muted/40 border border-border hover:border-primary/70 p-2 flex items-center justify-center overflow-hidden transition-all cursor-pointer group"
                    >
                      <div className="opacity-85 group-hover:opacity-100 transition-opacity">
                        <ProfilePopupSkeleton size="xs" effectId={profileEffect} />
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                        <div className="size-7 rounded-full bg-background/90 border border-border text-foreground flex items-center justify-center shadow-md group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                          <Plus className="w-4 h-4" />
                        </div>
                      </div>
                      {profileEffect && profileEffect !== 'none' && (
                        <span className="absolute bottom-1.5 inset-x-1.5 text-[9px] font-bold text-center text-primary bg-background/90 border border-primary/30 rounded-full px-1.5 py-0.5 truncate z-20">
                          {EFFECT_OPTIONS.find((e) => e.id === profileEffect)?.label || profileEffect}
                        </span>
                      )}
                    </button>

                    {/* Profile Frame Card */}
                    <button
                      type="button"
                      onClick={() => setIsProfileFrameDialogOpen(true)}
                      title={t('Change Profile Frame')}
                      className="relative aspect-square rounded-xl bg-muted/40 border border-border hover:border-primary/70 p-2 flex items-center justify-center overflow-hidden transition-all cursor-pointer group"
                    >
                      <div className="opacity-85 group-hover:opacity-100 transition-opacity">
                        <ProfilePopupSkeleton
                          size="xs"
                          frameId={profileFrame}
                          frameClassName={
                            !profileFrame || profileFrame === 'none'
                              ? 'border border-dashed border-border/80'
                              : undefined
                          }
                        />
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                        <div className="size-7 rounded-full bg-background/90 border border-border text-foreground flex items-center justify-center shadow-md group-hover:scale-110 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                          <Plus className="w-4 h-4" />
                        </div>
                      </div>
                      {profileFrame && profileFrame !== 'none' && (
                        <span className="absolute bottom-1.5 inset-x-1.5 text-[9px] font-bold text-center text-primary bg-background/90 border border-primary/30 rounded-full px-1.5 py-0.5 truncate z-20">
                          {FRAME_OPTIONS.find((f) => f.id === profileFrame)?.label || profileFrame}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

                {/* Discord-style Nectar-Locked Customization Section */}
                <div className="relative mt-4 pt-5 p-3.5 rounded-2xl bg-gradient-to-b from-primary/20 via-tier-nectar/15 to-card border border-primary/35 space-y-4 shadow-sm">
                  {/* Top-center Lock Badge */}
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 size-7 rounded-full bg-card border border-primary/40 shadow-md flex items-center justify-center">
                    <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>

                  {/* 1. Nectar Promo Header & Preview CTA */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-medium text-foreground leading-snug">
                      {t('Level up your look, only with')}{' '}
                      <button
                        type="button"
                        onClick={handleNectarCta}
                        className="text-primary hover:underline font-bold cursor-pointer"
                      >
                        Nectar
                      </button>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setIsPreviewNectarOpen(true)}
                      className="w-full text-xs h-8 font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-sm rounded-lg flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('Preview Nectar')}</span>
                    </Button>
                  </div>

                  {/* 2. Display Name Style */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('Display Name Style')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsNameStyleDialogOpen(true)}
                      className="w-full h-12 px-3 rounded-xl bg-background/80 border border-border/80 hover:border-primary flex items-center justify-center transition-all cursor-pointer group shadow-xs"
                    >
                      <span
                        className="text-base font-black truncate group-hover:scale-105 transition-transform"
                        style={getDisplayNameInlineStyles(parseDisplayNameStyle(displayNameStyle), {
                          isLightBackground: appTheme === 'light',
                        })}
                      >
                        {currentUserName}
                      </span>
                    </button>
                  </div>

                  {/* 3. Profile Theme (Dual Color Gradient Box) */}
                  <div className="space-y-1.5 relative">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('Profile Theme')}
                    </span>
                    <div
                      className="w-full h-24 rounded-xl border border-border/80 p-2.5 flex flex-col justify-between relative shadow-xs overflow-hidden"
                      style={{
                        background: `linear-gradient(to bottom, ${themePrimary}, ${themeAccent})`,
                      }}
                    >
                      {/* Top Color Box (Primary) */}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setThemeColorPickerTarget('primary');
                            setIsThemeColorPickerOpen(true);
                          }}
                          title={t('Pilih Warna Utama')}
                          className={cn(
                            'size-6 rounded-lg border-2 shadow-md cursor-pointer hover:scale-110 transition-transform',
                            isLightColor(themePrimary) ? 'border-qr-fg/45' : 'border-qr-bg',
                          )}
                          style={{ backgroundColor: themePrimary }}
                        />
                      </div>
                      {/* Bottom Color Box (Accent) */}
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setThemeColorPickerTarget('accent');
                            setIsThemeColorPickerOpen(true);
                          }}
                          title={t('Pilih Warna Aksen')}
                          className={cn(
                            'size-6 rounded-lg border-2 shadow-md cursor-pointer hover:scale-110 transition-transform',
                            isLightColor(themeAccent) ? 'border-qr-fg/45' : 'border-qr-bg',
                          )}
                          style={{ backgroundColor: themeAccent }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 4. Profile Banner */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('Profile Banner')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectImageMode('banner');
                        setIsSelectImageOpen(true);
                      }}
                      className="w-full h-16 rounded-xl border border-border/80 hover:border-primary bg-cover bg-center overflow-hidden transition-all cursor-pointer shadow-xs relative group flex items-center justify-center bg-background/80"
                      style={{
                        backgroundColor: profileBannerColor,
                        backgroundImage: profileBannerUrl ? `url(${profileBannerUrl})` : undefined,
                      }}
                    >
                      <div className="absolute inset-0 bg-scrim/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="text-[11px] font-bold text-scrim-foreground bg-scrim/85 px-3 py-1 rounded-full">
                          {t('Ubah Banner')}
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* 5. Animated Avatar */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('Animated Avatar')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectImageMode('avatar');
                        setIsSelectImageOpen(true);
                      }}
                      className="w-full h-16 rounded-xl bg-background/80 border border-border/80 hover:border-primary flex items-center justify-center transition-all cursor-pointer group shadow-xs"
                    >
                      <div className="size-11 rounded-full border-2 border-border overflow-hidden shadow-sm group-hover:scale-105 transition-transform">
                        {profileAvatarUrl ? (
                          <img
                            src={profileAvatarUrl}
                            alt="Avatar"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center font-bold text-foreground text-xs bg-muted">
                            {currentUserName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                    </button>
                  </div>
                </div>

                {/* 6. Unlock / Get Nectar button */}
                <Button
                  type="button"
                  onClick={handleNectarCta}
                  className="w-full h-9 rounded-xl font-bold text-xs bg-gradient-to-r from-primary via-tier-nectar to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground shadow-lg cursor-pointer flex items-center justify-center gap-1.5 transition-all hover:scale-[1.02]"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>{t('Get Nectar')}</span>
                </Button>
              </div>
          </div>

          {/* COLUMN 2: MIDDLE AREA LIVE PROFILE CARD PREVIEW */}
          <div
            className={cn(
              'flex-1 min-h-0 md:flex-initial md:h-full bg-muted/20 items-center justify-start overflow-y-auto custom-scrollbar overflow-x-hidden flex-col',
              LAYOUT_DIALOG_SPACING.COMPACT_PANE_PADDING,
              activeViewMode === 'preview' ? 'flex' : 'hidden',
              'md:flex md:order-2 xl:order-none',
              'w-full md:w-1/2 xl:w-[380px] 2xl:w-[420px]',
              'border-b-0 xl:border-r border-border/60'
            )}
          >
            <div className="w-full max-w-[340px] sm:max-w-[360px] 2xl:max-w-[380px] my-auto">
              <ProfilePreviewCard
                userId={currentUser?.id}
                onOpenShop={handleOpenShop}
                currentUserName={activeName}
                profileBannerColor={activeBannerColor}
                profileBannerUrl={activeBannerUrl}
                profileAvatarUrl={activeAvatar}
                defaultAvatarUrl={defaultAvatar}
                profileStatusThought={profileStatusThought}
                setProfileStatusThought={setProfileStatusThought}
                isEditingStatusThought={isEditingStatusThought}
                setIsEditingStatusThought={setIsEditingStatusThought}
                profilePronouns={profilePronouns}
                setProfilePronouns={setProfilePronouns}
                isEditingPronouns={isEditingPronouns}
                setIsEditingPronouns={setIsEditingPronouns}
                profileBioText={profileBioText}
                setProfileBioText={setProfileBioText}
                isEditingBioText={isEditingBioText}
                setIsEditingBioText={setIsEditingBioText}
                onNavigateSection={handleNectarCta}
                nameplate={profileNameplate}
                profileFrame={profileFrame}
                profileEffect={profileEffect}
                profileTheme={profileTheme}
                avatarDecoration={effectiveDecoration}
                customCosmeticUrls={profileWidgets.customCosmeticUrls}
                displayNameStyle={displayNameStyle}
                connections={userConnections}
                memberSince={
                  currentUser?.createdAt
                    ? new Date(currentUser.createdAt).toLocaleDateString('id-ID', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '17 Nov 2026'
                }
              />
            </div>
          </div>

          {/* COLUMN 3: RIGHT AREA PROFILE TABS (BOARD | ACTIVITY | WISHLIST) */}
          <div
            className={cn(
              'flex-1 min-w-0 min-h-0 md:h-full overflow-y-auto custom-scrollbar overflow-x-hidden space-y-4 flex-col',
              LAYOUT_DIALOG_SPACING.PANE_PADDING,
              activeViewMode === 'widgets' ? 'flex' : 'hidden',
              activeViewMode === 'widgets' ? 'md:flex md:order-1 xl:order-none' : 'md:hidden',
              'xl:flex',
              'w-full md:w-1/2 xl:flex-1',
              'border-b-0 md:border-r xl:border-r-0 border-border/60'
            )}
          >
            {/* Tablet 2-Way Tab Switcher (md to < xl) */}
            <div className="hidden md:flex xl:hidden items-center p-1 bg-muted/60 rounded-xl gap-1 border border-border/50 shrink-0">
              <button
                type="button"
                onClick={() => setActiveViewMode('edit')}
                className={cn(
                  'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  activeViewMode !== 'widgets'
                    ? 'bg-card text-foreground shadow-xs border border-border/80'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t('Edit Profil')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveViewMode('widgets')}
                className={cn(
                  'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                  activeViewMode === 'widgets'
                    ? 'bg-card text-foreground shadow-xs border border-border/80'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{t('Widget & Tab')}</span>
              </button>
            </div>

            {/* Top Navigation Tabs */}
            <div className="flex items-center border-b border-border/60 gap-6 text-xs font-bold pb-2">
              <button
                type="button"
                onClick={() => setProfileSubTab('board')}
                className={cn(
                  'pb-2 transition-colors relative cursor-pointer',
                  profileSubTab === 'board'
                    ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t('Board')}
              </button>
              <button
                type="button"
                onClick={() => setProfileSubTab('activity')}
                className={cn(
                  'pb-2 transition-colors relative cursor-pointer',
                  profileSubTab === 'activity'
                    ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t('Activity')}
              </button>
              <button
                type="button"
                onClick={() => setProfileSubTab('wishlist')}
                className={cn(
                  'pb-2 transition-colors relative cursor-pointer',
                  profileSubTab === 'wishlist'
                    ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t('Wishlist')}
              </button>
            </div>

            {/* TAB 1: BOARD */}
            {profileSubTab === 'board' && (
              <ProfileBoardSubtab
                profileWidgets={profileWidgets}
                persistWidgets={persistWidgets}
                userColoniesList={userColoniesList}
              />
            )}

            {/* TAB 2: ACTIVITY */}
            {profileSubTab === 'activity' && (
              <ProfileActivitySubtab
                profileWidgets={profileWidgets}
                persistWidgets={persistWidgets}
                userConnections={userConnections}
                onOpenConnectModal={() => {
                  setIsConnectModalOpen(true);
                }}
              />
            )}

            {/* TAB 3: WISHLIST (Fullstack Shop Integration) */}
            {profileSubTab === 'wishlist' && (
              <ProfileWishlistSubtab
                wishlistItems={wishlistItems}
                catalogItems={catalogItems}
                newCustomWishlistInput={newCustomWishlistInput}
                setNewCustomWishlistInput={setNewCustomWishlistInput}
                onPreviewShopItem={handlePreviewShopItem}
                onRemoveFromWishlist={handleRemoveFromWishlist}
                onToggleWishlist={handleToggleWishlist}
                onAddCustomWishlist={handleAddCustomWishlist}
                onOpenShop={handleOpenShop}
              />
            )}
          </div>
        </div>

        {/* Reusable Save Bar: Only shown when there are unsaved changes */}
        {(Boolean(pendingBannerFile || pendingAvatarFile) ||
          (savedSnapshot !== null &&
            buildProfileSnapshot({
              bannerColor: profileBannerColor,
              bannerUrl: profileBannerUrl,
              avatarUrl: profileAvatarUrl,
              avatarDecoration: profileAvatarDecoration,
              statusThought: profileStatusThought,
              bio: profileBioText,
              pronouns: profilePronouns,
              nameplate: profileNameplate,
              profileFrame: profileFrame,
              profileEffect: profileEffect,
              theme: profileTheme,
              displayNameStyle: displayNameStyle,
            }) !== savedSnapshot)) && (
          <FloatingSaveBar
            disablePortal
            message={t('Perubahan akan langsung disimpan ke profil publik Anda.')}
            shortMessage={t('Simpan perubahan profil?')}
            onReset={() => onOpenChange(false)}
            resetLabel={t('Batal')}
            onSave={handleSaveProfile}
            isSaving={isSaving}
            saveVariant="teal"
          />
        )}
        </div>

        {/* Quick Connect GitHub OAuth Dialog */}
        {isConnectModalOpen && (() => {
          const connectedGithub = userConnections.find((c) => c.platformId === 'github');
          const applyCosmeticWithUrl = (
    slot: 'avatarDecoration' | 'nameplate' | 'profileEffect' | 'profileFrame',
    newId: string,
  ) => {
    const matched = catalogItems.find((c) => c.id === newId);
    const mediaUrl = matched?.gifUrl || (matched as any)?.bannerUrl || matched?.previewIcon || null;
    setProfileWidgets((prev) => {
      const nextCustom = { ...(prev.customCosmeticUrls || {}) };
      if (newId === 'none' || !mediaUrl) {
        delete nextCustom[slot];
      } else {
        nextCustom[slot] = mediaUrl;
      }
      return { ...prev, customCosmeticUrls: nextCustom };
    });
  };

  return (
            <div className="fixed inset-0 z-[80] bg-backdrop backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-card border border-border/80 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl animate-in zoom-in-95">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="size-8 rounded-lg bg-muted/70 border border-border/60 flex items-center justify-center">
                      <PlatformLogo platformId="github" className="w-5 h-5 text-foreground" />
                    </div>
                    <span className="text-sm font-bold text-foreground">
                      {t('Hubungkan GitHub')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsConnectModalOpen(false)}
                    className="p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {connectedGithub ? (
                  <div className="p-3 rounded-xl border border-success/30 bg-success/10 space-y-1">
                    <div className="text-xs font-semibold text-success-text">
                      {t('Akun GitHub terhubung via OAuth')}
                    </div>
                    <div className="text-xs text-foreground font-medium">
                      @{connectedGithub.accountName}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t('Hubungkan akun GitHub Anda secara resmi menggunakan GitHub OAuth untuk memverifikasi profil dan repositori Anda.')}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="tealSecondary"
                    onClick={() => setIsConnectModalOpen(false)}
                    className="h-8 text-xs cursor-pointer"
                  >
                    {t('Batal')}
                  </Button>
                  {connectedGithub ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isConnectingPlatform}
                      onClick={handleDisconnectGitHubOAuth}
                      className="h-8 text-xs font-bold cursor-pointer"
                    >
                      {isConnectingPlatform ? t('Memproses...') : t('Putuskan')}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="teal"
                      disabled={isConnectingPlatform}
                      onClick={handleConnectGitHubOAuth}
                      className="h-8 text-xs font-bold gap-1.5 cursor-pointer"
                    >
                      <PlatformLogo platformId="github" className="w-3.5 h-3.5 text-current" />
                      {isConnectingPlatform ? t('Menyambung...') : t('Login via GitHub OAuth')}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* 1. Change Display Name Style Dialog */}
        <ChangeDisplayNameStyleDialog
          open={isNameStyleDialogOpen}
          onOpenChange={setIsNameStyleDialogOpen}
          currentUserName={currentUserName}
          avatarUrl={profileAvatarUrl}
          bannerColor={profileBannerColor}
          bannerUrl={profileBannerUrl}
          initialStyle={displayNameStyle}
          onApply={(newStyle) => setDisplayNameStyle(newStyle)}
        />

        {/* 2. Select an Image Dialog (Avatar & Banner) */}
        <SelectImageDialog
          open={isSelectImageOpen}
          onOpenChange={setIsSelectImageOpen}
          mode={selectImageMode}
          currentImageUrl={selectImageMode === 'avatar' ? profileAvatarUrl : profileBannerUrl}
          hasNectarAccess={hasNectarAccess}
          ownedAnimatedItems={catalogItems
            .filter((item) => {
              const targetCat = selectImageMode === 'avatar' ? 'animated_avatar' : 'profile_banner';
              return item.category === targetCat && ownedItemIds.includes(item.id);
            })
            .map((item) => ({
              id: item.id,
              name: item.name,
              imageUrl: item.gifUrl || (item as any).bannerUrl || item.previewIcon || '',
            }))
            .filter((it) => Boolean(it.imageUrl))}
          onSelectImage={(url, file) => {
            if (selectImageMode === 'avatar') {
              setProfileAvatarUrl(url);
              setPendingAvatarFile(file || null);
            } else {
              setProfileBannerUrl(url);
              setPendingBannerFile(file || null);
            }
          }}
          onOpenNectarUpgrade={handleNectarCta}
          onOpenShop={handleOpenShop}
        />

        {/* 3. Full Preview Nectar Dialog */}
        <PreviewNectarDialog
          open={isPreviewNectarOpen}
          onOpenChange={setIsPreviewNectarOpen}
          currentUserName={currentUserName}
          avatarUrl={profileAvatarUrl}
          bannerUrl={profileBannerUrl}
          bannerColor={profileBannerColor}
          themePrimary={themePrimary}
          themeAccent={themeAccent}
          displayNameStyle={displayNameStyle}
          avatarDecoration={profileAvatarDecoration}
          bioText={profileBioText}
          onOpenChangeNameStyle={() => setIsNameStyleDialogOpen(true)}
          onOpenSelectBanner={() => {
            setSelectImageMode('banner');
            setIsSelectImageOpen(true);
          }}
          onOpenSelectAvatar={() => {
            setSelectImageMode('avatar');
            setIsSelectImageOpen(true);
          }}
          onOpenThemeColorPicker={(target) => {
            setThemeColorPickerTarget(target);
            setIsThemeColorPickerOpen(true);
          }}
          onOpenUpgradePlan={handleNectarCta}
          onRandomizeAll={handleRandomizeNectarProfile}
        />

        {/* 4. Profile Theme Color Picker Overlay */}
        {isThemeColorPickerOpen && (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-backdrop backdrop-blur-2xs p-4 animate-in fade-in duration-150"
            onClick={() => setIsThemeColorPickerOpen(false)}
          >
            <div onClick={(e) => e.stopPropagation()}>
              <ProfileThemeColorPicker
                color={themeColorPickerTarget === 'primary' ? themePrimary : themeAccent}
                title={
                  themeColorPickerTarget === 'primary'
                    ? t('Warna Utama')
                    : t('Warna Aksen')
                }
                onChange={handleThemeColorChange}
                onClose={() => setIsThemeColorPickerOpen(false)}
              />
            </div>
          </div>
        )}

        {/* 5. Standalone Discord-Parity Change Avatar Decoration Dialog */}
        <ChangeAvatarDecorationDialog
          open={isAvatarDecorationDialogOpen}
          onClose={() => setIsAvatarDecorationDialogOpen(false)}
          currentDecoration={profileAvatarDecoration}
          onApply={(newDec) => {
            setProfileAvatarDecoration(newDec);
            applyCosmeticWithUrl('avatarDecoration', newDec);
          }}
          avatarUrl={activeAvatar}
          userName={activeName}
          onOpenShop={handleOpenShop}
        />

        {/* 6. Standalone Discord-Parity Change Nameplate Dialog */}
        <ChangeNameplateDialog
          open={isNameplateDialogOpen}
          onClose={() => setIsNameplateDialogOpen(false)}
          currentNameplate={profileNameplate}
          onApply={(newPlate) => {
            setProfileNameplate(newPlate);
            applyCosmeticWithUrl('nameplate', newPlate);
          }}
          avatarUrl={activeAvatar}
          userName={activeName}
          avatarDecoration={profileAvatarDecoration}
          onOpenShop={handleOpenShop}
        />

        {/* 7. Reusable Change Profile Effect Dialog */}
        <ChangeProfileCosmeticDialog
          mode="effect"
          open={isProfileEffectDialogOpen}
          onClose={() => setIsProfileEffectDialogOpen(false)}
          currentValue={profileEffect}
          onApply={(newEffect) => {
            setProfileEffect(newEffect);
            applyCosmeticWithUrl('profileEffect', newEffect);
          }}
          userName={activeName}
          userId={currentUser?.id}
          displayNameStyle={displayNameStyle}
          username={currentUser?.username}
          avatarUrl={activeAvatar}
          avatarDecoration={profileAvatarDecoration}
          bannerColor={profileBannerColor}
          bannerUrl={profileBannerUrl}
          profileEffect={profileEffect}
          profileFrame={profileFrame}
          onOpenShop={handleOpenShop}
        />

        {/* 8. Reusable Change Profile Frame Dialog */}
        <ChangeProfileCosmeticDialog
          mode="frame"
          open={isProfileFrameDialogOpen}
          onClose={() => setIsProfileFrameDialogOpen(false)}
          currentValue={profileFrame}
          onApply={(newFrame) => {
            setProfileFrame(newFrame);
            applyCosmeticWithUrl('profileFrame', newFrame);
          }}
          userName={activeName}
          userId={currentUser?.id}
          displayNameStyle={displayNameStyle}
          username={currentUser?.username}
          avatarUrl={activeAvatar}
          avatarDecoration={profileAvatarDecoration}
          bannerColor={profileBannerColor}
          bannerUrl={profileBannerUrl}
          profileEffect={profileEffect}
          profileFrame={profileFrame}
          onOpenShop={handleOpenShop}
        />
      </DialogContent>
    </Dialog>
  );
}
