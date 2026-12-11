import { UserPlus, Settings } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

interface SidebarChannelItemActionsProps {
  channel: ColonyChannel;
  isActiveCh: boolean;
  onOpenInvite: () => void;
  onOpenEditChannel: (channel: ColonyChannel) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SidebarChannelItemActions({
  channel,
  isActiveCh,
  onOpenInvite,
  onOpenEditChannel,
  t,
}: SidebarChannelItemActionsProps) {
  return (
    <div
      className={cn(
        'items-center gap-0.5 ml-auto shrink-0 transition-opacity',
        isActiveCh
          ? 'flex opacity-100'
          : 'flex md:hidden md:group-hover:flex opacity-75 hover:opacity-100 group-hover:opacity-100',
      )}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenInvite();
        }}
        title={t('Buat Undangan')}
        aria-label={t('Buat Undangan')}
        className="p-1 sm:p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted active:bg-muted/80 transition-colors"
      >
        <UserPlus className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenEditChannel(channel);
        }}
        title={t('Pengaturan Channel')}
        aria-label={t('Pengaturan Channel')}
        className="p-1 sm:p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted active:bg-muted/80 transition-colors"
      >
        <Settings className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

interface SidebarChannelActivityBadgeProps {
  channel: ColonyChannel;
  activeCallChannelId: string | null;
  selectedActivityAppId?: string | null;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SidebarChannelActivityBadge({
  channel,
  activeCallChannelId,
  selectedActivityAppId,
  t,
}: SidebarChannelActivityBadgeProps) {
  if (
    activeCallChannelId === channel.id &&
    (selectedActivityAppId === 'watch-together' || selectedActivityAppId === 'youtube')
  ) {
    return (
      <div
        className="w-5 h-3.5 bg-qr-bg rounded flex items-center justify-center shrink-0 shadow-xs border border-border"
        title={t('Watch Together Aktif')}
      >
        <svg className="w-3.5 h-2.5" viewBox="0 0 24 24" fill="none">
          <path
            d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z"
            fill="var(--brand-youtube)"
          />
          <polygon fill="var(--qr-bg)" points="9.545,15.568 15.818,12 9.545,8.432" />
        </svg>
      </div>
    );
  }
  return null;
}
