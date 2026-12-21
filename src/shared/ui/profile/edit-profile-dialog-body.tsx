import type { RefObject } from 'react';
import { useTheme } from '@/core/theme/index';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { ProfilePreviewCard } from '@/shared/ui/profiles/profile-preview-card';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { compressAndLoadImage } from '@/shared/utils/profile-image-utils';
import type { UserProfileWidgets } from '@/shared/api/profile/profile-api';
import type { Colony } from '@/core/types';
import { EditProfileFormColumn } from '@/shared/ui/profile/edit-profile-form-column.tsx';
import { EditProfileTabsColumn } from '@/shared/ui/profile/edit-profile-tabs-column.tsx';
import type { EditProfileLoaderModel } from '@/shared/ui/profile/use-edit-profile-loader.ts';
import type { EditProfileUiModel } from '@/shared/ui/profile/use-edit-profile-ui.ts';
import type { EditProfileActionsModel } from '@/shared/ui/profile/use-edit-profile-actions.ts';

interface EditProfileDialogBodyProps {
  profile: EditProfileLoaderModel;
  ui: EditProfileUiModel;
  actions: EditProfileActionsModel;
  profileWidgets: UserProfileWidgets;
  persistWidgets: (widgets: UserProfileWidgets) => Promise<void>;
  userColoniesList: Colony[];
  avatarInputRef: RefObject<HTMLInputElement>;
  bannerInputRef: RefObject<HTMLInputElement>;
  currentUser: any;
  currentUserName: string;
  defaultAvatar: string | null;
}

export function EditProfileDialogBody({
  profile,
  ui,
  actions,
  profileWidgets,
  persistWidgets,
  userColoniesList,
  avatarInputRef,
  bannerInputRef,
  currentUser,
  currentUserName,
  defaultAvatar,
}: EditProfileDialogBodyProps) {
  const { theme: appTheme } = useTheme();
  const {
    activeViewMode,
    setActiveViewMode,
    profileSubTab,
    setProfileSubTab,
    setIsNameplateDialogOpen,
    setIsAvatarDecorationDialogOpen,
    setIsProfileEffectDialogOpen,
    setIsProfileFrameDialogOpen,
    setIsPreviewNectarOpen,
    setIsNameStyleDialogOpen,
    setThemeColorPickerTarget,
    setIsThemeColorPickerOpen,
    setIsSelectImageOpen,
    setSelectImageMode,
  } = ui;
  const {
    profileNameplate,
    setProfileAvatarUrl,
    setProfileBannerUrl,
    setProfileBannerColor,
    profileBannerColor,
    profileBannerUrl,
    profileAvatarUrl,
    handleHoverDecorationBox,
    setHoveredShopDecoration,
    hoveredShopDecoration,
    effectiveDecoration,
    handleHoverEffectBox,
    handleHoverFrameBox,
    handleHoverNameplateBox,
    setHoveredShopEffect,
    setHoveredShopFrame,
    setHoveredShopNameplate,
    hoveredShopEffect,
    hoveredShopFrame,
    hoveredShopNameplate,
    effectiveProfileEffect,
    effectiveProfileFrame,
    profileEffect,
    profileFrame,
    displayNameStyle,
    themePrimary,
    themeAccent,
    profileStatusThought,
    setProfileStatusThought,
    isEditingStatusThought,
    setIsEditingStatusThought,
    profilePronouns,
    setProfilePronouns,
    isEditingPronouns,
    setIsEditingPronouns,
    profileBioText,
    setProfileBioText,
    isEditingBioText,
    setIsEditingBioText,
    profileTheme,
    userConnections,
    wishlistItems,
    catalogItems,
  } = profile;
  const {
    handleNectarCta,
    handleOpenShop,
    handlePreviewShopItem,
    handleRemoveFromWishlist,
    handleToggleWishlist,
    handleAddCustomWishlist,
    newCustomWishlistInput,
    setNewCustomWishlistInput,
  } = actions;
  const activeAvatar = profileAvatarUrl === null ? null : profileAvatarUrl || defaultAvatar;
  const activeName = currentUserName;
  const activeBannerColor = profileBannerColor;
  const activeBannerUrl = profileBannerUrl;
  return (
        <div className="flex-1 w-full min-h-0 overflow-hidden flex flex-col md:flex-row">
          <EditProfileFormColumn
            activeViewMode={activeViewMode}
            setActiveViewMode={setActiveViewMode}
            profileNameplate={profileNameplate}
            onOpenNameplate={() => setIsNameplateDialogOpen(true)}
            onHoverNameplateEnter={handleHoverNameplateBox}
            onHoverNameplateLeave={() => setHoveredShopNameplate(null)}
            hoveredShopNameplate={hoveredShopNameplate}
            avatarInputRef={avatarInputRef}
            bannerInputRef={bannerInputRef}
            compressAndLoadImage={compressAndLoadImage}
            setProfileAvatarUrl={setProfileAvatarUrl}
            setProfileBannerUrl={setProfileBannerUrl}
            setProfileBannerColor={setProfileBannerColor}
            profileBannerColor={profileBannerColor}
            profileBannerUrl={profileBannerUrl}
            profileAvatarUrl={profileAvatarUrl}
            activeAvatar={activeAvatar}
            currentUserName={currentUserName}
            onSelectImage={(mode) => {
              setSelectImageMode(mode);
              setIsSelectImageOpen(true);
            }}
            onOpenAvatarDecoration={() => setIsAvatarDecorationDialogOpen(true)}
            onHoverDecorationEnter={handleHoverDecorationBox}
            onHoverDecorationLeave={() => setHoveredShopDecoration(null)}
            hoveredShopDecorationName={hoveredShopDecoration?.name ?? null}
            effectiveDecoration={effectiveDecoration}
            onOpenProfileEffect={() => setIsProfileEffectDialogOpen(true)}
            onOpenProfileFrame={() => setIsProfileFrameDialogOpen(true)}
            onHoverEffectEnter={handleHoverEffectBox}
            onHoverEffectLeave={() => setHoveredShopEffect(null)}
            hoveredShopEffectName={hoveredShopEffect?.name ?? null}
            effectiveProfileEffect={effectiveProfileEffect}
            onHoverFrameEnter={handleHoverFrameBox}
            onHoverFrameLeave={() => setHoveredShopFrame(null)}
            hoveredShopFrameName={hoveredShopFrame?.name ?? null}
            effectiveProfileFrame={effectiveProfileFrame}
            profileEffect={profileEffect}
            profileFrame={profileFrame}
            displayNameStyle={displayNameStyle}
            appTheme={appTheme}
            themePrimary={themePrimary}
            themeAccent={themeAccent}
            onNectarCta={handleNectarCta}
            onPreviewNectar={() => setIsPreviewNectarOpen(true)}
            onOpenNameStyle={() => setIsNameStyleDialogOpen(true)}
            onOpenThemeColor={(target) => {
              setThemeColorPickerTarget(target);
              setIsThemeColorPickerOpen(true);
            }}
          />

          {/* COLUMN 2: MIDDLE AREA LIVE PROFILE CARD PREVIEW */}
          <div
            className={cn(
              'flex-1 min-h-0 md:flex-initial md:h-full bg-muted/20 items-center justify-start overflow-y-auto custom-scrollbar flex-col',
              LAYOUT_DIALOG_SPACING.COMPACT_PANE_PADDING,
              activeViewMode === 'preview' ? 'flex' : 'hidden',
              'md:flex md:order-2 xl:order-none',
              'w-full md:w-1/2 xl:w-[420px] 2xl:w-[460px]',
              'border-b-0 xl:border-r border-border/60'
            )}
          >
            <div className="py-14 my-auto" style={PROFILE_CARD_LAYOUT.WIDTH_STYLE}>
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
                profileFrame={effectiveProfileFrame}
                profileEffect={effectiveProfileEffect}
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

          <EditProfileTabsColumn
            activeViewMode={activeViewMode}
            setActiveViewMode={setActiveViewMode}
            profileSubTab={profileSubTab}
            setProfileSubTab={setProfileSubTab}
            profileWidgets={profileWidgets}
            persistWidgets={persistWidgets}
            userColoniesList={userColoniesList}
            userConnections={userConnections}
            onOpenConnectModal={() => actions.handleOpenConnectApps()}
            wishlistItems={wishlistItems}
            catalogItems={catalogItems}
            ownedItems={profile.ownedItems}
            currentUser={currentUser}
            onProfilePatched={actions.handleCollectionProfilePatched}
            newCustomWishlistInput={newCustomWishlistInput}
            setNewCustomWishlistInput={setNewCustomWishlistInput}
            onPreviewShopItem={handlePreviewShopItem}
            onRemoveFromWishlist={handleRemoveFromWishlist}
            onToggleWishlist={handleToggleWishlist}
            onAddCustomWishlist={handleAddCustomWishlist}
            onOpenShop={handleOpenShop}
          />
        </div>
  );
}

