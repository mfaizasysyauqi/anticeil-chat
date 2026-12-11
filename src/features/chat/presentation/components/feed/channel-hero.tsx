import { Hash, MessageSquare, Megaphone, Pencil, Trash2, UserPlus, Volume2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { GroupDmAvatar } from '@/features/colonies/components/colony-icon';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { openUserProfilePopup } from '@/features/profile/data/profile-constants';
import { formatUsername } from '@/shared/utils/index';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';

interface DmFriendSummary {
  id?: string;
  name: string;
  username?: string | null;
  avatar?: string | null;
}

export interface ChannelHeroProps {
  activeChannel: ColonyChannel;
  isGroupDm: boolean;
  isDm: boolean;
  dmFriend: DmFriendSummary | null;
  mutualColonies: Colony[];
  isFriend: boolean;
  isBlocked: boolean;
  onOpenEditChannel?: (channel: ColonyChannel) => void;
  onInviteGroupDm: () => void;
  onClearDmHistory: () => void;
  onAddFriend: () => void;
  onRemoveFriend: () => void;
  onToggleBlock: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChannelHero({
  activeChannel,
  isGroupDm,
  isDm,
  dmFriend,
  mutualColonies,
  isFriend,
  isBlocked,
  onOpenEditChannel,
  onInviteGroupDm,
  onClearDmHistory,
  onAddFriend,
  onRemoveFriend,
  onToggleBlock,
  t,
}: ChannelHeroProps) {
  if (isGroupDm) {
    return (
      <div className="mb-6 pt-4 pb-2">
        <GroupDmAvatar
          name={activeChannel.name}
          imageUrl={activeChannel.avatar || (activeChannel as any).iconUrl}
          size={80}
          className="mb-3 shadow-md"
        />
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
          {activeChannel.name}
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-2 max-w-xl leading-relaxed">
          {t('Welcome to the beginning of the')}{' '}
          <span className="font-semibold text-foreground">{activeChannel.name}</span>{' '}
          {t('group')}.
        </p>

        <div className="flex items-center gap-2 mt-4 pt-1">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onInviteGroupDm}
            className="font-semibold text-xs shadow-2xs gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t('Invite to Group DM')}</span>
          </Button>

          {onOpenEditChannel && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onOpenEditChannel(activeChannel)}
              className="font-semibold text-xs shadow-2xs gap-1.5 cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>{t('Edit Group')}</span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (isDm) {
    return (
      <div className="mb-6 pt-4 pb-2">
        <button
          type="button"
          onClick={() => {
            const targetId = dmFriend?.id || activeChannel.dmUserId;
            if (!targetId) return;
            openUserProfilePopup({
              userId: targetId,
              member: dmFriend,
              anchor: 'center',
              source: 'chat',
            });
          }}
          className="text-left cursor-pointer group/dm-hero focus:outline-hidden"
        >
          <CommunityAvatar
            name={dmFriend?.name || activeChannel.name}
            imageUrl={dmFriend?.avatar}
            size={80}
            className="w-20 h-20 text-3xl font-bold mb-3 shadow-md"
          />
          <DisplayNameText
            as="h2"
            name={dmFriend?.name || activeChannel.name}
            userId={dmFriend?.id}
            displayNameStyle={(dmFriend as any)?.displayNameStyle}
            className="text-2xl sm:text-3xl font-black tracking-tight text-foreground group-hover/dm-hero:underline"
          />
        </button>
        {dmFriend?.username && (
          <p className="text-base sm:text-lg font-medium text-foreground/80 mt-0.5">
            {formatUsername(dmFriend.username)}
          </p>
        )}
        <p className="text-xs sm:text-sm text-muted-foreground mt-2 max-w-xl leading-relaxed">
          {t('This is the beginning of your direct message history with')}{' '}
          <span className="font-semibold text-foreground">
            {dmFriend?.name || activeChannel.name}
          </span>
          .
        </p>

        <div className="flex items-center flex-wrap gap-2.5 mt-4 pt-1">
          <div className="flex items-center">
            {mutualColonies.length > 0 && (
              <div className="flex items-center -space-x-1.5 mr-2">
                {mutualColonies.slice(0, 3).map((colony, idx) => (
                  <div
                    key={colony.id}
                    className="w-5 h-5 rounded-md border border-background bg-card flex items-center justify-center overflow-hidden shrink-0 shadow-2xs"
                    style={{ zIndex: 10 - idx }}
                    title={colony.name}
                  >
                    {colony.iconUrl ? (
                      <img src={colony.iconUrl} alt={colony.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[9px] font-bold text-foreground">
                        {colony.initials || (colony.name || 'C').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
            <span className="text-xs text-muted-foreground font-medium">
              {mutualColonies.length} {t('Mutual Colonies')}
            </span>
          </div>

          <span className="text-muted-foreground/40">•</span>

          <div className="flex items-center gap-2">
            {isFriend ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onRemoveFriend}
                className="font-semibold text-xs shadow-2xs cursor-pointer active:scale-95"
              >
                {t('Remove Friend')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={onAddFriend}
                className="font-semibold text-xs shadow-2xs cursor-pointer active:scale-95"
              >
                {t('Add Friend')}
              </Button>
            )}

            <Button
              type="button"
              variant={isBlocked ? 'destructive' : 'secondary'}
              size="sm"
              onClick={onToggleBlock}
              className="font-semibold text-xs shadow-2xs cursor-pointer active:scale-95"
            >
              {isBlocked ? t('Unblock') : t('Block')}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClearDmHistory}
              className="font-semibold text-xs text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 gap-1.5 shadow-2xs cursor-pointer active:scale-95"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('Hapus Riwayat DM')}</span>
            </Button>
          </div>
        </div>

        {isBlocked && (
          <div className="mt-3 px-3 py-2 rounded-lg bg-destructive/10 border border-destructive/25 text-xs text-destructive flex items-center justify-between gap-2 max-w-md">
            <span>{t('Anda telah memblokir pengguna ini. Pesan dan permintaan pertemanan diblokir.')}</span>
            <button
              type="button"
              onClick={onToggleBlock}
              className="font-bold underline shrink-0 cursor-pointer"
            >
              {t('Unblock')}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mb-6 pt-4 pb-2">
      <div className="w-16 h-16 rounded-full bg-muted border border-border/50 flex items-center justify-center text-foreground mb-4">
        {activeChannel.type === 'voice' ? (
          <Volume2 className="w-8 h-8" />
        ) : activeChannel.type === 'announcement' ? (
          <Megaphone className="w-8 h-8" />
        ) : activeChannel.type === 'forum' ? (
          <MessageSquare className="w-8 h-8" />
        ) : (
          <Hash className="w-8 h-8" />
        )}
      </div>
      <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
        {t('Selamat datang di #{{channel}}!', { channel: activeChannel.name })}
      </h2>
      <p className="text-sm text-muted-foreground mt-1.5 max-w-xl leading-relaxed">
        {(activeChannel.description ||
          t('Ini adalah awal dari channel #{{channel}}.', { channel: activeChannel.name })
        ).replace(/\s*\((?:Member|member)\)/gi, '')}
      </p>

      {onOpenEditChannel && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => onOpenEditChannel(activeChannel)}
          className="mt-3.5 gap-2 shadow-2xs font-semibold text-xs cursor-pointer"
          title={t('Edit Channel')}
        >
          <Pencil className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
          <span>{t('Edit Channel')}</span>
        </Button>
      )}
    </div>
  );
}
