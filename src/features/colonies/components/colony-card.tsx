import React, { useState } from 'react';
import { Users, Plus, ArrowRight, Loader2, Crown, Pin, Heart, BellOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SmartGifImage } from '@/components/ui/smart-gif-image';
import { isAnimatedGifUrl } from '@/lib/upload';
import { ChatItemContextMenu } from '@/components/ui/chat-item-context-menu';
import {
  DEFAULT_CHAT_PREFS,
  isItemMuted,
  type ChatPrefs,
  type ChatPrefsAction,
  type MuteDuration,
} from '@/features/chat/api/chat-prefs-api';
import { ColonyIcon } from './colony-icon';
import type { Colony } from '@/chat/chat-types';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';

export interface ColonyCardProps {
  colony: Colony;
  isJoined?: boolean;
  isPinned?: boolean;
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
        'relative overflow-hidden p-4 rounded-xl border border-border/80 bg-card hover:border-sidebar-primary/50 transition-all flex flex-col justify-between gap-3.5 shadow-xs group hover:shadow-md cursor-pointer',
        hasBanner && 'border-white/15',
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
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/75 to-black/60 backdrop-blur-[1px] pointer-events-none" />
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
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/45 to-black/25 pointer-events-none" />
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
                    ? 'text-white drop-shadow-sm group-hover:text-primary-foreground'
                    : 'text-foreground group-hover:text-sidebar-primary',
                )}
              >
                {colony.name}
              </h3>
              {colony.tier === 'royal' && (
                <span
                  title={t('Colony Enterprise Tier Royal')}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0"
                >
                  <Crown className="w-2.5 h-2.5 fill-amber-400" />
                  ROYAL
                </span>
              )}
              {isJoined && isPinned && <Pin className="w-3 h-3 text-primary shrink-0 rotate-45" />}
              {isJoined && isFavourite && <Heart className="w-3 h-3 text-pink-500 fill-pink-500 shrink-0" />}
              {isJoined && isMuted && <BellOff className="w-3 h-3 text-muted-foreground shrink-0" />}
              {isJoined && isUnread && (
                <span className="size-2 rounded-full bg-emerald-500 shrink-0" title={t('Belum dibaca')} />
              )}
            </div>
            <p
              className={cn(
                'text-[11px] line-clamp-2 mt-0.5 leading-relaxed',
                hasBanner ? 'text-zinc-200/90 drop-shadow-xs' : 'text-muted-foreground',
              )}
            >
              {colony.description || t('Komunitas Anticeil untuk kolaborasi dan obrolan.')}
            </p>
          </div>

          <div
            className={cn(
              'size-12 rounded-[14px] border flex items-center justify-center shrink-0 overflow-hidden shadow-xs group-hover:scale-105 transition-transform',
              hasBanner ? 'bg-black/45 border-white/20 backdrop-blur-sm' : 'bg-secondary/60 border-border',
            )}
          >
            <ColonyIcon hub={colony} className="rounded-none" />
          </div>
        </div>

        {/* Tags row */}
        {colony.tags && colony.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {(colony.tags || []).slice(0, 3).map((tag, idx) => (
              <span
                key={idx}
                className={cn(
                  'text-[10px] px-2 py-0.5 rounded-md font-mono',
                  hasBanner
                    ? 'bg-black/50 text-zinc-200 border border-white/10 backdrop-blur-xs'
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
          hasBanner ? 'border-white/15' : 'border-border/50',
        )}
      >
        <div
          className={cn(
            'text-[10px] flex items-center gap-2 font-medium',
            hasBanner ? 'text-zinc-200' : 'text-muted-foreground',
          )}
        >
          <span className="flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            <span>{typeof colony.onlineCount === 'number' ? colony.onlineCount : (typeof colony.membersCount === 'number' ? Math.max(1, colony.membersCount) : 1)}</span>
          </span>
          <span>•</span>
          <span className="flex items-center gap-1">
            <Users className={cn('w-3 h-3', hasBanner ? 'text-zinc-300' : 'text-muted-foreground')} />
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
              <ArrowRight className="w-3 h-3" />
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
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Plus className="w-3 h-3 stroke-[2.5]" />
            )}
            <span>{t('Gabung')}</span>
          </Button>
        )}
      </div>
    </Card>
  );
}
