import { useState, type Dispatch, type SetStateAction } from 'react';
import { useMutation } from '@tanstack/react-query';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { shopNavigation } from '@/shared/utils/shop-navigation';
import { profileApi, type UserProfileWidgets } from '@/shared/api/profile/profile-api';
import type { UserProfileEquipPatch } from '@/shared/contracts/profile/profile';
import { useProfileWishlist } from '@/shared/hooks/profile/use-profile-wishlist.ts';
import {
  serializeDisplayNameStyle,
  FONT_OPTIONS,
  LIMITED_TIME_FONT,
  EFFECT_OPTIONS as DISPLAY_EFFECT_OPTIONS,
  COLOR_SWATCHES,
} from '@/shared/utils/display-name-styles';
import type { EditProfileLoaderModel } from '@/shared/ui/profile/use-edit-profile-loader.ts';
import type { EditProfileUiModel } from '@/shared/ui/profile/use-edit-profile-ui.ts';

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
  defaultAvatar,
  onOpenChange,
  onOpenUserSettings,
  onNavigateSection,
}: UseEditProfileActionsParams) {
  const { mutateAsync: updateProfileAsync } = useMutation({
    mutationFn: (payload: Parameters<typeof profileApi.updateProfile>[0]) =>
      profileApi.updateProfile(payload),
  });
  const updateProfile = (payload: Parameters<typeof profileApi.updateProfile>[0]) =>
    updateProfileAsync(payload);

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
  } = profile;
  const {
    themeColorPickerTarget,
    setIsAvatarDecorationDialogOpen,
    setIsNameplateDialogOpen,
    setIsSelectImageOpen,
    setIsNameStyleDialogOpen,
    setIsPreviewNectarOpen,
    setIsThemeColorPickerOpen,
  } = ui;

  const [isSaving, setIsSaving] = useState(false);
  const [newCustomWishlistInput, setNewCustomWishlistInput] = useState('');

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

      let finalAvatarUrl = profileAvatarUrl === defaultAvatar || profileAvatarUrl === null ? null : profileAvatarUrl;
      if (pendingAvatarFile) {
        const up = await uploadMediaToR2(pendingAvatarFile, pendingAvatarFile.name, { scope: 'personal' });
        if (up.url) finalAvatarUrl = up.url;
      }

      await updateProfile({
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
      toast.success(t('Profil berhasil diperbarui dan disimpan!'));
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
    onOpenChange(false);
    shopNavigation.navigateToShop(category ? { category } : {});
    window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
    toast.success(t('Membuka Shop Katalog!'));
  };

  const handleOpenConnectApps = () => {
    onOpenChange(false);
    onOpenUserSettings?.('connected_apps');
  };

  const handleCollectionProfilePatched = (patched: UserProfileEquipPatch) => {
    if (patched.widgets) {
      setProfileWidgets((prev) => ({ ...prev, ...patched.widgets }));
    }
    if (patched.avatarDecoration !== undefined) {
      setProfileAvatarDecoration(patched.avatarDecoration || 'none');
    }
    if (patched.nameplate !== undefined) {
      setProfileNameplate(patched.nameplate || 'none');
    }
    if (patched.profileEffect !== undefined) {
      setProfileEffect(patched.profileEffect || 'none');
    }
    if (patched.profileFrame !== undefined) {
      setProfileFrame(patched.profileFrame || 'none');
    }
    const nextTheme = patched.widgets?.profileTheme || patched.widgets?.theme;
    if (nextTheme) {
      setProfileTheme(nextTheme);
    }
    if (patched.bannerUrl !== undefined) {
      setProfileBannerUrl(patched.bannerUrl);
    }
    if (patched.avatarUrl !== undefined) {
      setProfileAvatarUrl(patched.avatarUrl);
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
    handleOpenConnectApps,
    handleCollectionProfilePatched,
    applyCosmeticWithUrl,
  };
}

export type EditProfileActionsModel = ReturnType<typeof useEditProfileActions>;

