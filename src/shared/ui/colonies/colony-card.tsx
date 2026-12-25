import { useState } from 'react';
import { Users, Plus, ArrowRight, Loader2, Crown, Pin, Heart, BellOff } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CountBadge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { SmartGifImage } from '@/shared/ui/smart-gif-image';
import { isAnimatedGifUrl } from '@/shared/utils/upload';
import { ChatItemContextMenu } from '@/shared/ui/chat-item-context-menu';
import {
  DEFAULT_CHAT_PREFS,
  isItemMuted,
  type ChatPrefs,
  type ChatPrefsAction,
  type MuteDuration,
} from '@/shared/hooks/chat-prefs-api';
import { ColonyIcon } from '@/shared/ui/colony-icon';
import type { Colony } from '@/core/types';
import { cn } from '@/shared/utils';
import { formatUnreadBadge } from '@/shared/utils/rail-utils';
import { useTranslation } from '@/core/i18n';

export interface ColonyCardProps {
  colony: Colony;
  isJoined?: boolean;
  isPinned?: boolean;
  unreadCount?: number | string;
  prefs?: ChatPrefs;
  onJoin?: (colony: Colony) => void;
  onOpen?: (colonyId: string) => void;
  onPrefsAction?: (targetId: string, action: ChatPrefsAction, duration?: MuteDuration) => void;
  onTogglePin?: (colonyId: string) => void;
  onToggleListItem?: (listId: string, targetId: string) => void;
  onOpenNewList?: (targetId: string) => void;
  onLeaveColony?: (colony: Colony) => void;
  isJoining?: boolean;
  className?: string;
}

export function ColonyCard({
  colony,
  isJoined = false,
  isPinned = false,
  unreadCount,
  prefs = DEFAULT_CHAT_PREFS,
  onJoin,
  onOpen,
  onPrefsAction,
  onTogglePin,
  onToggleListItem,
  onOpenNewList,
  onLeaveColony,
  isJoining = false,
  className,
}: ColonyCardProps) {
  const { t } = useTranslation();
  const [isCardHovered, setIsCardHovered] = useState(false);
  const isMuted = Boolean(isItemMuted(prefs, colony.id));
  const isFavourite = prefs.favouriteIds.includes(colony.id);
  const isUnread = prefs.unreadIds.includes(colony.id);
  const unreadBadge = isJoined ? formatUnreadBadge(unreadCount ?? colony.unreadCount) : null;

  const handleCardClick = () => {
    if (isJoined && onOpen) {
      onOpen(colony.id);
    } else if (!isJoined && onJoin) {
      onJoin(colony);
    }
  };

  const boostTier = colony.boostTier || 0;
  const cardBanner = boostTier >= 1 ? colony.bannerUrl : undefined;
  const hasBannerImage = Boolean(cardBanner);
  const isBannerGifLocked = hasBannerImage && isAnimatedGifUrl(cardBanner) && boostTier < 2;
  const hasBannerGradient = !hasBannerImage && Boolean(colony.color && colony.color.includes('from-'));
  const hasBannerHex = !hasBannerImage && Boolean(colony.color && (colony.color.startsWith('#') || colony.color.startsWith('rgb')));
  const hasBanner = hasBannerImage || hasBannerGradient || hasBannerHex;

  return (
    <Card
      onClick={handleCardClick}
      onMouseEnter={() => setIsCardHovered(true)}
      onMouseLeave={() => setIsCardHovered(false)}
      onFocus={() => setIsCardHovered(true)}
      onBlur={() => setIsCardHovered(false)}
      className={cn(
        'relative w-full overflow-hidden p-4 rounded-panel border border-border/80 bg-card hover:border-sidebar-primary/50 transition-all flex flex-col justify-between gap-3.5 shadow-xs group hover:shadow-md cursor-pointer',
        hasBanner && 'border-scrim-border',
        className
      )}
    >
      {hasBannerImage && cardBanner && (
        <>
          <SmartGifImage
            src={cardBanner}
            alt=""
            interactive
            active={isCardHovered}
            disabledAnimation={isBannerGifLocked}
            badgeClassName="absolute bottom-2 right-2"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/85 to-scrim/65 backdrop-blur-[1px] pointer-events-none" />
        </>
      )}
      {(hasBannerGradient || hasBannerHex) && (
        <>
          <div
            className={cn(
              'absolute inset-0 pointer-events-none transition-opacity',
              hasBannerGradient && cn('bg-gradient-to-br', colony.color),
            )}
            style={hasBannerHex ? { backgroundColor: colony.color } : undefined}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/65 to-scrim/35 pointer-events-none" />
        </>
      )}

      <div className="relative z-10 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3
                className={cn(
                  'text-xs font-bold truncate transition-colors',
                  hasBanner
                    ? 'text-scrim-foreground drop-shadow-sm group-hover:text-primary-foreground'
                    : 'text-foreground group-hover:text-sidebar-primary',
                )}
              >
                {colony.name}
              </h3>
              {colony.tier === 'royal' && (
                <span
                  title={t('Colony Enterprise Tier Royal')}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-3xs font-bold bg-warning/20 text-warning-text border border-warning/30 shrink-0"
                >
                  <Crown className="size-2.5 fill-warning" />
                  ROYAL
                </span>
              )}
              {isJoined && isPinned && <Pin className="size-3 text-primary shrink-0 rotate-45" />}
              {isJoined && isFavourite && <Heart className="size-3 text-accent-pink-text fill-accent-pink shrink-0" />}
              {isJoined && isMuted && <BellOff className="size-3 text-muted-foreground shrink-0" />}
              {isJoined && isUnread && (
                <span className="size-2 rounded-full bg-success shrink-0" title={t('Belum dibaca')} />
              )}
            </div>
            <p
              className={cn(
                'text-2xs line-clamp-2 mt-0.5 leading-relaxed',
                hasBanner ? 'text-scrim-muted drop-shadow-xs' : 'text-muted-foreground',
              )}
            >
              {colony.description
                ? (colony.description === 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.'
                    ? t('Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.')
                    : colony.description)
                : t('Komunitas Anticeil untuk kolaborasi dan obrolan.')}
            </p>
          </div>

          <div className="relative shrink-0">
            <div
              className={cn(
                'size-12 rounded-panel border flex items-center justify-center overflow-hidden shadow-xs group-hover:scale-105 transition-transform',
                hasBanner ? 'bg-scrim/70 border-scrim-border backdrop-blur-sm' : 'bg-secondary/60 border-border',
              )}
            >
              <ColonyIcon hub={colony} className="rounded-none" />
            </div>
            <CountBadge count={unreadBadge} placement="corner" />
          </div>
        </div>

        {/* Tags row */}
        {colony.tags && colony.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {(colony.tags || []).slice(0, 3).map((tag, idx) => (
              <span
                key={idx}
                className={cn(
                  'text-xss px-2 py-0.5 rounded-md font-mono',
                  hasBanner
                    ? 'bg-scrim/75 text-scrim-muted border border-scrim-border backdrop-blur-xs'
                    : 'bg-secondary text-muted-foreground',
                )}
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div
        className={cn(
          'relative z-10 pt-3 border-t flex items-center justify-between',
          hasBanner ? 'border-scrim-border' : 'border-border/50',
        )}
      >
        <div
          className={cn(
            'text-xss flex items-center gap-2 font-medium',
            hasBanner ? 'text-scrim-muted' : 'text-muted-foreground',
          )}
        >
          <span className="flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-success" />
            <span>{typeof colony.onlineCount === 'number' ? colony.onlineCount : (typeof colony.membersCount === 'number' ? Math.max(1, colony.membersCount) : 1)}</span>
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Users className={cn('size-3', hasBanner ? 'text-scrim-muted' : 'text-muted-foreground')} />
            <span>{typeof colony.membersCount === 'number' ? colony.membersCount : 1}</span>
          </span>
        </div>

        {isJoined ? (
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                onOpen?.(colony.id);
              }}
              className="h-7 px-3 text-xs font-bold gap-1 cursor-pointer rounded-lg shadow-xs"
            >
              <span>{t('Buka Colony')}</span>
              <ArrowRight className="size-3" />
            </Button>
            {onPrefsAction && (
              <ChatItemContextMenu
                targetId={colony.id}
                kind="colony"
                prefs={prefs}
                isPinned={isPinned}
                onAction={onPrefsAction}
                onTogglePin={onTogglePin ? () => onTogglePin(colony.id) : undefined}
                onToggleListItem={(listId, id) => onToggleListItem?.(listId, id)}
                onOpenNewList={(id) => onOpenNewList?.(id)}
                onRemoveOrExit={onLeaveColony ? () => onLeaveColony(colony) : undefined}
                triggerClassName="size-7 rounded-lg bg-secondary/80 hover:bg-secondary"
              />
            )}
          </div>
        ) : (
          <Button
            size="sm"
            variant="teal"
            disabled={isJoining}
            onClick={(e) => {
              e.stopPropagation();
              onJoin?.(colony);
            }}
            className="h-7 px-3 text-xs font-bold gap-1 cursor-pointer rounded-lg shadow-xs"
          >
            {isJoining ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Plus className="size-3 stroke-[2.5]" />
            )}
            <span>{t('Gabung')}</span>
          </Button>
        )}
      </div>
    </Card>
  );
}
