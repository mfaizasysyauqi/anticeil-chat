import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ProfileCardBanner, ProfileCardSurface, ProfileNameplateStrip } from '@/shared/ui/profile-card';
import type {
  ProfileDialogAnchor,
  UserProfileDialogMode,
} from '@/shared/contracts/profile/profile-constants';
import { cn } from '@/shared/utils/index';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { useTranslation } from '@/core/i18n/index';
import { UserBadgeStrip } from '@/shared/ui/badges/user-badge-strip';
import { openBadgesModal } from '@/shared/api/badges/badges-api';
import type { Colony, ColonyMember } from '@/core/types';
import { useUserProfileDialog } from '@/shared/ui/profile/use-user-profile-dialog';
import { UserProfileTopRightActions, UserProfileDialogFooter } from '@/shared/ui/profile/user-profile-dialog-actions.tsx';
import {
  UserProfileSelfSections,
  UserProfilePeerSections,
} from '@/shared/ui/profile/user-profile-dialog-sections';
import { UserProfileDetailsSections } from '@/shared/ui/profile/user-profile-dialog-details.tsx';
import { ShareUserQrDialog } from '@/shared/ui/profile/share-user-qr-dialog.tsx';

export type {
  UserPresenceStatus,
  UserProfileDialogMode,
  ProfileDialogAnchor,
  OpenUserProfilePopupDetail,
} from '@/shared/contracts/profile/profile-constants';
export interface UserProfileDialogProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: UserProfileDialogMode;
  anchor?: ProfileDialogAnchor;
  userId?: string;
  member?: ColonyMember | any;
  currentUser: any;
  currentUserName?: string;
  onOpenEditProfile?: () => void;
  onOpenSettings?: (section?: string) => void;
  onStartDM?: (member: ColonyMember | any) => void;
  onStartCall?: (type: 'voice' | 'video', targetMember?: any) => void;
  onSelectColony?: (colonyId: string) => void;
  showDmAction?: boolean;
  colonies?: Colony[];
  friends?: any;
  className?: string;
}

const ANCHOR_POSITION_CLASSES: Record<ProfileDialogAnchor, string> = {
  'bottom-left':
    'fixed bottom-[70px] left-2 right-2 sm:right-auto sm:left-3 md:left-4 z-50 max-h-[min(580px,calc(100dvh-158px))] animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-150',
  'top-right':
    'fixed top-[84px] lg:top-[89px] left-2 right-2 sm:left-auto sm:right-4 z-50 max-h-[min(580px,calc(100dvh-156px))] animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 duration-150',
  center:
    'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 max-h-[min(580px,calc(100dvh-96px))] animate-in fade-in-0 zoom-in-95 duration-150',
};
export function UserProfileDialog(props: UserProfileDialogProps) {
  if (!props.isOpen || typeof document === 'undefined') return null;
  const targetKey = props.userId || props.currentUser?.id || 'self';
  return <UserProfileDialogContent key={targetKey} {...props} />;
}

function UserProfileDialogContent({
  onClose,
  mode,
  anchor = 'bottom-left',
  userId,
  member,
  currentUser,
  currentUserName,
  onOpenEditProfile,
  onOpenSettings,
  onStartDM,
  onStartCall,
  onSelectColony,
  showDmAction = false,
  colonies = [],
  friends,
  className,
}: UserProfileDialogProps) {
  const { t } = useTranslation();
  const model = useUserProfileDialog({
    mode,
    userId,
    member,
    currentUser,
    currentUserName,
    colonies,
    friends,
  });
  const {
    isSelfMode,
    targetUserId,
    resolvedDisplayName,
    username,
    pronouns,
    displayNameStyle,
    bannerColor,
    bannerUrl,
    surface,
    avatarUrl,
    avatarDecoration,
    profileFrame,
    profileEffect,
    profileTheme,
    customUrls,
    resolvedStatus,
    isCopiedUsername,
    handleCopyUsername,
    nameplate,
    badgesSummary,
    handleSendFriendRequest,
    peerMemberPayload,
  } = model;

  const [isShareOpen, setIsShareOpen] = useState(false);
  const handleOpenShare = () => setIsShareOpen(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isShareOpen) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, isShareOpen]);

  const topRightActions = (
    <UserProfileTopRightActions
      isSelfMode={isSelfMode}
      onOpenEditProfile={onOpenEditProfile}
      onClose={onClose}
    />
  );

  const dialogFooter = (
    <UserProfileDialogFooter
      isSelfMode={isSelfMode}
      onOpenEditProfile={onOpenEditProfile}
      onOpenSettings={onOpenSettings}
      onClose={onClose}
      targetUserId={targetUserId}
      onOpenShare={handleOpenShare}
      showDmAction={showDmAction}
      onStartDM={onStartDM}
      peerMemberPayload={peerMemberPayload}
    />
  );

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-40 bg-transparent cursor-default select-none"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-hidden="true"
      />

      <ProfileCardSurface
        role="dialog"
        aria-modal="true"
        aria-label={t('Profil Pengguna Anticeil')}
        onClick={(e) => e.stopPropagation()}
        profileFrame={profileFrame}
        profileEffect={profileEffect}
        profileTheme={profileTheme}
        bannerUrl={bannerUrl}
        bannerColor={bannerColor}
        customCosmeticUrls={customUrls}
        surface={surface}
        scrollable
        footer={dialogFooter}
        style={{ ...PROFILE_CARD_LAYOUT.POPUP_WIDTH_STYLE, ...PROFILE_CARD_LAYOUT.ASPECT_STYLE }}
        className={cn(
          ANCHOR_POSITION_CLASSES[anchor],
          'ring-1 ring-border/40 shadow-2xl',
          className,
        )}
      >
        <ProfileCardBanner
          displayName={resolvedDisplayName}
          username={username}
          userId={targetUserId}
          pronouns={pronouns}
          displayNameStyle={displayNameStyle}
          bannerColor={bannerColor}
          bannerUrl={bannerUrl}
          isLightBannerText={surface.isLightBannerText}
          avatarUrl={avatarUrl}
          avatarDecoration={avatarDecoration}
          profileFrame={profileFrame}
          customCosmeticUrls={customUrls}
          avatarRingColor={surface.customPrimaryColor}
          avatarSize={PROFILE_CARD_LAYOUT.AVATAR_SIZE_PX}
          showStatus
          status={resolvedStatus}
          topRightActions={topRightActions}
          isCopiedUsername={isCopiedUsername}
          onCopyUsername={handleCopyUsername}
        />

        <div className="px-3.5 pt-2.5 pb-3 relative space-y-2.5">
          <ProfileNameplateStrip
            nameplate={nameplate}
            displayName={resolvedDisplayName}
            userId={targetUserId}
            displayNameStyle={displayNameStyle}
            customCosmeticUrls={customUrls}
          />

          {(isSelfMode ||
            Boolean(badgesSummary?.badges?.some((b) => b.unlocked && b.visibleOnProfile))) && (
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <UserBadgeStrip
                badges={badgesSummary?.badges || []}
                onBadgeClick={(badgeId) => {
                  onClose();
                  openBadgesModal({
                    ...(isSelfMode ? {} : { userId: targetUserId }),
                    initialBadgeId: badgeId,
                  });
                }}
              />
            </div>
          )}

          {isSelfMode ? (
            <UserProfileSelfSections model={model} onClose={onClose} />
          ) : (
            <UserProfilePeerSections
              model={model}
              onStartCall={onStartCall}
              onClose={onClose}
              onOpenShare={handleOpenShare}
            />
          )}

          <UserProfileDetailsSections model={model} onClose={onClose} onSelectColony={onSelectColony} />
        </div>
      </ProfileCardSurface>

      <ShareUserQrDialog
        open={isShareOpen}
        onOpenChange={setIsShareOpen}
        userId={targetUserId}
        displayName={resolvedDisplayName}
        username={username}
        currentUserId={currentUser?.id}
        onSendFriendRequest={handleSendFriendRequest}
      />
    </>,
    document.body,
  );
}
