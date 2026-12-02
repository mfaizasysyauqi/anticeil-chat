import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Pencil,
  Copy,
  Check,
  Calendar,
  ShieldCheck,
  Crown,
  Sparkles,
  Smile,
  Settings,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { ColonyAvatar } from '@/features/colonies/components/colony-icon';
import { DisplayNameText } from './display-name-text';
import { ProfileEffectOverlay } from './profile-cosmetic-overlay';
import {
  getProfileFrameClassName,
  resolveCosmeticMediaUrl,
} from '../data/profile-constants';
import { cn } from '@/lib/utils';
import { TEXT_STYLES } from '@/lib/layout-constants';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { profileApi, type UserProfileData } from '../api/profile-api';
import { getEffectivePlanId, getPlanDisplayBadge } from '@/features/billing/lib/plan-entitlements';
import type { Colony } from '@/chat/chat-types';

export type UserPresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';

export interface UserProfileDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  currentUserName: string;
  onOpenEditProfile?: () => void;
  onOpenSettings?: (section?: string) => void;
  colonies?: Colony[];
  className?: string;
}

const PRESENCE_OPTIONS: Array<{
  id: UserPresenceStatus;
  label: string;
  desc: string;
  dotColor: string;
}> = [
  {
    id: 'online',
    label: 'Online',
    desc: 'Bisa dihubungi dan aktif',
    dotColor: 'bg-emerald-500',
  },
  {
    id: 'idle',
    label: 'AFK',
    desc: 'Sedang jauh dari perangkat (AFK)',
    dotColor: 'bg-amber-500',
  },
  {
    id: 'dnd',
    label: 'Jangan Ganggu',
    desc: 'Sibuk / Jangan Ganggu (Bungkam semua notifikasi)',
    dotColor: 'bg-rose-500',
  },
  {
    id: 'offline',
    label: 'Offline',
    desc: 'Tidak terlihat (Tampil offline bagi kawan)',
    dotColor: 'bg-zinc-500',
  },
];

export function UserProfileDialog({
  isOpen,
  onClose,
  currentUser,
  currentUserName,
  onOpenEditProfile,
  onOpenSettings,
  colonies = [],
  className,
}: UserProfileDialogProps) {
  const { t } = useTranslation();

  const [profileData, setProfileData] = useState<UserProfileData | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  // Filter out system Direct Messages hub ('anticeil' / 'Pesan Langsung') from user colonies
  const actualColonies = useMemo(() => {
    return (colonies || []).filter(
      (c) =>
        c &&
        c.id !== 'anticeil' &&
        c.id !== '@me' &&
        c.name?.toLowerCase().trim() !== 'pesan langsung' &&
        c.name?.toLowerCase().trim() !== 'direct messages'
    );
  }, [colonies]);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Presence status
  const [presence, setPresence] = useState<UserPresenceStatus>(() => {
    try {
      return (localStorage.getItem('anticeil_user_presence') as UserPresenceStatus) || 'online';
    } catch {
      return 'online';
    }
  });

  // Handle Escape key to close
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Custom status inline editing
  const [isEditingThought, setIsEditingThought] = useState(false);
  const [statusThoughtInput, setStatusThoughtInput] = useState('');
  const [isSavingThought, setIsSavingThought] = useState(false);

  // Copy states
  const [isCopiedUsername, setIsCopiedUsername] = useState(false);
  const [isCopiedId, setIsCopiedId] = useState(false);

  // Fetch fullstack profile from DB
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setIsLoadingProfile(true);

    profileApi
      .getProfile(currentUser?.id)
      .then((data) => {
        if (isMounted && data) {
          setProfileData(data);
          setStatusThoughtInput(data.statusThought || '');
        }
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) setIsLoadingProfile(false);
      });

    const handleProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<UserProfileData>).detail;
      if (detail && isMounted) {
        setProfileData(detail);
      }
    };
    window.addEventListener('anticeil_profile_updated', handleProfileUpdated);

    return () => {
      isMounted = false;
      window.removeEventListener('anticeil_profile_updated', handleProfileUpdated);
    };
  }, [isOpen, currentUser?.id]);

  // Handle presence status change
  const handleSelectPresence = (newPresence: UserPresenceStatus) => {
    setPresence(newPresence);
    try {
      localStorage.setItem('anticeil_user_presence', newPresence);
      window.dispatchEvent(
        new CustomEvent('anticeil_presence_change', { detail: newPresence })
      );
    } catch {}

    // Persist to backend
    profileApi
      .updateProfile({ customStatus: newPresence })
      .catch(() => {});

    toast.success(
      `Status diubah menjadi: ${
        newPresence === 'online'
          ? 'Online'
          : newPresence === 'idle'
          ? 'AFK'
          : newPresence === 'dnd'
          ? 'Jangan Ganggu'
          : 'Offline'
      }`
    );
  };

  // Handle save custom status thought
  const handleSaveThought = async () => {
    setIsSavingThought(true);
    try {
      const updated = await profileApi.updateProfile({
        statusThought: statusThoughtInput.trim(),
      });
      setProfileData(updated);
      setIsEditingThought(false);
      toast.success(t('Status kustom diperbarui'));
    } catch {
      toast.error(t('Gagal menyimpan status kustom'));
    } finally {
      setIsSavingThought(false);
    }
  };

  // Resolved user identity
  const username =
    currentUser?.username ||
    (currentUser?.email
      ? currentUser.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
      : 'pengguna');

  const bannerColor = profileData?.bannerColor || '#5c4d44';
  const bannerUrl = profileData?.bannerUrl || null;
  const avatarUrl = profileData?.avatarUrl || currentUser?.imageUrl || currentUser?.avatar || null;
  const avatarDecoration = profileData?.avatarDecoration || profileData?.widgets?.avatarDecoration || 'none';
  const profileFrame = profileData?.profileFrame || profileData?.widgets?.profileFrame || 'none';
  const profileEffect = profileData?.profileEffect || profileData?.widgets?.profileEffect || 'none';
  const customUrls = profileData?.widgets?.customCosmeticUrls;
  const bio = profileData?.bio || '';
  const pronouns = profileData?.pronouns || '';
  const currentThought = profileData?.statusThought || '';

  // Registered date (Fullstack)
  const memberSinceRaw = currentUser?.created || currentUser?.createdAt || profileData?.createdAt;
  const memberSinceFormatted = memberSinceRaw
    ? dayjs(memberSinceRaw).locale('id').format('D MMMM YYYY')
    : 'Anggota Aktif';

  // Badges (Real, Non-Dummy)
  const isOwner = currentUser?.role === 'owner' || currentUser?.role === 'ADMIN' || currentUser?.platformRole === 'ADMIN';
  const effectivePlanId = getEffectivePlanId();
  const subscriptionBadge =
    effectivePlanId !== 'free'
      ? getPlanDisplayBadge(effectivePlanId)
      : currentUser?.subscriptionPlan && currentUser.subscriptionPlan !== 'free'
      ? getPlanDisplayBadge(currentUser.subscriptionPlan)
      : null;
  const isEmailVerified = Boolean(currentUser?.emailVerified || currentUser?.email);

  const handleCopyUsername = () => {
    navigator.clipboard.writeText(`@${username}`);
    setIsCopiedUsername(true);
    toast.success(t('Username @{{username}} berhasil disalin!', { username }));
    setTimeout(() => setIsCopiedUsername(false), 2000);
  };

  const handleCopyId = () => {
    if (currentUser?.id) {
      navigator.clipboard.writeText(currentUser.id);
      setIsCopiedId(true);
      toast.success(t('ID Pengguna berhasil disalin!'));
      setTimeout(() => setIsCopiedId(false), 2000);
    }
  };

  if (!isOpen || !isMounted || typeof document === 'undefined') return null;

  return createPortal(
    <>
      {/* 1. Transparent Click-Away Dismiss Backdrop (Shows chat/channels clearly behind it without dimming) */}
      <div
        className="fixed inset-0 z-40 bg-transparent cursor-default select-none"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-hidden="true"
      />

      {/* 2. Discord-Style User Profile Pop-up Container */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('Profil Pengguna Anticeil')}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'fixed bottom-[70px] left-2 right-2 sm:right-auto sm:left-3 md:left-4 z-50',
          'w-auto sm:w-[340px] max-w-[calc(100vw-1rem)] max-h-[min(620px,calc(100vh-84px))]',
          'flex flex-col overflow-hidden rounded-2xl bg-card text-foreground shadow-2xl shadow-black/50 select-none outline-hidden ring-1 ring-border/40',
          profileFrame !== 'none' ? getProfileFrameClassName(profileFrame, 'border') : 'border border-border/80',
          'animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-150',
          className
        )}
      >
        {profileEffect !== 'none' && (
          <ProfileEffectOverlay
            effectId={profileEffect}
            imageUrl={resolveCosmeticMediaUrl('profileEffect', profileEffect, customUrls)}
          />
        )}
        {profileFrame !== 'none' && resolveCosmeticMediaUrl('profileFrame', profileFrame, customUrls) && (
          <img
            src={resolveCosmeticMediaUrl('profileFrame', profileFrame, customUrls)!}
            alt="Profile Frame"
            className="absolute inset-0 size-full object-cover pointer-events-none z-20"
          />
        )}
        {/* Scrollable Container */}
        <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col min-h-0">
          {/* 1. Header Banner */}
          <div
            className="h-28 sm:h-32 w-full relative transition-all bg-cover bg-center overflow-hidden flex flex-col justify-end shrink-0"
            style={{
              backgroundColor: bannerUrl ? undefined : bannerColor,
              backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            {/* Theme Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-card via-card/75 via-40% to-transparent pointer-events-none z-10" />

            {/* Action Buttons on Banner */}
            <div className="flex items-center gap-1.5 absolute top-2.5 right-2.5 z-20">
              {onOpenEditProfile && (
                <Tooltip delayDuration={200}>
                  <TooltipTrigger asChild>
                    <Button
                      variant="secondary"
                      size="icon"
                      onClick={() => {
                        onClose();
                        onOpenEditProfile();
                      }}
                      className="h-7 w-7 rounded-full bg-black/60 hover:bg-black/80 text-white/90 border border-white/20 backdrop-blur-xs cursor-pointer shadow-xs"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    {t('Edit Profil')}
                  </TooltipContent>
                </Tooltip>
              )}

              <Button
                variant="secondary"
                size="icon"
                onClick={onClose}
                className="h-7 w-7 rounded-full bg-black/60 hover:bg-black/80 text-white/90 border border-white/20 backdrop-blur-xs cursor-pointer shadow-xs"
                title={t('Tutup')}
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </div>

            {/* Content Over Banner: Name & Username on Left, Avatar on Right */}
            <div className="relative z-20 px-3.5 pb-2.5 flex items-end justify-between gap-2.5">
              {/* Left: Name and Username */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <DisplayNameText
                    as="h3"
                    name={currentUserName}
                    userId={currentUser?.id}
                    displayNameStyle={profileData?.displayNameStyle || profileData?.widgets?.displayNameStyle}
                    className="text-base sm:text-lg font-black text-foreground leading-tight truncate tracking-tight"
                  />
                  {pronouns && (
                    <span className="text-[11px] text-muted-foreground font-normal shrink-0">
                      ({pronouns})
                    </span>
                  )}
                </div>

                <div
                  onClick={handleCopyUsername}
                  className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-mono hover:text-foreground cursor-pointer transition-colors group/copy mt-0.5"
                  title={t('Klik untuk menyalin username')}
                >
                  <span>@{username}</span>
                  {isCopiedUsername ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 opacity-0 group-hover/copy:opacity-100 transition-opacity" />
                  )}
                </div>
              </div>

              {/* Right: Avatar with Status Ring */}
              <div className="relative rounded-full ring-3 ring-card bg-card shrink-0 shadow-xl">
                <CommunityAvatar
                  name={currentUserName}
                  imageUrl={avatarUrl}
                  avatarDecoration={avatarDecoration}
                  avatarDecorationUrl={resolveCosmeticMediaUrl('avatarDecoration', avatarDecoration, customUrls)}
                  profileFrame={profileFrame}
                  size={58}
                  showStatus
                  status={presence}
                />
              </div>
            </div>
          </div>

          {/* 2. Badges & Content Row below banner */}
          <div className="px-3.5 pt-2.5 pb-2 relative space-y-3">
            {/* Badges Container */}
            <div className="flex items-center gap-1.5 p-1 rounded-lg bg-card/60 border border-border/50 backdrop-blur-xs w-fit">
              {isOwner && (
                <Tooltip delayDuration={200}>
                  <TooltipTrigger asChild>
                    <div className="p-1 rounded bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 transition-colors cursor-pointer">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    Pengembang / Administrator Anticeil
                  </TooltipContent>
                </Tooltip>
              )}

              {subscriptionBadge && (
                <Tooltip delayDuration={200}>
                  <TooltipTrigger asChild>
                    <div className="px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 hover:bg-purple-500/25 transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold">
                      <span>{subscriptionBadge.emoji}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    Langganan {subscriptionBadge.label} Aktif
                  </TooltipContent>
                </Tooltip>
              )}

              <Tooltip delayDuration={200}>
                <TooltipTrigger asChild>
                  <div className="p-1 rounded bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 transition-colors cursor-pointer">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  Early Supporter Anticeil
                </TooltipContent>
              </Tooltip>

              {isEmailVerified && (
                <Tooltip delayDuration={200}>
                  <TooltipTrigger asChild>
                    <div className="p-1 rounded bg-blue-500/15 text-blue-400 hover:bg-blue-500/25 transition-colors cursor-pointer">
                      <Check className="w-4 h-4" />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    Email Terverifikasi
                  </TooltipContent>
                </Tooltip>
              )}
            </div>

            {/* 4. Custom Status Thought Card */}
            <div className="mt-2.5">
              {isEditingThought ? (
                <div className="flex items-center gap-1.5 bg-card/80 p-2 rounded-xl border border-primary/50 shadow-inner">
                  <Smile className="w-4 h-4 text-primary shrink-0" />
                  <Input
                    value={statusThoughtInput}
                    onChange={(e) => setStatusThoughtInput(e.target.value)}
                    placeholder={t('Apa yang sedang Anda pikirkan?')}
                    maxLength={100}
                    className="h-7 text-xs bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-1 text-foreground"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveThought();
                      if (e.key === 'Escape') setIsEditingThought(false);
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={handleSaveThought}
                    disabled={isSavingThought}
                    className="h-6 px-2 text-[10px] bg-primary text-primary-foreground font-semibold shrink-0 cursor-pointer"
                  >
                    {isSavingThought ? '...' : t('Simpan')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsEditingThought(false)}
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ) : currentThought ? (
                <div
                  onClick={() => setIsEditingThought(true)}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-card/60 hover:bg-card/90 border border-border/50 text-xs text-foreground cursor-pointer transition-colors group/thought"
                  title="Klik untuk mengubah status"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Smile className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="truncate italic">"{currentThought}"</span>
                  </div>
                  <Pencil className="w-3 h-3 text-muted-foreground opacity-0 group-hover/thought:opacity-100 transition-opacity shrink-0" />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingThought(true)}
                  className="w-full flex items-center gap-2 p-2 rounded-xl border border-dashed border-border/60 hover:border-primary/50 text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors text-left"
                >
                  <Smile className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>+ Pasang status kustom...</span>
                </button>
              )}
            </div>

            {/* Divider */}
            <div className="h-px bg-border/60 my-2.5" />

            {/* 5. Quick Presence Status Switcher */}
            <div className="space-y-1.5">
              <span className={cn(TEXT_STYLES.SECTION_MUTED, 'block mb-1.5')}>
                Status Kehadiran
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESENCE_OPTIONS.map((opt) => {
                  const isSelected = presence === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectPresence(opt.id)}
                      title={opt.desc}
                      className={cn(
                        'flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer text-left',
                        isSelected
                          ? 'bg-card border-primary/60 text-foreground shadow-xs ring-1 ring-primary/40'
                          : 'bg-card/30 border-border/40 text-muted-foreground hover:text-foreground hover:bg-card/70'
                      )}
                    >
                      <span className={cn('w-2 h-2 rounded-full shrink-0', opt.dotColor)} />
                      <span className="truncate">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Divider */}
            <div className="h-px bg-border/60 my-2.5" />

            {/* 6. About Me / Bio */}
            <div className="space-y-1">
              <span className={cn(TEXT_STYLES.SECTION_MUTED, 'block')}>
                Tentang Saya
              </span>
              {bio ? (
                <p className="text-xs text-muted-foreground/90 leading-relaxed whitespace-pre-wrap bg-card/40 p-2 rounded-lg border border-border/40">
                  {bio}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground/60 italic">
                  Belum ada bio yang ditulis.
                </p>
              )}
            </div>

            {/* 7. Member Since */}
            <div className="mt-2.5 space-y-1">
              <span className={cn(TEXT_STYLES.SECTION_MUTED, 'block')}>
                Anggota Sejak
              </span>
              <div className="flex items-center gap-2 text-xs text-foreground/90">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>{memberSinceFormatted}</span>
              </div>
            </div>

            {/* 8. Mutual Colonies */}
            {actualColonies.length > 0 && (
              <div className="mt-2.5 space-y-1.5">
                <span className={cn(TEXT_STYLES.SECTION_MUTED, 'block')}>
                  Colony Anda ({actualColonies.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {actualColonies.slice(0, 6).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-card/60 border border-border/40 text-[11px] text-foreground font-medium truncate max-w-[150px]"
                      title={c.name}
                    >
                      <ColonyAvatar hub={c} size="xs" />
                      <span className="truncate">{c.name}</span>
                    </div>
                  ))}
                  {actualColonies.length > 6 && (
                    <span className="text-[11px] text-muted-foreground self-center px-1">
                      +{actualColonies.length - 6} lainnya
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 9. Bottom Footer Actions */}
        <div className="p-2.5 bg-card/90 border-t border-border/60 flex items-center gap-2 shrink-0">
          {onOpenEditProfile && (
            <Button
              size="sm"
              onClick={() => {
                onClose();
                onOpenEditProfile();
              }}
              className="flex-1 h-8 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 cursor-pointer shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t('Edit Profil')}</span>
            </Button>
          )}

          {onOpenSettings && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                onClose();
                onOpenSettings('account');
              }}
              className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
              title={t('Buka Pengaturan Akun')}
            >
              <Settings className="w-3.5 h-3.5" />
            </Button>
          )}

          {currentUser?.id && (
            <Tooltip delayDuration={200}>
              <TooltipTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyId}
                  className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {isCopiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                {t('Salin ID Pengguna')}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </>,
    document.body
  );
}
