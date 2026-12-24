import { useEffect, useRef } from 'react';
import { EditProfileSubDialogs } from '@/shared/ui/profile/edit-profile-subdialogs.tsx';
import type { EditProfileLoaderModel } from '@/shared/ui/profile/use-edit-profile-loader.ts';
import type { EditProfileUiModel } from '@/shared/ui/profile/use-edit-profile-ui.ts';
import type { EditProfileActionsModel } from '@/shared/ui/profile/use-edit-profile-actions.ts';

interface EditProfileSubDialogsSectionProps {
  profile: EditProfileLoaderModel;
  ui: EditProfileUiModel;
  actions: EditProfileActionsModel;
  currentUser: any;
  currentUserName: string;
  activeAvatar: string | null;
  activeName: string;
}

export function EditProfileSubDialogsSection({
  profile,
  ui,
  actions,
  currentUser,
  currentUserName,
  activeAvatar,
  activeName,
}: EditProfileSubDialogsSectionProps) {
  const ownedPreviewUrls = useRef(new Set<string>());
  const {
    profileAvatarUrl,
    profileBannerColor,
    profileBannerUrl,
    displayNameStyle,
    setDisplayNameStyle,
    hasNectarAccess,
    catalogItems,
    ownedItemIds,
    setProfileAvatarUrl,
    setPendingAvatarFile,
    setProfileBannerUrl,
    setPendingBannerFile,
    themePrimary,
    themeAccent,
    profileAvatarDecoration,
    profileBioText,
    setProfileAvatarDecoration,
    profileNameplate,
    setProfileNameplate,
    profileEffect,
    setProfileEffect,
    profileFrame,
    setProfileFrame,
  } = profile;

  useEffect(() => {
    const keep = new Set([profileAvatarUrl, profileBannerUrl]);
    for (const url of ownedPreviewUrls.current) {
      if (!keep.has(url)) {
        URL.revokeObjectURL(url);
        ownedPreviewUrls.current.delete(url);
      }
    }
  }, [profileAvatarUrl, profileBannerUrl]);

  useEffect(() => {
    const owned = ownedPreviewUrls.current;
    return () => {
      for (const url of owned) URL.revokeObjectURL(url);
      owned.clear();
    };
  }, []);

  const {
    isNameStyleDialogOpen,
    setIsNameStyleDialogOpen,
    isSelectImageOpen,
    setIsSelectImageOpen,
    selectImageMode,
    isPreviewNectarOpen,
    setIsPreviewNectarOpen,
    setSelectImageMode,
    setThemeColorPickerTarget,
    setIsThemeColorPickerOpen,
    isThemeColorPickerOpen,
    themeColorPickerTarget,
    isAvatarDecorationDialogOpen,
    setIsAvatarDecorationDialogOpen,
    isNameplateDialogOpen,
    setIsNameplateDialogOpen,
    isProfileEffectDialogOpen,
    setIsProfileEffectDialogOpen,
    isProfileFrameDialogOpen,
    setIsProfileFrameDialogOpen,
  } = ui;
  const {
    handleNectarCta,
    handleOpenShop,
    handleRandomizeNectarProfile,
    handleThemeColorChange,
    applyCosmeticWithUrl,
  } = actions;
  return (
        <EditProfileSubDialogs
          nameStyle={{
            open: isNameStyleDialogOpen,
            onOpenChange: setIsNameStyleDialogOpen,
            currentUserName,
            avatarUrl: profileAvatarUrl,
            bannerColor: profileBannerColor,
            bannerUrl: profileBannerUrl,
            initialStyle: displayNameStyle,
            avatarDecoration: profileAvatarDecoration,
            profileEffect,
            profileFrame,
            onApply: (newStyle) => setDisplayNameStyle(newStyle),
          }}
          selectImage={{
            open: isSelectImageOpen,
            onOpenChange: setIsSelectImageOpen,
            mode: selectImageMode,
            currentImageUrl: selectImageMode === 'avatar' ? profileAvatarUrl : profileBannerUrl,
            hasNectarAccess,
            ownedAnimatedItems: catalogItems
              .filter((item) => {
                const targetCat = selectImageMode === 'avatar' ? 'animated_avatar' : 'profile_banner';
                return item.category === targetCat && ownedItemIds.includes(item.id);
              })
              .map((item) => ({
                id: item.id,
                name: item.name,
                imageUrl: item.gifUrl || (item as any).bannerUrl || item.previewIcon || '',
              }))
              .filter((it) => Boolean(it.imageUrl)),
            onSelectImage: (url, file) => {
              if (file && url.startsWith('blob:')) ownedPreviewUrls.current.add(url);
              if (selectImageMode === 'avatar') {
                setProfileAvatarUrl(url);
                setPendingAvatarFile(file || null);
              } else {
                setProfileBannerUrl(url);
                setPendingBannerFile(file || null);
              }
            },
            onOpenNectarUpgrade: handleNectarCta,
            onOpenShop: handleOpenShop,
          }}
          previewNectar={{
            open: isPreviewNectarOpen,
            onOpenChange: setIsPreviewNectarOpen,
            currentUserName,
            avatarUrl: profileAvatarUrl,
            bannerUrl: profileBannerUrl,
            bannerColor: profileBannerColor,
            themePrimary,
            themeAccent,
            displayNameStyle,
            avatarDecoration: profileAvatarDecoration,
            bioText: profileBioText,
            onOpenChangeNameStyle: () => setIsNameStyleDialogOpen(true),
            onOpenSelectBanner: () => {
              setSelectImageMode('banner');
              setIsSelectImageOpen(true);
            },
            onOpenSelectAvatar: () => {
              setSelectImageMode('avatar');
              setIsSelectImageOpen(true);
            },
            onOpenThemeColorPicker: (target) => {
              setThemeColorPickerTarget(target);
              setIsThemeColorPickerOpen(true);
            },
            onOpenUpgradePlan: handleNectarCta,
            onRandomizeAll: handleRandomizeNectarProfile,
          }}
          themeColorPicker={{
            open: isThemeColorPickerOpen,
            onClose: () => setIsThemeColorPickerOpen(false),
            target: themeColorPickerTarget,
            primary: themePrimary,
            accent: themeAccent,
            onChange: handleThemeColorChange,
          }}
          avatarDecoration={{
            open: isAvatarDecorationDialogOpen,
            onClose: () => setIsAvatarDecorationDialogOpen(false),
            currentDecoration: profileAvatarDecoration,
            onApply: (newDec) => {
              setProfileAvatarDecoration(newDec);
              applyCosmeticWithUrl('avatarDecoration', newDec);
            },
            avatarUrl: activeAvatar,
            userName: activeName,
            onOpenShop: handleOpenShop,
          }}
          nameplate={{
            open: isNameplateDialogOpen,
            onClose: () => setIsNameplateDialogOpen(false),
            currentNameplate: profileNameplate,
            onApply: (newPlate) => {
              setProfileNameplate(newPlate);
              applyCosmeticWithUrl('nameplate', newPlate);
            },
            avatarUrl: activeAvatar,
            userName: activeName,
            avatarDecoration: profileAvatarDecoration,
            displayNameStyle,
            username: currentUser?.username,
            userId: currentUser?.id,
            onOpenShop: handleOpenShop,
          }}
          profileEffect={{
            mode: 'effect',
            open: isProfileEffectDialogOpen,
            onClose: () => setIsProfileEffectDialogOpen(false),
            currentValue: profileEffect,
            onApply: (newEffect) => {
              setProfileEffect(newEffect);
              applyCosmeticWithUrl('profileEffect', newEffect);
            },
            userName: activeName,
            userId: currentUser?.id,
            displayNameStyle,
            username: currentUser?.username,
            avatarUrl: activeAvatar,
            avatarDecoration: profileAvatarDecoration,
            bannerColor: profileBannerColor,
            bannerUrl: profileBannerUrl,
            profileEffect,
            profileFrame,
            onOpenShop: handleOpenShop,
          }}
          profileFrame={{
            mode: 'frame',
            open: isProfileFrameDialogOpen,
            onClose: () => setIsProfileFrameDialogOpen(false),
            currentValue: profileFrame,
            onApply: (newFrame) => {
              setProfileFrame(newFrame);
              applyCosmeticWithUrl('profileFrame', newFrame);
            },
            userName: activeName,
            userId: currentUser?.id,
            displayNameStyle,
            username: currentUser?.username,
            avatarUrl: activeAvatar,
            avatarDecoration: profileAvatarDecoration,
            bannerColor: profileBannerColor,
            bannerUrl: profileBannerUrl,
            profileEffect,
            profileFrame,
            onOpenShop: handleOpenShop,
          }}
        />
  );
}
