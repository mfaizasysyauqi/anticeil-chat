import { useState, type Dispatch, type SetStateAction } from 'react';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';
import { connectGitHubWithOAuth, disconnectGitHubOAuth } from '@/features/auth/data/datasources/github-oauth';
import { gamesAppsApi } from '@/features/user-settings/data/datasources/games-apps-api';
import { profileApi, type UserProfileWidgets } from '@/features/profile/data/datasources/profile-api';
import { useProfileWishlist } from '@/features/profile/presentation/hooks/use-profile-wishlist';
import {
  serializeDisplayNameStyle,
  FONT_OPTIONS,
  LIMITED_TIME_FONT,
  EFFECT_OPTIONS as DISPLAY_EFFECT_OPTIONS,
  COLOR_SWATCHES,
} from '@/features/profile/data/display-name-styles';
import type { EditProfileLoaderModel } from '@/features/profile/presentation/components/use-edit-profile-loader';
import type { EditProfileUiModel } from '@/features/profile/presentation/components/use-edit-profile-ui';

interface UseEditProfileActionsParams {
  profile: EditProfileLoaderModel;
  ui: EditProfileUiModel;
  profileWidgets: UserProfileWidgets;
  setProfileWidgets: Dispatch<SetStateAction<UserProfileWidgets>>;
  currentUser: any;
  defaultAvatar: string | null;
  onOpenChange: (open: boolean) => void;
  onOpenUserSettings?: (section?: string) => void;
  onNavigateSection?: (section: string) => void;
}

export function useEditProfileActions({
  profile,
  ui,
  profileWidgets,
  setProfileWidgets,
  currentUser,
  defaultAvatar,
  onOpenChange,
  onOpenUserSettings,
  onNavigateSection,
}: UseEditProfileActionsParams) {
  const { t } = useTranslation();
  const {
    profileBannerColor,
    profileBannerUrl,
    profileAvatarUrl,
    pendingBannerFile,
    pendingAvatarFile,
    profileAvatarDecoration,
    profileStatusThought,
    profileBioText,
    profilePronouns,
    profileNameplate,
    profileFrame,
    profileEffect,
    profileTheme,
    displayNameStyle,
    themePrimary,
    themeAccent,
    wishlistItems,
    setWishlistItems,
    catalogItems,
    setCatalogItems,
    setProfileBannerUrl,
    setProfileAvatarUrl,
    setPendingBannerFile,
    setPendingAvatarFile,
    setSavedSnapshot,
    buildProfileSnapshot,
    setProfileAvatarDecoration,
    setProfileNameplate,
    setProfileEffect,
    setProfileFrame,
    setProfileTheme,
    setDisplayNameStyle,
    setThemePrimary,
    setThemeAccent,
    setUserConnections,
  } = profile;
  const {
    themeColorPickerTarget,
    setIsAvatarDecorationDialogOpen,
    setIsNameplateDialogOpen,
    setIsSelectImageOpen,
    setIsNameStyleDialogOpen,
    setIsPreviewNectarOpen,
    setIsThemeColorPickerOpen,
    setIsConnectModalOpen,
  } = ui;

  const [isSaving, setIsSaving] = useState(false);
  const [newCustomWishlistInput, setNewCustomWishlistInput] = useState('');
  const [isConnectingPlatform, setIsConnectingPlatform] = useState(false);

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

  const { handleToggleWishlist, handleRemoveFromWishlist, handleAddCustomWishlist } =
    useProfileWishlist({
      catalogItems,
      setCatalogItems,
      wishlistItems,
      setWishlistItems,
      setProfileWidgets,
      newCustomWishlistInput,
      setNewCustomWishlistInput,
    });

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

  return {
    isSaving,
    handleSaveProfile,
    handleNectarCta,
    handleThemeColorChange,
    handleRandomizeNectarProfile,
    handleToggleWishlist,
    handleRemoveFromWishlist,
    handleAddCustomWishlist,
    newCustomWishlistInput,
    setNewCustomWishlistInput,
    handlePreviewShopItem,
    handleOpenShop,
    isConnectingPlatform,
    handleConnectGitHubOAuth,
    handleDisconnectGitHubOAuth,
    applyCosmeticWithUrl,
  };
}

export type EditProfileActionsModel = ReturnType<typeof useEditProfileActions>;
