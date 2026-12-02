import React, { useState } from 'react';
import {
  Sparkles,
  Pencil,
  Smile,
  Heart,
  MessageSquare,
  Store,
  Share2,
  MoreHorizontal,
  ChevronRight,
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
  AvatarDecorationRenderer,
  NameplateRenderer,
  NAMEPLATES_LIST,
  ProfileEffectOverlay,
  getProfileFrameClassName,
  resolveCosmeticMediaUrl,
} from '@/features/profile';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import {
  parseDisplayNameStyle,
  getDisplayNameInlineStyles,
  isLightColor,
  mixHexColors,
  getContrastCssVars,
} from '@/features/profile/data/display-name-styles';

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
  isNectarSubscriber = false,
  avatarDecoration,
  customCosmeticUrls,
  displayNameStyle = 'default',
  connections = [],
  colonyName,
  userId,
  onOpenShop,
}: ProfilePreviewCardProps) {
  const { t } = useTranslation();
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const displayAvatar = profileAvatarUrl || defaultAvatarUrl || null;

  const handleShareProfile = () => {
    setIsShareModalOpen(true);
  };

  const handleCopyUserId = () => {
    const idToCopy = userId || 'usr_20261119_anticeil';
    navigator.clipboard?.writeText(idToCopy);
    toast.success(t('ID Pengguna berhasil disalin!'));
  };

  const getDisplayNameStyleClass = (style?: string, isLightSurface = false) => {
    switch (style) {
      case 'cyber':
        return isLightSurface
          ? 'font-mono tracking-wider text-cyan-700'
          : 'font-mono tracking-wider text-cyan-400 drop-shadow-[0_0_8px_rgba(6,182,212,0.5)]';
      case 'retro':
        return isLightSurface
          ? 'font-serif italic text-amber-800 tracking-wide'
          : 'font-serif italic text-amber-300 tracking-wide';
      case 'gradient':
        return isLightSurface
          ? 'bg-gradient-to-r from-teal-700 via-emerald-700 to-cyan-700 bg-clip-text text-transparent font-black'
          : 'bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400 bg-clip-text text-transparent font-black';
      case 'mono':
        return isLightSurface
          ? 'font-mono font-bold tracking-tight text-emerald-700'
          : 'font-mono font-bold tracking-tight text-emerald-400';
      default:
        return isLightSurface ? 'text-[#111214]' : 'text-white';
    }
  };

  const getDecorationBadge = (dec?: string) => {
    switch (dec) {
      case 'sakura':
        return { icon: '🌸', tooltip: 'Sakura Petals Aura' };
      case 'cyber_crown':
        return { icon: '👑', tooltip: 'Cyberpunk Crown' };
      case 'flame_aura':
        return { icon: '🔥', tooltip: 'Inferno Flame Aura' };
      case 'gold_bee':
        return { icon: '🍯', tooltip: 'Golden Hive Halo' };
      case 'dark_smoke':
        return { icon: '🌫️', tooltip: 'Midnight Dark Smoke' };
      case 'angel_wings':
        return { icon: '🪽', tooltip: 'Celestial Wings' };
      default:
        return null;
    }
  };

  const visibleConnections = (connections || []).filter((c) => c.displayOnProfile !== false);
  const decoration = getDecorationBadge(avatarDecoration);

  const isJsonStyle = displayNameStyle?.startsWith('{');
  const parsedStyle = isJsonStyle ? parseDisplayNameStyle(displayNameStyle) : null;
  const inlineStyles = parsedStyle ? getDisplayNameInlineStyles(parsedStyle) : undefined;

  const isCustomGradient =
    Boolean(profileTheme?.startsWith('custom:') || profileTheme?.startsWith('linear-gradient'));
  const customColors = profileTheme?.match(/#[0-9a-fA-F]{3,8}/g) || [];
  const customPrimaryColor = customColors[0] || null;
  const customAccentColor = customColors[customColors.length - 1] || customPrimaryColor;

  const sampleGradientLight = (tPos: number): boolean => {
    if (!customPrimaryColor || !customAccentColor) return false;
    return Boolean(isLightColor(mixHexColors(customPrimaryColor, customAccentColor, tPos)));
  };

  const bannerZoneBg =
    isCustomGradient && customPrimaryColor && customAccentColor
      ? profileBannerUrl
        ? mixHexColors(customPrimaryColor, customAccentColor, 0.2)
        : mixHexColors(
            mixHexColors(customPrimaryColor, customAccentColor, 0.2),
            profileBannerColor || customPrimaryColor,
            0.2,
          )
      : !profileBannerUrl && profileBannerColor
      ? profileBannerColor
      : null;

  const isLightBannerText = bannerZoneBg ? Boolean(isLightColor(bannerZoneBg)) : false;
  const isLightUpperBody = isCustomGradient ? sampleGradientLight(0.45) : false;
  const isLightBioZone = isCustomGradient ? sampleGradientLight(0.68) : false;
  const isLightLowerBody = isCustomGradient ? sampleGradientLight(0.86) : false;

  const customCardStyle = isCustomGradient
    ? ({
        background: profileTheme?.startsWith('custom:')
          ? `linear-gradient(to bottom, ${profileTheme.replace('custom:', '')})`
          : profileTheme,
        ...getContrastCssVars(isLightUpperBody),
      } as React.CSSProperties)
    : undefined;

  return (
    <div className="w-full max-w-[340px] sm:max-w-[360px] 2xl:max-w-[380px] mx-auto overflow-hidden">
      <div
        className={cn(
          'relative rounded-2xl shadow-2xl overflow-hidden transition-all',
          profileFrame && profileFrame !== 'none'
            ? getProfileFrameClassName(profileFrame, 'border')
            : 'border border-border/80',
          !isCustomGradient && 'bg-card',
        )}
        style={customCardStyle}
      >
        {/* Full-card Profile Effect Overlay (Preset + Custom GIF/SVG) */}
        {profileEffect && profileEffect !== 'none' && (
          <ProfileEffectOverlay
            effectId={profileEffect}
            imageUrl={resolveCosmeticMediaUrl('profileEffect', profileEffect, customCosmeticUrls)}
          />
        )}
        {/* Custom Frame Image Overlay */}
        {profileFrame && profileFrame !== 'none' && resolveCosmeticMediaUrl('profileFrame', profileFrame, customCosmeticUrls) && (
          <img
            src={resolveCosmeticMediaUrl('profileFrame', profileFrame, customCosmeticUrls)!}
            alt="Profile Frame"
            className="absolute inset-0 size-full object-cover pointer-events-none z-20"
          />
        )}
        {/* Banner Area (Fades seamlessly via mask into the single main card container) */}
        <div className="h-36 sm:h-40 relative overflow-hidden flex flex-col justify-end">
          {(profileBannerUrl || profileBannerColor) && (
            <div
              className="absolute inset-0 bg-cover bg-center transition-all pointer-events-none"
              style={{
                backgroundColor: profileBannerUrl ? undefined : profileBannerColor,
                backgroundImage: profileBannerUrl ? `url(${profileBannerUrl})` : undefined,
                maskImage: 'linear-gradient(to bottom, black 40%, transparent 100%)',
                WebkitMaskImage: 'linear-gradient(to bottom, black 40%, transparent 100%)',
              }}
            />
          )}

          {/* Content Over Banner: Name & Username on Left, Avatar on Right */}
          <div className="relative z-20 px-4 pb-3 flex items-end justify-between gap-3">
            {/* Left: Name and Username sitting directly on top of banner */}
            <div className={cn('min-w-0 flex-1', !isLightBannerText && 'drop-shadow-md')}>
              <DisplayNameText
                name={currentUserName}
                userId={userId}
                displayNameStyle={displayNameStyle}
                isLightBackground={isLightBannerText}
                className={cn(
                  'text-lg sm:text-xl font-black leading-tight transition-all truncate tracking-tight block',
                  !isLightBannerText && 'drop-shadow-sm',
                  !isJsonStyle && getDisplayNameStyleClass(displayNameStyle, isLightBannerText),
                )}
              />
              <div
                className={cn(
                  'flex items-center gap-1.5 text-xs font-mono mt-0.5 truncate',
                  isLightBannerText ? 'text-[#111214]/80' : 'text-white/80 drop-shadow-xs',
                )}
              >
                <span>@{currentUserName.toLowerCase().replace(/\s+/g, '')}</span>
              </div>
            </div>

            {/* Right: Avatar on the right overlapping banner */}
            <div className="relative shrink-0">
              {/* Avatar Decoration / Animated Frame Overlay */}
              <AvatarDecorationRenderer
                decorationId={avatarDecoration}
                imageUrl={resolveCosmeticMediaUrl('avatarDecoration', avatarDecoration, customCosmeticUrls)}
              />
              <div
                className={cn(
                  'size-18 sm:size-20 rounded-full border-[3px] overflow-hidden bg-muted flex items-center justify-center text-3xl shadow-2xl transition-all relative',
                  !customPrimaryColor && 'border-card',
                  getProfileFrameClassName(profileFrame, 'ring'),
                )}
                style={
                  customPrimaryColor ? { borderColor: customPrimaryColor } : undefined
                }
              >
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt={currentUserName}
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="size-full flex items-center justify-center bg-sidebar-primary/20 text-sidebar-primary font-bold text-xl select-none">
                    {currentUserName ? currentUserName.slice(0, 2).toUpperCase() : 'U'}
                  </div>
                )}
              </div>
              <div
                className={cn(
                  'absolute bottom-0 right-0 size-4 sm:size-5 rounded-full border-2 bg-emerald-500 shadow-sm',
                  !customPrimaryColor && 'border-card',
                )}
                style={
                  customPrimaryColor ? { borderColor: customPrimaryColor } : undefined
                }
              />
            </div>
          </div>
        </div>

        {/* Card Body below banner */}
        <div className="px-4 py-3 space-y-3 relative">
          {/* Equipped Nameplate Strip Preview */}
          {nameplate && nameplate !== 'none' && (
            <div className="relative h-9 rounded-xl border border-border/70 bg-card/60 overflow-hidden flex items-center px-2.5 gap-2">
              <NameplateRenderer
                nameplateId={nameplate}
                imageUrl={resolveCosmeticMediaUrl('nameplate', nameplate, customCosmeticUrls)}
              />
              <span className="text-[11px] font-bold text-foreground relative z-10 truncate drop-shadow-xs">
                {currentUserName}
              </span>
              <span className="ml-auto text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-background/70 text-foreground/80 border border-border/60 relative z-10">
                {NAMEPLATES_LIST.find((n) => n.id === nameplate)?.name || t('Nameplate')}
              </span>
            </div>
          )}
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
                  placeholder="e.g. they/them"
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
            <div className="flex items-center gap-1.5 pt-1.5">
              <span
                className="size-5 rounded-full bg-purple-500/20 border border-purple-500/50 flex items-center justify-center text-xs"
                title="HypeSquad"
              >
                🛡️
              </span>
              <span
                className="size-5 rounded-full bg-emerald-500/20 border border-emerald-500/50 flex items-center justify-center text-xs"
                title="Active Developer"
              >
                🌐
              </span>
              <span
                className="size-5 rounded-full bg-sidebar-primary/20 border border-sidebar-primary/50 text-sidebar-primary flex items-center justify-center text-xs"
                title="Nectar Subscriber"
              >
                💎
              </span>
              <span
                className="size-5 rounded-full bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-xs"
                title="Early Supporter"
              >
                ⚔️
              </span>
            </div>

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
            style={isCustomGradient ? getContrastCssVars(isLightBioZone) : undefined}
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
            style={isCustomGradient ? getContrastCssVars(isLightLowerBody) : undefined}
          >
          <div className="mt-3 pt-3 border-t border-border/40 space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {t('Anggota Sejak')}
            </div>
            <div className="text-xs text-foreground font-medium">
              {memberSince || '17 Nov 2026'}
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
      </div>
    </div>
  );
}
