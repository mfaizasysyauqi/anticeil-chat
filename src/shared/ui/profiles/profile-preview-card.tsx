import { useState } from 'react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  ProfileCardBanner,
  ProfileCardSurface,
  ProfileNameplateStrip,
} from '@/shared/ui/profile-card';
import { resolveProfileThemeSurface } from '@/shared/contracts/profile/profile-constants';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { UserBadgeStrip } from '@/shared/ui/badges/user-badge-strip';
import { useUserBadges } from '@/shared/hooks/use-user-badges';
import { openBadgesModal } from '@/shared/api/badges/badges-api';

import type { UserConnectionItem } from '@/shared/api/user-settings/games-apps-api';
import { ProfilePreviewActions } from '@/shared/ui/profiles/profile-preview-actions';
import { ProfilePreviewDetails } from '@/shared/ui/profiles/profile-preview-details';

export interface ProfilePreviewCardProps {
  currentUserName: string;
  userId?: string;
  onOpenShop?: () => void;
  profileBannerColor: string;
  profileBannerUrl?: string | null;
  profileAvatarUrl?: string | null;
  defaultAvatarUrl?: string | null;
  profileStatusThought: string;
  setProfileStatusThought: (s: string) => void;
  isEditingStatusThought: boolean;
  setIsEditingStatusThought: (b: boolean) => void;
  profilePronouns: string;
  setProfilePronouns: (s: string) => void;
  isEditingPronouns: boolean;
  setIsEditingPronouns: (b: boolean) => void;
  profileBioText: string;
  setProfileBioText: (s: string) => void;
  isEditingBioText: boolean;
  setIsEditingBioText: (b: boolean) => void;
  onNavigateSection?: (section: string) => void;
  nameplate?: string;
  profileFrame?: string;
  profileEffect?: string;
  profileTheme?: string;
  memberSince?: string;
  isNectarSubscriber?: boolean;
  avatarDecoration?: string;
  customCosmeticUrls?: Record<string, string>;
  displayNameStyle?: string;
  connections?: UserConnectionItem[];
  colonyName?: string;
}

export function ProfilePreviewCard({
  currentUserName,
  profileBannerColor,
  profileBannerUrl,
  profileAvatarUrl,
  defaultAvatarUrl,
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
  onNavigateSection,
  nameplate,
  profileFrame,
  profileEffect,
  profileTheme,
  memberSince,
  isNectarSubscriber: _isNectarSubscriber = false,
  avatarDecoration,
  customCosmeticUrls,
  displayNameStyle = 'default',
  connections = [],
  colonyName: _colonyName,
  userId,
  onOpenShop,
}: ProfilePreviewCardProps) {
  const { t } = useTranslation();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const { summary: badgesSummary } = useUserBadges(userId, true);
  const displayAvatar = profileAvatarUrl || defaultAvatarUrl || null;

  const handleShareProfile = () => {
    setIsShareModalOpen(true);
  };

  const handleCopyUserId = () => {
    const idToCopy = userId || 'usr_20261119_anticeil';
    navigator.clipboard?.writeText(idToCopy);
    toast.success(t('ID Pengguna berhasil disalin!'));
  };

  const visibleConnections = (connections || []).filter((c) => c.displayOnProfile !== false);
  const surface = resolveProfileThemeSurface(profileTheme, profileBannerUrl, profileBannerColor);
  const usernameHandle = currentUserName.toLowerCase().replace(/\s+/g, '');

  return (
    <div className="mx-auto overflow-hidden" style={PROFILE_CARD_LAYOUT.WIDTH_STYLE}>
      <ProfileCardSurface
        profileFrame={profileFrame}
        profileEffect={profileEffect}
        profileTheme={profileTheme}
        bannerUrl={profileBannerUrl}
        bannerColor={profileBannerColor}
        customCosmeticUrls={customCosmeticUrls}
        surface={surface}
        scrollable
        style={PROFILE_CARD_LAYOUT.ASPECT_STYLE}
      >
        <ProfileCardBanner
          displayName={currentUserName}
          username={usernameHandle}
          userId={userId}
          displayNameStyle={displayNameStyle}
          bannerColor={profileBannerColor}
          bannerUrl={profileBannerUrl}
          isLightBannerText={surface.isLightBannerText}
          avatarUrl={displayAvatar}
          avatarDecoration={avatarDecoration}
          profileFrame={profileFrame}
          customCosmeticUrls={customCosmeticUrls}
          avatarRingColor={surface.customPrimaryColor}
          avatarSize={PROFILE_CARD_LAYOUT.AVATAR_SIZE_PX}
          showStatus
          status="online"
        />

        {/* Card Body below banner */}
        <div className="px-4 py-3 space-y-3 relative">
          <ProfileNameplateStrip
            nameplate={nameplate}
            displayName={currentUserName}
            userId={userId}
            displayNameStyle={displayNameStyle}
            customCosmeticUrls={customCosmeticUrls}
          />
          {/* Status Cloud & Pronouns / Tag Row */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Pronouns & Tag */}
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
              {isEditingPronouns ? (
                <input
                  type="text"
                  value={profilePronouns}
                  onChange={(e) => setProfilePronouns(e.target.value)}
                  onBlur={() => setIsEditingPronouns(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setIsEditingPronouns(false)}
                  autoFocus
                  placeholder={t('mis. they/them')}
                  className="w-20 bg-transparent border-b border-sidebar-primary text-xs text-foreground focus:outline-none"
                />
              ) : (
                <span
                  onClick={() => setIsEditingPronouns(true)}
                  className="hover:underline cursor-pointer"
                >
                  {profilePronouns || t('Tambah kata ganti')}
                </span>
              )}
            </div>

            {/* Status Cloud Bubble */}
            <div
              onClick={() => setIsEditingStatusThought(true)}
              className="px-3 py-1 rounded-full bg-secondary/90 border border-border/80 text-2xs text-foreground flex items-center gap-1.5 hover:border-sidebar-primary/60 cursor-pointer shadow-sm group transition-colors"
              title={t('Klik untuk mengubah status')}
            >
              <span>💭</span>
              {isEditingStatusThought ? (
                <input
                  type="text"
                  value={profileStatusThought}
                  onChange={(e) => setProfileStatusThought(e.target.value)}
                  onBlur={() => setIsEditingStatusThought(false)}
                  onKeyDown={(e) => e.key === 'Enter' && setIsEditingStatusThought(false)}
                  autoFocus
                  className="w-24 bg-transparent border-b border-sidebar-primary text-2xs text-foreground focus:outline-none"
                />
              ) : (
                <span className={cn('truncate max-w-[140px]', !profileStatusThought && 'text-muted-foreground/70 italic')}>
                  {profileStatusThought || t('Tambah status...')}
                </span>
              )}
            </div>
          </div>

            {/* Badges Row */}
            <UserBadgeStrip
              badges={badgesSummary?.badges || []}
              onBadgeClick={(badgeId) => openBadgesModal({ initialBadgeId: badgeId })}
              className="mt-1.5"
            />

          <ProfilePreviewActions
            currentUserName={currentUserName}
            userId={userId}
            displayAvatar={displayAvatar}
            onOpenShop={onOpenShop}
            isShareModalOpen={isShareModalOpen}
            setIsShareModalOpen={setIsShareModalOpen}
            onShareProfile={handleShareProfile}
            onCopyUserId={handleCopyUserId}
          />

          <ProfilePreviewDetails
            onNavigateSection={onNavigateSection}
            profileBioText={profileBioText}
            setProfileBioText={setProfileBioText}
            isEditingBioText={isEditingBioText}
            setIsEditingBioText={setIsEditingBioText}
            memberSince={memberSince}
            visibleConnections={visibleConnections}
            surface={surface}
          />
        </div>
      </ProfileCardSurface>
    </div>
  );
}

