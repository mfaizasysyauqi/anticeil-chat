import { Volume2, Lock, Radio } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { toast } from 'sonner';
import { COLONY_LIMITS } from '@/core/types/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { SidebarChannelItemActions } from '@/features/channels/presentation/components/sidebar/sidebar-channel-item-actions';

interface SidebarChannelVoiceItemProps {
  channel: ColonyChannel;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  activeCallCounts?: Record<string, number>;
  onItemClick?: () => void;
  onOpenInvite: () => void;
  onOpenEditChannel: (channel: ColonyChannel) => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SidebarChannelVoiceItem({
  channel: ch,
  activeChannelId,
  setActiveChannelId,
  activeCallChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  activeCallCounts = {},
  onItemClick,
  onOpenInvite,
  onOpenEditChannel,
  currentUser,
  requireAuth,
  t,
}: SidebarChannelVoiceItemProps) {
  const isActiveCh = activeChannelId === ch.id;
  const callCount = activeCallCounts[ch.id] || 0;
  const isLimitSet = typeof ch.userLimit === 'number' && ch.userLimit > 0;
  const effectiveLimit = isLimitSet
    ? Math.min(ch.userLimit!, COLONY_LIMITS.MAX_VOICE_USERS)
    : COLONY_LIMITS.MAX_VOICE_USERS;
  const isFull = callCount >= effectiveLimit;

  const handleVoiceClick = () => {
    if (isFull && activeCallChannelId !== ch.id) {
      toast.error(
        t('Saluran suara ini sudah penuh ({{current}}/{{limit}})', {
          current: callCount,
          limit: effectiveLimit,
        }),
      );
      return;
    }

    if (!currentUser && requireAuth) {
      requireAuth(
        () => {
          setActiveChannelId(ch.id);
          setActiveCallChannelId(ch.id);
          setIsCallPiP(false);
          onItemClick?.();
        },
        t('Gabung Panggilan Suara'),
        t('Masuk ke Anticeil untuk bergabung ke saluran suara atau panggilan.'),
      );
      return;
    }
    setActiveChannelId(ch.id);
    setActiveCallChannelId(ch.id);
    setIsCallPiP(false);
    onItemClick?.();
  };

  return (
    <div key={ch.id} className="space-y-0.5">
      <div
        onClick={handleVoiceClick}
        className={cn(
          'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all text-left group cursor-pointer relative',
          isActiveCh
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : isFull
            ? 'text-muted-foreground/60 hover:bg-sidebar-accent/50 hover:text-muted-foreground'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <Volume2
          className={cn(
            'w-4 h-4 shrink-0 transition-colors',
            isActiveCh
              ? 'text-primary'
              : isFull
              ? 'text-muted-foreground/40'
              : 'text-muted-foreground/70 group-hover:text-foreground',
          )}
        />
        <span className="truncate flex-1">{ch.name}</span>
        {ch.isPrivate && (
          <span title={t('Private Channel')}>
            <Lock className="w-3 h-3 text-muted-foreground/60 shrink-0" />
          </span>
        )}

        {/* User Limit & Active Call Badge (Discord 1:1 Parity) */}
        {isLimitSet ? (
          <span
            className={cn(
              'px-1.5 py-0.5 rounded text-xss font-bold flex items-center gap-1 shrink-0 font-mono transition-colors',
              isFull
                ? 'bg-destructive/15 text-destructive-text border border-destructive/30'
                : callCount > 0
                ? 'bg-success/20 text-success-text border border-success/30'
                : 'bg-muted text-muted-foreground/70 border border-border/40',
            )}
            title={isFull ? t('Saluran suara penuh') : t('Kapasitas peserta saluran suara')}
          >
            {isFull ? (
              <Lock className="w-2.5 h-2.5 text-destructive-text" />
            ) : callCount > 0 ? (
              <Radio className="w-2.5 h-2.5 animate-pulse" />
            ) : null}
            <span>
              {callCount}/{effectiveLimit}
            </span>
          </span>
        ) : callCount > 0 ? (
          <span className="px-1.5 py-0.5 rounded text-xss font-bold bg-success/20 text-success-text flex items-center gap-1 shrink-0 animate-pulse">
            <Radio className="w-2.5 h-2.5" />
            {callCount}
          </span>
        ) : null}

        <SidebarChannelItemActions
          channel={ch}
          isActiveCh={isActiveCh}
          onOpenInvite={onOpenInvite}
          onOpenEditChannel={onOpenEditChannel}
          t={t}
        />
      </div>
    </div>
  );
}
