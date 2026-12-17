import { useMutation } from '@tanstack/react-query';
import { useState, useEffect, useCallback, type Dispatch, type SetStateAction } from 'react';
import { subscriptionsApi } from '@/shared/api/billing/subscriptions-api';
import { hasNectarThemeAccess } from '@/shared/contracts/billing/plan-entitlements';
import { resolveCssVarHex } from '@/shared/utils/color';
import { coloniesApi } from '@/shared/api/colonies/colonies-api';
import { gamesAppsApi, type UserConnectionItem } from '@/shared/api/user-settings/games-apps-api';
import { shopApi, type ShopItem } from '@/shared/api/shop/shop-api';
import { profileApi, type UserProfileWidgets } from '@/shared/api/profile/profile-api';
import type { Colony } from '@/core/types';

interface UseEditProfileLoaderParams {
  open: boolean;
  currentUser: any;
  defaultAvatar: string | null;
  initialColonies?: Colony[];
  appTheme: string;
  getThemeDefaultColors: () => { primary: string; accent: string };
  setProfileWidgets: Dispatch<SetStateAction<UserProfileWidgets>>;
  setUserColoniesList: Dispatch<SetStateAction<Colony[]>>;
}

export function useEditProfileLoader({
  open,
  currentUser,
  defaultAvatar,
  initialColonies,
  appTheme,
  getThemeDefaultColors,
  setProfileWidgets,
  setUserColoniesList,
}: UseEditProfileLoaderParams) {
  const getShopItemsMutation = useMutation({
    mutationFn: (args: Parameters<typeof shopApi.getItems>) => shopApi.getItems(...args),
  });
  const getShopItems = (...args: Parameters<typeof shopApi.getItems>) =>
    getShopItemsMutation.mutateAsync(args);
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

  const [profileNameplate, setProfileNameplate] = useState('none');
  const [profileFrame, setProfileFrame] = useState('none');
  const [profileEffect, setProfileEffect] = useState('none');
  const [profileTheme, setProfileTheme] = useState('default');
  const [displayNameStyle, setDisplayNameStyle] = useState('default');

  const [themePrimary, setThemePrimary] = useState(() => getThemeDefaultColors().primary);
  const [themeAccent, setThemeAccent] = useState(() => getThemeDefaultColors().accent);

  const [wishlistItems, setWishlistItems] = useState<ShopItem[]>([]);
  const [catalogItems, setCatalogItems] = useState<ShopItem[]>([]);
  const [ownedItems, setOwnedItems] = useState<ShopItem[]>([]);
  const [ownedItemIds, setOwnedItemIds] = useState<string[]>([]);
  const [shopAvatarDecorations, setShopAvatarDecorations] = useState<ShopItem[]>([]);
  const [hoveredShopDecoration, setHoveredShopDecoration] = useState<ShopItem | null>(null);
  const [shopProfileEffects, setShopProfileEffects] = useState<ShopItem[]>([]);
  const [shopProfileFrames, setShopProfileFrames] = useState<ShopItem[]>([]);
  const [shopNameplates, setShopNameplates] = useState<ShopItem[]>([]);
  const [hoveredShopEffect, setHoveredShopEffect] = useState<ShopItem | null>(null);
  const [hoveredShopFrame, setHoveredShopFrame] = useState<ShopItem | null>(null);
  const [hoveredShopNameplate, setHoveredShopNameplate] = useState<ShopItem | null>(null);
  const [, setIsLoadingWishlist] = useState(false);

  const [userConnections, setUserConnections] = useState<UserConnectionItem[]>([]);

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
        const inventory = invList || [];
        setOwnedItems(inventory);
        setOwnedItemIds(inventory.map((it: any) => it.id || it.itemId).filter(Boolean));
        if (Array.isArray(dList) && dList.length > 0) {
          setShopAvatarDecorations(dList);
        } else if (Array.isArray(cList)) {
          setShopAvatarDecorations(cList.filter(i => i.category === 'avatar_decoration' || i.itemTypes?.includes('avatar_decoration')));
        }
        if (Array.isArray(cList)) {
          setShopProfileEffects(cList.filter(i => i.category === 'profile_effect' || i.itemTypes?.includes('profile_effect')));
          setShopProfileFrames(cList.filter(i => i.category === 'profile_frame' || i.itemTypes?.includes('profile_frame')));
          setShopNameplates(cList.filter(i => i.category === 'nameplate' || i.itemTypes?.includes('nameplate')));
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
          const items = await getShopItems('avatar_decoration');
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

  const resolveShopCategoryItems = useCallback(
    async (category: 'profile_effect' | 'profile_frame' | 'nameplate', cached: ShopItem[]) => {
      let list = cached;
      if (!list || list.length === 0) {
        if (catalogItems.length > 0) {
          list = catalogItems.filter(
            (i) => i.category === category || i.itemTypes?.includes(category),
          );
        }
        if (!list || list.length === 0) {
          try {
            const items = await getShopItems(category);
            if (Array.isArray(items) && items.length > 0) {
              list = items;
            }
          } catch {
            // ignore
          }
        }
      }
      return list || [];
    },
    [catalogItems],
  );

  const handleHoverEffectBox = useCallback(async () => {
    const list = await resolveShopCategoryItems('profile_effect', shopProfileEffects);
    if (list.length > 0) {
      if (shopProfileEffects.length === 0) setShopProfileEffects(list);
      setHoveredShopEffect(list[Math.floor(Math.random() * list.length)]);
    }
  }, [resolveShopCategoryItems, shopProfileEffects]);

  const handleHoverFrameBox = useCallback(async () => {
    const list = await resolveShopCategoryItems('profile_frame', shopProfileFrames);
    if (list.length > 0) {
      if (shopProfileFrames.length === 0) setShopProfileFrames(list);
      setHoveredShopFrame(list[Math.floor(Math.random() * list.length)]);
    }
  }, [resolveShopCategoryItems, shopProfileFrames]);

  const handleHoverNameplateBox = useCallback(async () => {
    const list = await resolveShopCategoryItems('nameplate', shopNameplates);
    if (list.length > 0) {
      if (shopNameplates.length === 0) setShopNameplates(list);
      setHoveredShopNameplate(list[Math.floor(Math.random() * list.length)]);
    }
  }, [resolveShopCategoryItems, shopNameplates]);

  const effectiveProfileEffect = hoveredShopEffect
    ? (hoveredShopEffect.animatedUrl || hoveredShopEffect.gifUrl || hoveredShopEffect.previewIcon || hoveredShopEffect.id)
    : profileEffect;

  const effectiveProfileFrame = hoveredShopFrame
    ? (hoveredShopFrame.animatedUrl || hoveredShopFrame.gifUrl || hoveredShopFrame.previewIcon || hoveredShopFrame.id)
    : profileFrame;

  return {
    profileBannerColor,
    setProfileBannerColor,
    profileBannerUrl,
    setProfileBannerUrl,
    profileAvatarUrl,
    setProfileAvatarUrl,
    pendingBannerFile,
    setPendingBannerFile,
    pendingAvatarFile,
    setPendingAvatarFile,
    hasNectarAccess,
    profileAvatarDecoration,
    setProfileAvatarDecoration,
    profileStatusThought,
    setProfileStatusThought,
    isEditingStatusThought,
    setIsEditingStatusThought,
    profileBioText,
    setProfileBioText,
    isEditingBioText,
    setIsEditingBioText,
    profilePronouns,
    setProfilePronouns,
    isEditingPronouns,
    setIsEditingPronouns,
    profileNameplate,
    setProfileNameplate,
    profileFrame,
    setProfileFrame,
    profileEffect,
    setProfileEffect,
    profileTheme,
    setProfileTheme,
    displayNameStyle,
    setDisplayNameStyle,
    themePrimary,
    setThemePrimary,
    themeAccent,
    setThemeAccent,
    wishlistItems,
    setWishlistItems,
    catalogItems,
    setCatalogItems,
    ownedItems,
    ownedItemIds,
    shopAvatarDecorations,
    setShopAvatarDecorations,
    hoveredShopDecoration,
    setHoveredShopDecoration,
    shopProfileEffects,
    setShopProfileEffects,
    shopProfileFrames,
    setShopProfileFrames,
    shopNameplates,
    setShopNameplates,
    hoveredShopEffect,
    setHoveredShopEffect,
    hoveredShopFrame,
    setHoveredShopFrame,
    hoveredShopNameplate,
    setHoveredShopNameplate,
    userConnections,
    setUserConnections,
    savedSnapshot,
    setSavedSnapshot,
    buildProfileSnapshot,
    handleHoverDecorationBox,
    effectiveDecoration,
    handleHoverEffectBox,
    handleHoverFrameBox,
    handleHoverNameplateBox,
    effectiveProfileEffect,
    effectiveProfileFrame,
  };
}

export type EditProfileLoaderModel = ReturnType<typeof useEditProfileLoader>;

