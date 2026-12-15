import { RotateCcw } from 'lucide-react';
import { AnticeilAvatarMannequin } from '@/shared/ui/anticeil-avatar-mannequin';
import { useImageContrastTone } from '@/shared/hooks/use-image-contrast-tone';
import { NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import { BadgeArtwork, resolveShopBadgeArtworkId } from '@/shared/ui/badges/badge-artwork';
import { ShopItemCoverPreview } from '@/features/shop/presentation/components/shop-item-cover-preview';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ShopItem } from '@/shared/api/shop/shop-api';
import { ShopItemProfilePreview } from '@/features/shop/presentation/components/shop-item-profile-preview';
import { PROFILE_CARD_LAYOUT } from '@/shared/contracts/profile/profile-layout';

const PROFILE_PREVIEW_PANE_MIN_HEIGHT_PX =
  PROFILE_CARD_LAYOUT.TEMPLATE_HEIGHT_PX *
    (PROFILE_CARD_LAYOUT.TEMPLATE_WIDTHS_PX.md / PROFILE_CARD_LAYOUT.TEMPLATE_WIDTH_PX) *
    1.2 +
  24;

export interface ShopItemPreviewProps {
  item: ShopItem;
  currentUser?: any;
  replayCount: number;
  onReplay: () => void;
}

export function ShopItemPreview({
  item,
  currentUser,
  replayCount,
  onReplay,
}: ShopItemPreviewProps) {
  const { t } = useTranslation();
  const primaryMedia = item.animatedUrl || item.gifUrl || item.previewIcon;
  const webpMedia = item.webpUrl;
  const staticMedia = item.staticFrameSrc || item.staticImageUrl;
  const playTriggerKey = `${item.id}-${replayCount}`;
  const nameplateTone = useImageContrastTone(
    item.category === 'nameplate' ? staticMedia || webpMedia || primaryMedia : null,
  );
  const nameplateTextClass =
    nameplateTone === 'dark'
      ? 'text-white'
      : nameplateTone === 'light'
        ? 'text-neutral-950'
        : 'text-foreground';
  const isProfilePreview =
    item.category === 'profile_effect' || item.category === 'profile_frame';

  return (
    <div
      className={cn(
        'relative bg-muted/30 flex items-center justify-center p-4 sm:p-5 border-b border-border/60 overflow-hidden shrink-0',
        isProfilePreview ? 'py-4 sm:py-5' : 'h-36 sm:h-44',
      )}
      style={isProfilePreview ? { minHeight: PROFILE_PREVIEW_PANE_MIN_HEIGHT_PX } : undefined}
    >
      {(primaryMedia || webpMedia) && item.category !== 'profile_badge' && (
        <button
          type="button"
          onClick={onReplay}
          className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1 text-xss font-semibold px-2 py-1 rounded-full bg-background/80 hover:bg-background border border-border/70 text-foreground backdrop-blur-xs shadow-xs cursor-pointer transition-colors"
          title={t('Putar ulang efek')}
        >
          <RotateCcw className="size-3 text-primary" />
          <span>{t('Putar Efek')}</span>
        </button>
      )}

      {item.category === 'avatar_decoration' ? (
        <AnticeilAvatarMannequin
          size="xl"
          avatarUrl={currentUser?.avatar}
          decorationId={item.id}
          decorationImageUrl={primaryMedia}
          decorationWebpUrl={webpMedia}
          decorationStaticUrl={staticMedia}
          preferWebp={false}
          playMode="always-once"
          playTrigger={playTriggerKey}
        />
      ) : item.category === 'animated_avatar' ? (
        <AnticeilAvatarMannequin
          size="xl"
          avatarUrl={primaryMedia || currentUser?.avatar}
          avatarWebpUrl={webpMedia}
          avatarStaticUrl={staticMedia}
          preferWebp={false}
          playMode="always-once"
          playTrigger={playTriggerKey}
        />
      ) : item.category === 'nameplate' ? (
        <NameplateRowPreview
          nameplateId={item.id}
          imageUrl={primaryMedia}
          webpUrl={webpMedia}
          staticUrl={staticMedia}
          preferWebp={false}
          playMode="always-once"
          playTrigger={playTriggerKey}
          displayName={currentUser?.name}
          userId={currentUser?.id}
          avatarUrl={currentUser?.avatar}
          textClassName={nameplateTextClass}
          className="z-10 border border-border/80 bg-card shadow-2xl select-none"
        />
      ) : item.category === 'profile_effect' || item.category === 'profile_frame' ? (
        <ShopItemProfilePreview
          item={item}
          playTriggerKey={playTriggerKey}
          primaryMedia={primaryMedia}
          webpMedia={webpMedia}
          staticMedia={staticMedia}
          userName={currentUser?.name || 'Anticeil Official'}
          userAvatarUrl={currentUser?.avatar || currentUser?.imageUrl || null}
        />
      ) : item.category === 'profile_badge' ? (
        <div className="relative flex flex-col items-center justify-center gap-2 z-10">
          <div className="relative flex items-center justify-center">
            <div className="absolute size-24 rounded-full bg-accent-purple/25 blur-2xl pointer-events-none" />
            <BadgeArtwork badgeId={resolveShopBadgeArtworkId(item.id)} size="hero" />
          </div>
          <span className="text-xss font-bold label-caps text-muted-foreground">
            {t('Profile Badge')}
          </span>
        </div>
      ) : (
        <ShopItemCoverPreview
          imageUrl={primaryMedia}
          webpUrl={webpMedia}
          staticUrl={staticMedia}
          videoUrl={item.videoUrl}
          preferWebp={false}
          playMode="always-once"
          playTrigger={playTriggerKey}
          alt={item.name}
          loading="eager"
          title={t(item.name)}
          subtitle={t('Overlay animasi latar profil')}
          mediaClassName="opacity-85 pointer-events-none select-none"
          className="absolute inset-0 size-full"
        />
      )}
    </div>
  );
}
