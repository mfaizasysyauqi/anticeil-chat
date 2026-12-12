import { Lock, Sparkles } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { ProfilePopupSkeleton } from '@/shared/ui/profile-popup-skeleton';
import type { ShopItem } from '@/features/shop/data/datasources/shop-api';
import { PROFILE_EFFECT_BG_MAP, getBuiltinBlenderMedia, getProfileFrameClassName } from '@/shared/contracts/profile/profile-constants';

interface ChangeProfileCosmeticTileProps {
  item: ShopItem;
  badgeType?: 'nectar' | 'lock';
  isEffect: boolean;
  selectedId: string;
  onSelect: (id: string) => void;
}

export function ChangeProfileCosmeticTile({
  item,
  badgeType,
  isEffect,
  selectedId,
  onSelect,
}: ChangeProfileCosmeticTileProps) {
  const isSelected = selectedId === item.id;
  const itemMediaUrl =
    item.animatedUrl ||
    item.gifUrl ||
    item.previewIcon ||
    getBuiltinBlenderMedia(item.id)?.apng ||
    null;
  const bgVisual = isEffect
    ? PROFILE_EFFECT_BG_MAP[item.id] || 'bg-gradient-to-br from-primary/20 to-card'
    : 'bg-muted/30';
  const frameBorder = !isEffect ? getProfileFrameClassName(item.id, 'border') || 'border-border' : 'border-border/70';

  return (
    <button
      key={item.id}
      type="button"
      onClick={() => onSelect(item.id)}
      title={item.name}
      className={cn(
        'relative aspect-square rounded-xl border-2 p-1.5 flex flex-col items-center justify-between transition-all cursor-pointer overflow-hidden',
        bgVisual,
        isSelected
          ? 'border-primary ring-2 ring-primary/30 bg-primary/10'
          : cn(frameBorder, 'hover:border-foreground/40'),
      )}
    >
      {badgeType === 'nectar' ? (
        <span className="self-end size-4 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center z-10">
          <Sparkles className="w-2.5 h-2.5 text-primary" />
        </span>
      ) : badgeType === 'lock' ? (
        <span className="self-end size-4 rounded-full bg-background/80 border border-border flex items-center justify-center z-10">
          <Lock className="w-2.5 h-2.5 text-muted-foreground" />
        </span>
      ) : (
        <span className="h-3" />
      )}

      <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-visible my-0.5">
        <div className="scale-[0.54] origin-center pointer-events-none">
          <ProfilePopupSkeleton
            size="xs"
            playMode="idle"
            effectId={isEffect ? item.id : undefined}
            effectImageUrl={isEffect ? itemMediaUrl : undefined}
            frameId={!isEffect ? item.id : undefined}
            frameImageUrl={!isEffect ? itemMediaUrl : undefined}
          />
        </div>
      </div>

      <span className="text-xss font-semibold text-foreground truncate w-full text-center z-10">
        {item.name}
      </span>
    </button>
  );
}
