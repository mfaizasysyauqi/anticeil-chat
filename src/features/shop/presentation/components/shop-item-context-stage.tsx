import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import { BadgeArtwork, resolveShopBadgeArtworkId } from '@/shared/ui/badges/badge-artwork';
import { ShopItemProfilePreview } from '@/features/shop/presentation/components/shop-item-profile-preview';
import { ShopItemCoverPreview } from '@/features/shop/presentation/components/shop-item-cover-preview';
import { useImageContrastTone } from '@/shared/hooks/use-image-contrast-tone';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { cn } from '@/shared/utils/index';

export interface ShopItemContextStageProps {
  item: ShopItem;
  currentUser?: any;
  playTriggerKey: string;
}

const MOCK_MEMBERS = [
  { name: 'Raka', role: 'online' },
  { name: 'Sora', role: 'admin' },
  { name: 'Nadia', role: 'online' },
] as const;

export function ShopItemContextStage({
  item,
  currentUser,
  playTriggerKey,
}: ShopItemContextStageProps) {
  const { t } = useTranslation();
  const primaryMedia = item.animatedUrl || item.gifUrl || item.previewIcon;
  const webpMedia = item.webpUrl;
  const staticMedia = item.staticFrameSrc || item.staticImageUrl;

  const userName = currentUser?.name || t('Anticeil Official');
  const userHandle = currentUser?.username || 'anticeil';
  const userAvatar = currentUser?.avatar || currentUser?.imageUrl || null;

  const nameplateTone = useImageContrastTone(
    item.category === 'nameplate' ? staticMedia || webpMedia || primaryMedia : null,
  );
  const nameplateTextClass =
    nameplateTone === 'dark'
      ? 'text-white'
      : nameplateTone === 'light'
        ? 'text-neutral-950'
        : 'text-foreground';

  if (item.category === 'avatar_decoration' || item.category === 'animated_avatar') {
    const isAnimatedAvatar = item.category === 'animated_avatar';
    return (
      <div className="relative flex flex-col items-center justify-center w-full max-w-[320px] py-4 select-none">
        {/* Mini Profile Card */}
        <div className="w-[244px] rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
          <div className="h-16 bg-gradient-to-br from-primary/25 via-muted/60 to-card" />
          <div className="px-4 pb-10 relative">
            <div className="-mt-9 mb-2 w-fit rounded-full bg-card p-1">
              <AnticeilAvatarMannequin
                size="lg"
                avatarUrl={isAnimatedAvatar ? primaryMedia || userAvatar : userAvatar}
                avatarWebpUrl={isAnimatedAvatar ? webpMedia : undefined}
                avatarStaticUrl={isAnimatedAvatar ? staticMedia : undefined}
                decorationId={!isAnimatedAvatar ? item.id : undefined}
                decorationImageUrl={!isAnimatedAvatar ? primaryMedia : undefined}
                decorationWebpUrl={!isAnimatedAvatar ? webpMedia : undefined}
                decorationStaticUrl={!isAnimatedAvatar ? staticMedia : undefined}
                preferWebp={false}
                playMode="always-once"
                playTrigger={playTriggerKey}
              />
            </div>
            <p className="text-sm font-bold text-foreground truncate">{userName}</p>
            <p className="text-xss text-muted-foreground truncate">@{userHandle}</p>
          </div>
        </div>

        {/* Overlapping Chat Bubble Preview */}
        <div className="-mt-7 ml-8 w-[264px] rounded-xl border border-border bg-background/95 backdrop-blur-md shadow-2xl p-3 space-y-2.5 z-10">
          <div className="flex items-start gap-2.5">
            <AnticeilAvatarMannequin
              size="sm"
              avatarUrl={isAnimatedAvatar ? primaryMedia || userAvatar : userAvatar}
              avatarWebpUrl={isAnimatedAvatar ? webpMedia : undefined}
              avatarStaticUrl={isAnimatedAvatar ? staticMedia : undefined}
              decorationId={!isAnimatedAvatar ? item.id : undefined}
              decorationImageUrl={!isAnimatedAvatar ? primaryMedia : undefined}
              decorationWebpUrl={!isAnimatedAvatar ? webpMedia : undefined}
              decorationStaticUrl={!isAnimatedAvatar ? staticMedia : undefined}
              preferWebp={false}
              playMode="always-once"
              playTrigger={playTriggerKey}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-1.5">
                <span className="text-xs font-bold text-foreground truncate">{userName}</span>
                <span className="text-3xs text-muted-foreground shrink-0">21:25</span>
              </div>
              <p className="text-xs text-muted-foreground leading-snug mt-0.5">
                {t('Lihat dekorasi baruku!')}
              </p>
            </div>
          </div>
          <div className="h-7 rounded-lg bg-muted/60 border border-border/60 px-2.5 flex items-center justify-between text-3xs text-muted-foreground/70">
            <span>{t('Kirim pesan...')}</span>
          </div>
        </div>
      </div>
    );
  }

  if (item.category === 'nameplate') {
    return (
      <div className="w-full max-w-[300px] rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-2xl p-3.5 space-y-3 select-none">
        <div className="space-y-1.5">
          <p className="text-3xs font-bold label-caps text-muted-foreground px-1">
            {t('Admin')} — 1
          </p>
          <div className="flex items-center gap-2.5 px-2 py-1 rounded-lg">
            <div className="size-7 rounded-full bg-primary/20 border border-border flex items-center justify-center text-xss font-bold text-primary shrink-0">
              {MOCK_MEMBERS[1].name[0]}
            </div>
            <span className="text-xs font-semibold text-foreground/80">{MOCK_MEMBERS[1].name}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-3xs font-bold label-caps text-muted-foreground px-1">
            {t('Online')} — 3
          </p>
          <NameplateRowPreview
            nameplateId={item.id}
            imageUrl={primaryMedia}
            webpUrl={webpMedia}
            staticUrl={staticMedia}
            preferWebp={false}
            playMode="always-once"
            playTrigger={playTriggerKey}
            displayName={userName}
            userId={currentUser?.id}
            avatarUrl={userAvatar}
            textClassName={nameplateTextClass}
            className="border border-border/70 bg-card shadow-md"
          />
          {MOCK_MEMBERS.filter((m) => m.role === 'online').map((member) => (
            <div key={member.name} className="flex items-center gap-2.5 px-2 py-1 rounded-lg opacity-75">
              <div className="size-7 rounded-full bg-muted border border-border flex items-center justify-center text-xss font-bold text-muted-foreground shrink-0">
                {member.name[0]}
              </div>
              <span className="text-xs font-medium text-muted-foreground">{member.name}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (item.category === 'profile_effect' || item.category === 'profile_frame') {
    return (
      <div className="relative flex items-center justify-center py-4">
        <ShopItemProfilePreview
          item={item}
          playTriggerKey={playTriggerKey}
          primaryMedia={primaryMedia}
          webpMedia={webpMedia}
          staticMedia={staticMedia}
          userName={userName}
          userAvatarUrl={userAvatar}
        />
      </div>
    );
  }

  if (item.category === 'profile_badge') {
    return (
      <div className="relative flex flex-col items-center justify-center gap-3 py-6">
        <div className="absolute size-36 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
        <BadgeArtwork badgeId={resolveShopBadgeArtworkId(item.id)} size="hero" />
        <span className="text-xs font-semibold text-muted-foreground">
          {t('Lencana Profil Eksklusif')}
        </span>
      </div>
    );
  }

  if (item.category === 'profile_banner') {
    const bannerUrl = (item as any).bannerUrl || primaryMedia;
    return (
      <div className="w-full max-w-[320px] rounded-2xl overflow-hidden border border-border bg-card shadow-2xl">
        <ShopItemCoverPreview
          imageUrl={bannerUrl}
          webpUrl={webpMedia}
          staticUrl={staticMedia}
          alt={item.name}
          playMode="always-once"
          active
          playTrigger={playTriggerKey}
          className="h-32"
        />
        <div className="p-4 flex items-center gap-3">
          <ProfilePopupSkeleton size="xs" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground truncate">{userName}</p>
            <p className="text-xss text-muted-foreground">@{userHandle}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('relative flex items-center justify-center py-4')}>
      <AnticeilAvatarMannequin
        size="xl"
        avatarUrl={userAvatar}
        decorationImageUrl={primaryMedia}
        decorationWebpUrl={webpMedia}
        decorationStaticUrl={staticMedia}
        preferWebp={false}
        playMode="always-once"
        playTrigger={playTriggerKey}
      />
    </div>
  );
}
