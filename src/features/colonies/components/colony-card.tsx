import React from 'react';
import { Users, Plus, ArrowRight, ShieldCheck, Loader2, Crown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ColonyIcon } from './colony-icon';
import type { Colony } from '@/chat/chat-types';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';

export interface ColonyCardProps {
  colony: Colony;
  isJoined?: boolean;
  onJoin?: (colony: Colony) => void;
  onOpen?: (colonyId: string) => void;
  isJoining?: boolean;
  className?: string;
}

export function ColonyCard({
  colony,
  isJoined = false,
  onJoin,
  onOpen,
  isJoining = false,
  className,
}: ColonyCardProps) {
  const { t } = useTranslation();

  const handleCardClick = () => {
    if (isJoined && onOpen) {
      onOpen(colony.id);
    } else if (!isJoined && onJoin) {
      onJoin(colony);
    }
  };

  const hasBanner = Boolean(colony.serverBannerUrl);

  return (
    <Card
      onClick={handleCardClick}
      className={cn(
        'relative overflow-hidden p-4 rounded-xl border border-border/80 bg-card hover:border-sidebar-primary/50 transition-all flex flex-col justify-between gap-3.5 shadow-xs group hover:shadow-md cursor-pointer',
        hasBanner && 'border-white/15',
        className
      )}
    >
      {hasBanner && colony.serverBannerUrl && (
        <>
          <img
            src={colony.serverBannerUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/75 to-black/60 backdrop-blur-[1px] pointer-events-none" />
        </>
      )}

      <div className="relative z-10 space-y-3">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'size-12 rounded-lg border flex items-center justify-center shrink-0 overflow-hidden shadow-xs group-hover:scale-105 transition-transform',
              hasBanner ? 'bg-black/45 border-white/20 backdrop-blur-sm' : 'bg-secondary/60 border-border',
            )}
          >
            <ColonyIcon hub={colony} />
          </div>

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
              {colony.verified && (
                <span title={t('Terverifikasi')}>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </span>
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
