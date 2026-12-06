import React, { useState } from 'react';
import {
  Sparkles,
  Pencil,
  MessageSquare,
  Store,
  Share2,
  MoreHorizontal,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { PlatformLogo } from '@/features/user-settings/components/platform-logo';
import { ShareProfileDialog } from '@/features/profile/components/share-profile-dialog';
import {
  ProfileCardBanner,
  ProfileCardSurface,
  ProfileNameplateStrip,
} from '@/features/profile/components/profile-card';
import { resolveProfileThemeSurface } from '@/features/profile/data/profile-constants';
import { UserBadgeStrip, useUserBadges, openBadgesModal } from '@/features/badges';
import { getContrastCssVars } from '@/features/profile/data/display-name-styles';

import type { UserConnectionItem } from '@/features/user-settings/api/games-apps-api';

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
    <div className="w-full max-w-[340px] sm:max-w-[360px] 2xl:max-w-[380px] mx-auto overflow-hidden">
      <ProfileCardSurface
        profileFrame={profileFrame}
        profileEffect={profileEffect}
        profileTheme={profileTheme}
        bannerUrl={profileBannerUrl}
        bannerColor={profileBannerColor}
        customCosmeticUrls={customCosmeticUrls}
        surface={surface}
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
          avatarSize={72}
          showStatus
          status="online"
          bannerHeightClassName="h-36 sm:h-40"
        />

        {/* Card Body below banner */}
        <div className="px-4 py-3 space-y-3 relative">
          <ProfileNameplateStrip
            nameplate={nameplate}
            displayName={currentUserName}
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
              className="px-3 py-1 rounded-full bg-secondary/90 border border-border/80 text-[11px] text-foreground flex items-center gap-1.5 hover:border-sidebar-primary/60 cursor-pointer shadow-sm group transition-colors"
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
                  className="w-24 bg-transparent border-b border-sidebar-primary text-[11px] text-foreground focus:outline-none"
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

          {/* Action Buttons (Live Preview) */}
          <div className="flex items-center gap-2 mt-4">
            <Button
              size="sm"
              variant="teal"
              onClick={() => toast.info(t('Pratinjau profil: Tombol ini memungkinkan pengguna lain mengirim pesan langsung ke akun Anda.'))}
              className="flex-1 text-xs h-8 font-semibold cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
              {t('Pesan')}
            </Button>

            {/* Shop Button */}
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="tealSecondary"
                  onClick={() => {
                    if (onOpenShop) {
                      onOpenShop();
                    } else {
                      window.history.pushState({}, '', '/shop');
                      window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
                      window.dispatchEvent(new CustomEvent('anticeil:close-all-modals'));
                    }
                    toast.success(t('Membuka Shop & Aksesori Profil! 🏪'));
                  }}
                  className="h-8 px-2.5 cursor-pointer rounded-lg hover:bg-secondary transition-all"
                  aria-label={t('Shop')}
                >
                  <Store className="w-3.5 h-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {t('Shop')}
              </TooltipContent>
            </Tooltip>

            {/* Three Dots More Menu Button */}
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="tealSecondary"
                  className="h-8 px-2.5 cursor-pointer rounded-lg hover:bg-secondary transition-all data-[state=open]:bg-secondary"
                  aria-label={t('Opsi Lainnya')}
                  title={t('Opsi Lainnya')}
                >
                  <MoreHorizontal className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent
                align="end"
                side="bottom"
                sideOffset={6}
                className="w-48 p-1.5 rounded-xl border border-border/80 bg-popover shadow-2xl z-[150]"
              >
                <DropdownMenuItem
                  onClick={handleShareProfile}
                  className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium cursor-pointer rounded-lg hover:bg-accent transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span>{t('Bagikan Profil')}</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="my-1 bg-border/60" />

                <DropdownMenuItem
                  onClick={handleCopyUserId}
                  className="flex items-center gap-2 px-2.5 py-2 text-xs font-medium cursor-pointer rounded-lg hover:bg-accent transition-colors"
                >
                  <span className="size-4 rounded-[4px] bg-muted/80 text-[9px] font-black flex items-center justify-center text-muted-foreground shrink-0 border border-border/50">
                    ID
                  </span>
                  <span>{t('Salin ID Pengguna')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Share Profile Modal Dialog (1:1 Discord fullstack) */}
            <ShareProfileDialog
              open={isShareModalOpen}
              onOpenChange={setIsShareModalOpen}
              profileUser={{
                id: userId,
                name: currentUserName,
                username: currentUserName.toLowerCase().replace(/\s+/g, '_'),
                avatar: displayAvatar,
              }}
            />
          </div>

          {/* Amp up your profile Promo banner */}
          <div className="mt-4 p-3 rounded-xl bg-sidebar-primary/10 border border-sidebar-primary/30 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
              <Sparkles className="w-3.5 h-3.5 text-sidebar-primary" />
              <span>{t('Tingkatkan Tampilan Profil Anda')}</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {t('Buka lencana profil khusus, tema kustom, banner animasi, dan avatar dinamis dengan Nectar.')}
            </p>
            <Button
              size="sm"
              variant="teal"
              onClick={() => {
                onNavigateSection?.('nitro');
                toast.success(t('Navigasi ke Nectar Showcase!'));
              }}
              className="w-full text-[11px] h-7 font-bold cursor-pointer mt-1"
            >
              {t('Dapatkan Nectar')}
            </Button>
          </div>

          {/* Bio / About me preview */}
          <div
            className="mt-4 pt-3 border-t border-border/60 space-y-2"
            style={surface.isCustomGradient ? getContrastCssVars(surface.isLightBioZone) : undefined}
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <span>{t('Tentang Saya')}</span>
              <Pencil
                className="w-3 h-3 hover:text-sidebar-primary cursor-pointer transition-colors"
                onClick={() => setIsEditingBioText(true)}
              />
            </div>
            {isEditingBioText ? (
              <textarea
                value={profileBioText}
                onChange={(e) => setProfileBioText(e.target.value)}
                onBlur={() => setIsEditingBioText(false)}
                rows={2}
                autoFocus
                placeholder={t('Tulis sesuatu tentang diri Anda...')}
                className="w-full text-xs text-foreground bg-secondary/80 p-2 rounded-lg border border-sidebar-primary focus:outline-none resize-none"
              />
            ) : (
              <p
                onClick={() => setIsEditingBioText(true)}
                className={cn(
                  'text-xs cursor-pointer transition-colors',
                  profileBioText
                    ? 'text-muted-foreground hover:text-foreground'
                    : 'text-muted-foreground/60 italic hover:text-sidebar-primary',
                )}
                title={t('Klik untuk mengubah bio')}
              >
                {profileBioText || t('(Belum ada bio - klik untuk menambahkan)')}
              </p>
            )}
          </div>

          {/* Member Since & Connections (lower gradient zone) */}
          <div
            className="space-y-3"
            style={surface.isCustomGradient ? getContrastCssVars(surface.isLightLowerBody) : undefined}
          >
          <div className="mt-3 pt-3 border-t border-border/40 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {t('Anggota Sejak')}
            </div>
            <div className="text-xs text-foreground font-medium">
              {memberSince || t('17 Nov 2026')}
            </div>
          </div>

          {/* Connections (Real connected accounts from user-settings) */}
          {visibleConnections.length > 0 ? (
            <div className="mt-3 pt-3 border-t border-border/40 space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Konektor')}
              </div>
              <div className="space-y-1.5">
                {visibleConnections.map((conn) => (
                  <div
                    key={conn.id || conn.platformId}
                    className="flex items-center gap-2 p-2 rounded-lg bg-secondary/80 border border-border/60"
                  >
                    <div className="size-6 rounded-md bg-secondary border border-border/60 flex items-center justify-center shrink-0">
                      <PlatformLogo platformId={conn.platformId || conn.icon || 'github'} className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {conn.accountName}
                      </span>
                      <span className="text-[10px] text-muted-foreground truncate">
                        {conn.platformName}
                      </span>
                    </div>
                    <ExternalLink className="w-3 h-3 text-muted-foreground shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-3 pt-3 border-t border-border/40 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {t('Konektor')}
              </div>
              <p className="text-[11px] text-muted-foreground/60 italic">
                {t('Belum ada akun eksternal yang dihubungkan.')}
              </p>
            </div>
          )}
          </div>
        </div>
      </ProfileCardSurface>
    </div>
  );
}
