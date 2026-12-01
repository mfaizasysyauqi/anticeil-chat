import React, { useState, useEffect } from 'react';
import {
  Heart,
  Sparkles,
  ShoppingBag,
  Loader2,
  Pencil,
  Trash2,
  Droplet,
  Calendar,
  ShieldCheck,
  Crown,
  Smile,
  Check,
} from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import { MediumDialog } from '@/components/ui/medium-dialog';
import { Button } from '@/components/ui/button';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import { AnticeilAvatarMannequin } from '@/components/ui/anticeil-avatar-mannequin';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { NameplateRenderer } from '@/features/profile/components/nameplate-renderer';
import { profileApi, type UserProfileData } from '@/features/profile/api/profile-api';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import type { ShopItem, ShopBalance } from '../api/shop-api';

export interface ShopItemModalProps {
  open: boolean;
  item: ShopItem | null;
  onClose: () => void;
  currentUser?: any;
  balance: ShopBalance;
  ownedItemIds: Set<string>;
  wishlistedItemIds: Set<string>;
  isPurchasing: boolean;
  isEquipping: boolean;
  onPurchase: (item: ShopItem, currency: 'dew' | 'idr') => void;
  onEquip: (item: ShopItem) => void;
  onToggleWishlist: (e: React.MouseEvent, item: ShopItem) => void;
  onOpenEditProduct: (item: ShopItem) => void;
  onDeleteProduct: (e: React.MouseEvent, itemId: string) => void;
  onTopupDew: (amount: number) => void;
}

export function ShopItemModal({
  open,
  item,
  onClose,
  currentUser,
  balance,
  ownedItemIds,
  wishlistedItemIds,
  isPurchasing,
  isEquipping,
  onPurchase,
  onEquip,
  onToggleWishlist,
  onOpenEditProduct,
  onDeleteProduct,
  onTopupDew,
}: ShopItemModalProps) {
  const { t } = useTranslation();
  const [profileData, setProfileData] = useState<UserProfileData | null>(null);

  useEffect(() => {
    if (
      !open ||
      !currentUser?.id ||
      (item?.category !== 'profile_effect' && item?.category !== 'profile_frame')
    ) {
      return;
    }
    let active = true;
    profileApi
      .getProfile(currentUser.id)
      .then((data) => {
        if (active && data) setProfileData(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, currentUser?.id, item?.category]);

  if (!item) return null;

  const canUseDew = item.allowDew !== false && (item.priceDew ?? item.priceOrbs ?? 0) > 0;

  return (
    <MediumDialog
      open={open}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      icon={<ShoppingBag className="w-4 h-4 text-primary" />}
      title={item.name}
      bodyClassName="p-0 space-y-0"
      className="sm:max-w-md"
    >
      {/* Header Preview Banner with Real Animated Cosmetic in Action */}
      <div
        className={cn(
          'relative bg-muted/30 flex items-center justify-center p-4 sm:p-5 border-b border-border/60 overflow-hidden shrink-0',
          item.category === 'profile_effect' || item.category === 'profile_frame'
            ? 'min-h-64 sm:min-h-72 py-4 sm:py-5'
            : 'h-36 sm:h-44',
        )}
      >
        {item.category === 'avatar_decoration' ? (
          <AnticeilAvatarMannequin
            size="xl"
            avatarUrl={currentUser?.avatar}
            decorationId={item.id}
          />
        ) : item.category === 'nameplate' ? (
          <div className="relative w-full max-w-[340px] h-14 sm:h-15 rounded-2xl bg-[#111214] border border-border/80 flex items-center px-3.5 gap-3 overflow-hidden shadow-2xl z-10 select-none">
            {item.gifUrl || item.previewIcon ? (
              <img
                src={item.gifUrl || item.previewIcon}
                alt={item.name}
                className="absolute inset-0 size-full object-cover opacity-95 pointer-events-none select-none z-0"
              />
            ) : (
              <NameplateRenderer nameplateId={item.id} />
            )}
            {/* Scrim gradient for contrast */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-transparent pointer-events-none z-[1]" />

            {/* Mannequin Avatar with Anticeil Logo and status dot */}
            <AnticeilAvatarMannequin
              size="md"
              avatarUrl={currentUser?.avatar}
              statusDot
              statusColor="#23a55a"
            />

            {/* Username display or Discord-style rounded placeholder pill */}
            {currentUser?.name ? (
              <div className="min-w-0 z-10 space-y-0.5">
                <div className="text-xs font-bold text-white drop-shadow-md flex items-center gap-2 leading-none">
                  <span className="truncate">{currentUser.name}</span>
                  <span className="text-[8px] px-1.5 py-0.5 rounded bg-primary/40 text-primary-foreground font-bold shrink-0">NAMECARD</span>
                </div>
                <p className="text-[10px] text-white/70 leading-none truncate">Pratinjau tampilan namecard di chat</p>
              </div>
            ) : (
              <div className="w-28 sm:w-36 h-4 sm:h-4.5 rounded-full bg-white/20 backdrop-blur-md z-10" />
            )}
          </div>
        ) : item.category === 'profile_effect' || item.category === 'profile_frame' ? (
          (() => {
            const isEffect = item.category === 'profile_effect';
            const mediaSrc = item.gifUrl || item.previewIcon;
            const frameClass =
              item.category === 'profile_frame'
                ? item.id === 'teal_ring'
                  ? 'border-2 border-cyan-400/90 shadow-[0_0_24px_rgba(34,211,238,0.4)]'
                  : item.id === 'gold_bee'
                  ? 'border-2 border-amber-400/90 shadow-[0_0_24px_rgba(251,191,36,0.35)]'
                  : item.id === 'cyber_matrix'
                  ? 'border-2 border-emerald-400/90 shadow-[0_0_24px_rgba(52,211,153,0.35)]'
                  : item.id === 'sakura_blossom'
                  ? 'border-2 border-pink-400/90 shadow-[0_0_24px_rgba(244,114,182,0.35)]'
                  : 'border-2 border-primary/80 shadow-[0_0_20px_rgba(59,130,246,0.3)]'
                : 'border border-border/80 shadow-2xl';
            const effectBg = isEffect
              ? item.id === 'teal_sparkles'
                ? 'bg-gradient-to-b from-cyan-500/25 via-teal-500/15 to-indigo-900/35'
                : item.id === 'fireflies'
                ? 'bg-gradient-to-b from-amber-500/25 via-yellow-500/15 to-orange-950/35'
                : item.id === 'aurora_glow'
                ? 'bg-gradient-to-b from-purple-500/25 via-pink-500/20 to-emerald-900/35'
                : ''
              : '';
            const resolvedAvatar =
              profileData?.avatarUrl || currentUser?.imageUrl || currentUser?.avatar || null;
            const resolvedName = currentUser?.name || 'Anticeil Official';
            const resolvedHandle =
              currentUser?.username ||
              (currentUser?.email
                ? currentUser.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
                : 'anticeilofficial');
            const bannerColor = profileData?.bannerColor || '#5c4d44';
            const bannerUrl = profileData?.bannerUrl || currentUser?.bannerUrl || null;
            const pronouns = profileData?.pronouns || '';
            const resolvedThought =
              profileData?.statusThought || currentUser?.customStatus || t('Sedang online di Anticeil');
            const resolvedBio = profileData?.bio || currentUser?.bio || '';
            const memberSinceRaw =
              currentUser?.created || currentUser?.createdAt || profileData?.createdAt;
            const memberSinceFormatted = memberSinceRaw
              ? dayjs(memberSinceRaw).locale('id').format('D MMMM YYYY')
              : 'Anggota Aktif';
            const isOwner =
              currentUser?.role === 'owner' ||
              currentUser?.role === 'ADMIN' ||
              currentUser?.platformRole === 'ADMIN';
            const isSubscriber = Boolean(
              currentUser?.isNectarSubscriber ||
                profileData?.widgets?.displayNameStyle === 'sparkle',
            );
            const isEmailVerified = Boolean(currentUser?.emailVerified || currentUser?.email);

            return (
              <div
                className={cn(
                  'relative w-full max-w-[290px] sm:max-w-[310px] rounded-2xl bg-[#111214] overflow-hidden z-10 select-none',
                  frameClass,
                )}
              >
                {/* 1. Header Banner (Matching UserProfileDialog: Name & @handle Left + Avatar Right) */}
                <div
                  className="h-24 w-full relative bg-cover bg-center overflow-hidden flex flex-col justify-end shrink-0"
                  style={{
                    backgroundColor: bannerUrl ? undefined : bannerColor,
                    backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
                  }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111214] via-[#111214]/70 via-40% to-transparent pointer-events-none z-10" />

                  <div className="relative z-20 px-3 pb-2 flex items-end justify-between gap-2">
                    {/* Left: Display Name & @username */}
                    <div className="min-w-0 flex-1 drop-shadow-md">
                      <div className="flex items-center gap-1">
                        <DisplayNameText
                          as="h3"
                          name={resolvedName}
                          userId={currentUser?.id}
                          displayNameStyle={
                            profileData?.displayNameStyle ||
                            profileData?.widgets?.displayNameStyle
                          }
                          className="text-sm font-black text-white leading-tight truncate tracking-tight drop-shadow-sm"
                        />
                        {pronouns && (
                          <span className="text-[10px] text-white/80 font-normal shrink-0">
                            ({pronouns})
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-white/85 font-mono truncate mt-0.5">
                        @{resolvedHandle}
                      </div>
                    </div>

                    {/* Right: Circle Avatar inside banner bottom-right */}
                    <div className="relative rounded-full ring-3 ring-[#111214] bg-[#111214] shrink-0 shadow-xl">
                      <CommunityAvatar
                        name={resolvedName}
                        imageUrl={resolvedAvatar}
                        size={48}
                        showStatus
                        status="online"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Card Body below banner */}
                <div className="px-3 pt-2 pb-2.5 space-y-2 relative">
                  {/* Real Badges row */}
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-card/60 border border-border/50 w-fit">
                    {isOwner && (
                      <div className="p-0.5 rounded bg-amber-500/15 text-amber-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </div>
                    )}
                    {isSubscriber && (
                      <div className="p-0.5 rounded bg-purple-500/15 text-purple-400">
                        <Crown className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div className="p-0.5 rounded bg-emerald-500/15 text-emerald-400">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    {isEmailVerified && (
                      <div className="p-0.5 rounded bg-blue-500/15 text-blue-400">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>

                  {/* Custom Status Thought Pill */}
                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-card/60 border border-border/50 text-[10px] text-foreground">
                    <Smile className="w-3 h-3 text-primary shrink-0" />
                    <span className="truncate italic">"{resolvedThought}"</span>
                  </div>

                  <div className="h-px bg-border/60" />

                  {/* Tentang Saya */}
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('TENTANG SAYA')}
                    </div>
                    {resolvedBio ? (
                      <p className="text-[10px] text-muted-foreground/90 bg-card/40 p-1.5 rounded-md border border-border/40 line-clamp-2">
                        {resolvedBio}
                      </p>
                    ) : (
                      <p className="text-[10px] text-muted-foreground/60 italic">
                        {t('Belum ada bio yang ditulis.')}
                      </p>
                    )}
                  </div>

                  {/* Anggota Sejak */}
                  <div className="space-y-0.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t('Anggota Sejak')}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-foreground/90">
                      <Calendar className="w-3 h-3 text-primary shrink-0" />
                      <span>{memberSinceFormatted}</span>
                    </div>
                  </div>
                </div>

                {/* Full-card Profile Effect Ambient / Media Overlay */}
                {isEffect && (
                  <div className={cn('absolute inset-0 pointer-events-none z-20', effectBg)}>
                    {!mediaSrc && item.id === 'teal_sparkles' && (
                      <>
                        <span className="absolute top-3 left-5 size-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee] animate-pulse" />
                        <span className="absolute top-10 right-16 size-2 rounded-full bg-teal-300 shadow-[0_0_10px_#5eead4] animate-ping" />
                        <span className="absolute top-1/2 left-1/3 size-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#67e8f9] animate-pulse" />
                        <span className="absolute bottom-8 left-10 size-1.5 rounded-full bg-teal-300 shadow-[0_0_8px_#2dd4bf] animate-pulse" />
                        <span className="absolute bottom-4 right-8 size-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee] animate-pulse" />
                      </>
                    )}
                    {!mediaSrc && item.id === 'fireflies' && (
                      <>
                        <span className="absolute top-4 left-8 size-2 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d] animate-pulse" />
                        <span className="absolute top-12 right-12 size-1.5 rounded-full bg-yellow-300 shadow-[0_0_8px_#fde047] animate-ping" />
                        <span className="absolute top-1/2 left-1/2 size-2 rounded-full bg-amber-200 shadow-[0_0_10px_#fbbf24] animate-pulse" />
                        <span className="absolute bottom-7 left-12 size-1.5 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15] animate-pulse" />
                        <span className="absolute bottom-3 right-10 size-2 rounded-full bg-amber-300 shadow-[0_0_10px_#f59e0b] animate-pulse" />
                      </>
                    )}
                    {!mediaSrc && item.id === 'aurora_glow' && (
                      <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/20 via-purple-500/25 to-fuchsia-500/25 animate-pulse" />
                    )}
                    {mediaSrc && (
                      <img
                        src={mediaSrc}
                        alt={item.name}
                        className="absolute inset-0 size-full object-cover mix-blend-screen drop-shadow-[0_0_16px_rgba(0,0,0,0.8)] animate-in fade-in duration-300"
                      />
                    )}
                  </div>
                )}

                {/* Custom Frame Media Overlay */}
                {item.category === 'profile_frame' && mediaSrc && (
                  <img
                    src={mediaSrc}
                    alt={item.name}
                    className="absolute inset-0 size-full object-cover pointer-events-none z-20"
                  />
                )}
              </div>
            );
          })()
        ) : (
          <div className="absolute inset-0 size-full overflow-hidden">
            {(item.gifUrl || item.previewIcon) && (
              <img
                src={item.gifUrl || item.previewIcon}
                alt={item.name}
                className="absolute inset-0 size-full object-cover opacity-85 pointer-events-none select-none"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-card/45 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 flex items-center gap-2.5 z-10">
              <div className="size-8 rounded-full bg-[#1e1f22] border border-white/40 backdrop-blur-xs flex items-center justify-center p-1.5 text-white shrink-0">
                <AnticeilLogo className="size-full fill-current" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-white drop-shadow-md truncate">{item.name}</div>
                <div className="text-[10px] text-white/80">Overlay animasi latar profil</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Content Details */}
      <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-primary uppercase tracking-wider truncate">
              {item.collection || 'ANTICEIL NATIVE'}
            </span>
            {item.badge && (
              <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-[9px] font-bold uppercase border border-primary/30 shrink-0">
                {item.badge}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
            {item.description}
          </p>
        </div>

        {/* Pricing Grid */}
        <div className={cn("grid gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl bg-muted/40 border border-border/80", canUseDew ? "grid-cols-2" : "grid-cols-1")}>
          <div className="space-y-0.5 min-w-0">
            <div className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{t('Harga Resmi IDR')}</div>
            <div className="text-xs sm:text-sm font-bold text-foreground truncate">
              IDR {(item?.priceIdr ?? 0).toLocaleString('id-ID')}
            </div>
          </div>
          {canUseDew ? (
            <div className="space-y-0.5 text-right min-w-0">
              <div className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{t('Harga Dew')}</div>
              <div className="text-xs sm:text-sm font-bold text-cyan-400 flex items-center justify-end gap-1 truncate">
                <Droplet className="w-3.5 h-3.5 shrink-0" />
                <span>{item.priceDew ?? item.priceOrbs ?? 0} Dew</span>
              </div>
            </div>
          ) : (
            <div className="space-y-0.5 text-right min-w-0">
              <div className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{t('Metode')}</div>
              <div className="text-xs font-semibold text-amber-400 flex items-center justify-end gap-1 truncate">
                <span>💵</span>
                <span>{t('Hanya Uang Asli (IDR)')}</span>
              </div>
            </div>
          )}
        </div>

        {/* Actions - Responsive Grid: Zero Overflow on Mobile, Tablet & Desktop */}
        <div className="space-y-2.5">
          {ownedItemIds.has(item.id) ? (
            <Button
              size="sm"
              variant="default"
              disabled={isEquipping}
              onClick={() => onEquip(item)}
              className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-2 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
            >
              {isEquipping ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{t('Pasang ke Profil Anda')}</span>
            </Button>
          ) : (
            <div className="space-y-2">
              {/* Purchase Buttons */}
              <div className={cn("grid gap-2", canUseDew ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
                {canUseDew && (
                  <Button
                    size="sm"
                    variant="default"
                    disabled={isPurchasing || (balance.dew ?? balance.orbs ?? 0) < (item.priceDew ?? item.priceOrbs ?? 0)}
                    onClick={() => onPurchase(item, 'dew')}
                    className="w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-xs bg-primary hover:bg-primary/90 text-primary-foreground"
                  >
                    {isPurchasing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <Droplet className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t('Beli')} ({item.priceDew ?? item.priceOrbs ?? 0} Dew)</span>
                      </>
                    )}
                  </Button>
                )}

                <Button
                  size="sm"
                  variant={canUseDew ? "outline" : "default"}
                  disabled={isPurchasing}
                  onClick={() => onPurchase(item, 'idr')}
                  className={cn(
                    "w-full h-9 font-bold text-xs cursor-pointer flex items-center justify-center gap-1.5 shadow-xs",
                    !canUseDew && "bg-primary hover:bg-primary/90 text-primary-foreground"
                  )}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span className="truncate">{t('Beli')} IDR {(item?.priceIdr ?? 0).toLocaleString('id-ID')}</span>
                </Button>
              </div>

              {/* Secondary Actions: Wishlist, Edit, Delete */}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/50">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={(e) => onToggleWishlist(e, item)}
                  className={cn(
                    "h-8 px-2.5 text-xs font-medium cursor-pointer gap-1.5",
                    wishlistedItemIds.has(item.id) ? "text-pink-500 hover:text-pink-600 bg-pink-500/10" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Heart
                    className={cn(
                      'w-3.5 h-3.5',
                      wishlistedItemIds.has(item.id) && 'text-pink-500 fill-pink-500'
                    )}
                  />
                  <span>{wishlistedItemIds.has(item.id) ? t('Dalam Wishlist') : t('Wishlist')}</span>
                </Button>

                {currentUser?.email?.toLowerCase() === 'anticeil.official@gmail.com' && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEditProduct(item);
                      }}
                      className="h-8 px-2.5 text-xs font-semibold cursor-pointer text-muted-foreground hover:text-foreground gap-1"
                      title={t('Edit Item')}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('Edit')}</span>
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteProduct(e, item.id);
                        onClose();
                      }}
                      className="h-8 px-2.5 text-xs font-semibold cursor-pointer text-red-400 hover:text-white hover:bg-red-600 hover:border-red-600 border border-border/80 bg-background/80 shrink-0 transition-colors gap-1"
                      title={t('Hapus Item')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t('Hapus')}</span>
                    </Button>
                  </div>
                )}
              </div>

              {canUseDew && (balance.dew ?? balance.orbs ?? 0) < (item.priceDew ?? item.priceOrbs ?? 0) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 text-[11px] text-muted-foreground bg-cyan-950/20 p-2 sm:p-2.5 rounded-xl border border-cyan-500/30">
                  <span className="truncate">Saldo Dew belum cukup ({balance.dew ?? balance.orbs ?? 0} / {item.priceDew ?? item.priceOrbs ?? 0})</span>
                  <button
                    type="button"
                    onClick={() => onTopupDew(500)}
                    className="text-cyan-400 hover:underline font-bold cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    + Klaim 500 Dew
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </MediumDialog>
  );
}
