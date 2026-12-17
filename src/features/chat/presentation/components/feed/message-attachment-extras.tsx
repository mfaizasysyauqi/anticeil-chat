import { Check, ExternalLink, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';

import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import type { ColonyAttachment } from '@/core/types';
import { cn } from '@/shared/utils/index';
import { withMediaThumbnail } from '@/shared/media/media-vault-keys';
import { formatPlanIdr, getPaidPlanById } from '@/shared/contracts/billing/plan-entitlements';

type Translate = (key: string, params?: Record<string, any>) => string;

export function TemplateAttachmentCard({ att, t }: { att: ColonyAttachment; t: Translate }) {
  const template = att.templateData;
  if (!template) return null;
  return (
    <Card className="p-3 max-w-md bg-sidebar border-border/80 rounded-lg shadow-xs hover:border-primary/50 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-primary/10 text-primary">
            <Layers className="size-4" />
          </div>
          <span className="text-xs font-semibold">{template.name}</span>
        </div>
        <Badge variant="outline" className="text-xss font-mono">
          {template.price || t('Free')}
        </Badge>
      </div>
      <p className="text-2xs text-muted-foreground mt-1.5 line-clamp-2">
        {template.description}
      </p>
      <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-border/40">
        <span className="text-xss text-muted-foreground">
          {t('{{count}} Langkah Alur', { count: template.pieceCount })}
        </span>
        <Button size="sm" variant="default" className="h-7 text-xs px-2.5" asChild>
          <Link to="/templates">
            {t('Gunakan Template')}
            <ExternalLink className="size-3 ml-1" />
          </Link>
        </Button>
      </div>
    </Card>
  );
}

export function StickerAttachment({ att }: { att: ColonyAttachment }) {
  return (
    <div className="my-1 inline-block select-none group/sticker" title={att.name}>
      <img
        src={withMediaThumbnail(att.url || '', 288)}
        alt={att.name}
        loading="lazy"
        decoding="async"
        className="size-36 object-contain drop-shadow-md hover:scale-105 transition-transform duration-200 cursor-pointer"
      />
    </div>
  );
}

export function GifAttachment({ att, t }: { att: ColonyAttachment; t: Translate }) {
  return (
    <div className="my-1.5 max-w-sm rounded-xl overflow-hidden border border-border shadow-lg bg-scrim/60">
      <img
        src={att.url}
        alt={att.name}
        className="max-h-72 w-full object-cover rounded-t-xl"
      />
      <div className="px-2.5 py-1 bg-popover flex items-center justify-between text-xss text-muted-foreground">
 <span className="font-bold text-primary label-caps">{t('GIF via Klipy')}</span>
        <span className="truncate max-w-[200px]">{att.name}</span>
      </div>
    </div>
  );
}

export interface GiftAttachmentCardProps {
  att: ColonyAttachment;
  messageId: string;
  claimed: boolean;
  onClaimed: (claimed: boolean) => void;
  currentUser?: { firstName?: string; name?: string } | null;
  t: Translate;
}

export function GiftAttachmentCard({
  att,
  messageId,
  claimed,
  onClaimed,
  currentUser,
  t,
}: GiftAttachmentCardProps) {
  const isRoyalGift = att.giftData?.tier === 'royal';
  const isNectarGift =
    att.giftData?.tier === 'nectar' || att.giftData?.tier === 'nitro' || !att.giftData?.tier;
  return (
    <div
      className={cn(
        'my-2 max-w-sm rounded-2xl shadow-2xl p-4 relative overflow-hidden border',
        isRoyalGift
          ? 'border-tier-royal/50 bg-gradient-to-b from-tier-royal/20 via-card to-popover'
          : 'border-primary/40 bg-gradient-to-b from-card to-popover',
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'size-12 rounded-2xl flex items-center justify-center shadow-lg text-2xl shrink-0',
            isRoyalGift
              ? 'bg-gradient-to-tr from-tier-royal to-tier-pollen text-tier-royal-foreground font-black'
              : 'bg-gradient-to-tr from-tier-nectar to-tier-nectar-end text-tier-nectar-foreground',
          )}
        >
          {isRoyalGift ? '👑' : '🎁'}
        </div>
        <div className="flex-1 min-w-0">
          <span
            className={cn(
 'text-xss font-black label-caps block',
              isRoyalGift ? 'text-tier-royal-text' : 'text-tier-nectar-text',
            )}
          >
            {t(isRoyalGift ? 'ROYAL GIFT!' : 'A WILD GIFT APPEARS!')}
          </span>
          <h4 className="text-xs font-black text-foreground italic tracking-wide">
            {att.name || (isRoyalGift ? t('Anticeil Royal Gift') : t('Anticeil Nectar Gift'))}
          </h4>
          <p className="text-xss text-muted-foreground truncate">
            {att.giftData?.price ||
              formatPlanIdr(
                getPaidPlanById(
                  isRoyalGift ? 'royal' : isNectarGift ? 'nectar' : 'pollen',
                ).monthlyPriceIdr,
              )}{' '}
            • {t('Hadiah Komunitas')}
          </p>
        </div>
      </div>
      <div className="mt-3 pt-2.5 border-t border-border/60 flex items-center justify-between">
        {claimed ? (
          <span className="text-2xs text-success-text font-bold flex items-center gap-1">
            <Check className="size-3.5" /> {t('Telah Diklaim')}
          </span>
        ) : (
          <span className="text-xss text-muted-foreground flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-success animate-pulse" /> {t('Siap diklaim')}
          </span>
        )}
        <button
          type="button"
          disabled={claimed}
          onClick={async () => {
            onClaimed(true);
            confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 } });
            toast.success(`🎉 ${t('Hadiah berhasil diklaim ke akun Anda!')}`);
            await messageApi.claimGift(
              messageId,
              currentUser?.firstName || currentUser?.name || 'User',
            );
          }}
          className={cn(
            'px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer',
            claimed
              ? 'bg-muted text-muted-foreground cursor-not-allowed'
              : isRoyalGift
              ? 'bg-gradient-to-r from-tier-royal to-tier-pollen hover:opacity-95 text-tier-royal-foreground font-black'
              : 'bg-success-solid hover:bg-success-solid/90 text-success-foreground',
          )}
        >
          {claimed ? t('Diklaim') : t('Klaim Hadiah')}
        </button>
      </div>
    </div>
  );
}
