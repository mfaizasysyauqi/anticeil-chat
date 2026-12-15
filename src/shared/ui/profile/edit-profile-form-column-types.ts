import type { ComponentProps, RefObject } from 'react';
import type { NectarLockedSection } from '@/shared/ui/profile/nectar-locked-section.tsx';
import type { ShopItem } from '@/shared/api/shop/shop-api';

export type EditProfileViewMode = 'edit' | 'preview' | 'widgets';

export interface EditProfileFormColumnProps {
  activeViewMode: EditProfileViewMode;
  setActiveViewMode: (mode: EditProfileViewMode) => void;
  profileNameplate: string | null;
  onOpenNameplate: () => void;
  onHoverNameplateEnter: () => void;
  onHoverNameplateLeave: () => void;
  hoveredShopNameplate: ShopItem | null;
  avatarInputRef: RefObject<HTMLInputElement | null>;
  bannerInputRef: RefObject<HTMLInputElement | null>;
  compressAndLoadImage: (
    file: File,
    maxWidth: number,
    maxHeight: number,
    onLoad: (dataUrl: string) => void,
  ) => void | Promise<void>;
  setProfileAvatarUrl: (url: string) => void;
  setProfileBannerUrl: (url: string | null) => void;
  setProfileBannerColor: (color: string) => void;
  profileBannerColor: string;
  profileBannerUrl: string | null;
  profileAvatarUrl: string | null;
  activeAvatar: string | null;
  currentUserName: string;
  onSelectImage: (mode: 'avatar' | 'banner') => void;
  onOpenAvatarDecoration: () => void;
  onHoverDecorationEnter: () => void;
  onHoverDecorationLeave: () => void;
  hoveredShopDecorationName: string | null;
  effectiveDecoration: string | null;
  onOpenProfileEffect: () => void;
  onOpenProfileFrame: () => void;
  onHoverEffectEnter: () => void;
  onHoverEffectLeave: () => void;
  hoveredShopEffectName: string | null;
  effectiveProfileEffect: string | null;
  onHoverFrameEnter: () => void;
  onHoverFrameLeave: () => void;
  hoveredShopFrameName: string | null;
  effectiveProfileFrame: string | null;
  profileEffect: string | null;
  profileFrame: string | null;
  displayNameStyle: ComponentProps<typeof NectarLockedSection>['displayNameStyle'];
  appTheme: string;
  themePrimary: string | null;
  themeAccent: string | null;
  onNectarCta: () => void;
  onPreviewNectar: () => void;
  onOpenNameStyle: () => void;
  onOpenThemeColor: (target: 'primary' | 'accent') => void;
}
