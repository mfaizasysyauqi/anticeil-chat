import { useState } from 'react';

export function useEditProfileUi() {
  const [profileSubTab, setProfileSubTab] = useState<'board' | 'activity' | 'wishlist' | 'collection'>('board');
  const [activeViewMode, setActiveViewMode] = useState<'edit' | 'preview' | 'widgets'>('edit');
  const [isNameStyleDialogOpen, setIsNameStyleDialogOpen] = useState(false);
  const [isPreviewNectarOpen, setIsPreviewNectarOpen] = useState(false);
  const [isSelectImageOpen, setIsSelectImageOpen] = useState(false);
  const [selectImageMode, setSelectImageMode] = useState<'avatar' | 'banner'>('banner');
  const [isThemeColorPickerOpen, setIsThemeColorPickerOpen] = useState(false);
  const [themeColorPickerTarget, setThemeColorPickerTarget] = useState<'primary' | 'accent'>('primary');
  const [isAvatarDecorationDialogOpen, setIsAvatarDecorationDialogOpen] = useState(false);
  const [isNameplateDialogOpen, setIsNameplateDialogOpen] = useState(false);
  const [isProfileEffectDialogOpen, setIsProfileEffectDialogOpen] = useState(false);
  const [isProfileFrameDialogOpen, setIsProfileFrameDialogOpen] = useState(false);

  return {
    profileSubTab,
    setProfileSubTab,
    activeViewMode,
    setActiveViewMode,
    isNameStyleDialogOpen,
    setIsNameStyleDialogOpen,
    isPreviewNectarOpen,
    setIsPreviewNectarOpen,
    isSelectImageOpen,
    setIsSelectImageOpen,
    selectImageMode,
    setSelectImageMode,
    isThemeColorPickerOpen,
    setIsThemeColorPickerOpen,
    themeColorPickerTarget,
    setThemeColorPickerTarget,
    isAvatarDecorationDialogOpen,
    setIsAvatarDecorationDialogOpen,
    isNameplateDialogOpen,
    setIsNameplateDialogOpen,
    isProfileEffectDialogOpen,
    setIsProfileEffectDialogOpen,
    isProfileFrameDialogOpen,
    setIsProfileFrameDialogOpen,
  };
}

export type EditProfileUiModel = ReturnType<typeof useEditProfileUi>;

