import { Volume2, MessagesSquare, Columns3, Hash, Megaphone, Podcast, Lock } from 'lucide-react';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { cn } from '@/shared/utils/index';
import { GroupDmAvatar } from '@/features/colonies/components/colony-icon';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

type ChannelHeaderTitleProps = {
  activeChannel: ColonyChannel | null;
  channelDisplayName?: string;
  isDmMode: boolean;
  onOpenEditChannel?: (channel: ColonyChannel) => void;
  onOpenMobileChannels: () => void;
  t: (key: string, params?: Record<string, any>) => string;
};

export function ChannelHeaderTitle({
  activeChannel,
  channelDisplayName,
  isDmMode,
  onOpenEditChannel,
  onOpenMobileChannels,
  t,
}: ChannelHeaderTitleProps) {
  return (
    <div className="flex items-center gap-2 min-w-0 flex-1 mr-2 overflow-hidden">
      {/* Responsive Sidebar Nav Toggle (Burger on Mobile/Tablet, PanelLeftOpen on Desktop when collapsed) */}
      <SidebarNavToggle onClick={onOpenMobileChannels} />

      {activeChannel?.isGroupDm || activeChannel?.id?.startsWith('gdm-') ? (
        <GroupDmAvatar
          name={activeChannel.name}
          imageUrl={activeChannel.avatar || (activeChannel as any).iconUrl}
          size={22}
        />
      ) : isDmMode ? (
        <span className="text-muted-foreground font-bold text-base shrink-0 select-none">@</span>
      ) : activeChannel?.type === 'voice' ? (
        <Volume2 className="w-5 h-5 text-muted-foreground shrink-0" />
      ) : activeChannel?.type === 'forum' ? (
        <MessagesSquare className="w-5 h-5 text-muted-foreground shrink-0" />
      ) : activeChannel?.type === 'kanban' ? (
        <Columns3 className="w-5 h-5 text-muted-foreground shrink-0" />
      ) : activeChannel?.type === 'announcement' || activeChannel?.isAnnouncement ? (
        <Megaphone className="w-5 h-5 text-muted-foreground shrink-0" />
      ) : activeChannel?.type === 'stage' ? (
        <Podcast className="w-5 h-5 text-muted-foreground shrink-0" />
      ) : (
        <Hash className="w-5 h-5 text-muted-foreground shrink-0" />
      )}
      <div
        onClick={() => {
          if (!isDmMode && activeChannel && onOpenEditChannel) {
            onOpenEditChannel(activeChannel);
          }
        }}
        className={cn(
          'flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden',
          !isDmMode && onOpenEditChannel && 'cursor-pointer hover:opacity-85 transition-opacity',
        )}
        title={!isDmMode && onOpenEditChannel ? t('Klik untuk membuka Pengaturan Channel') : undefined}
      >
        {activeChannel?.id?.startsWith('dm-') && !activeChannel?.isGroupDm ? (
          <DisplayNameText
            name={channelDisplayName || activeChannel.name}
            userId={activeChannel.dmUserId || activeChannel.id.replace(/^dm-/, '')}
            displayNameStyle={(activeChannel as any)?.displayNameStyle}
            className="text-sm font-semibold text-foreground truncate min-w-0 block"
            title={channelDisplayName || activeChannel.name}
          />
        ) : (
          <span
            className="text-sm font-semibold text-foreground truncate min-w-0 block"
            title={channelDisplayName || (activeChannel ? activeChannel.name : t('Belum ada channel'))}
          >
            {channelDisplayName || (activeChannel ? activeChannel.name : t('Belum ada channel'))}
          </span>
        )}
        {activeChannel?.isGroupDm && activeChannel?.dmUserIds && activeChannel.dmUserIds.length > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-xss font-bold shrink-0 whitespace-nowrap">
            {activeChannel.dmUserIds.length} {t('Anggota')}
          </span>
        )}
        {activeChannel?.isPrivate && (
          <span className="px-1.5 py-0.5 rounded bg-warning/10 border border-warning/20 text-warning-text text-xss font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap">
            <Lock className="w-2.5 h-2.5" /> {t('Private')}
          </span>
        )}
      </div>
    </div>
  );
}
