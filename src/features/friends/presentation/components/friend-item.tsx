import { Pin, BellOff, Heart } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { ChatItemContextMenu } from '@/shared/ui/chat-item-context-menu';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import {
  DEFAULT_CHAT_PREFS,
  isItemMuted,
  type ChatPrefs,
  type ChatPrefsAction,
  type MuteDuration,
} from '@/features/chat/data/datasources/chat-prefs-api';
import { useTranslation } from '@/core/i18n/index';
import { formatUsername } from '@/shared/utils/index';
import type { FriendMember } from '@/features/friends/domain/entities/index';

interface FriendItemProps {
  member: FriendMember;
  isPinned?: boolean;
  prefs?: ChatPrefs;
  onStartDM: (member: FriendMember) => void;
  onTogglePinFriend?: (friendId: string) => void;
  onDeleteFriend?: (friendId: string) => void;
  onBlockUser?: (member: FriendMember) => void;
  onPrefsAction?: (targetId: string, action: ChatPrefsAction, duration?: MuteDuration) => void;
  onToggleListItem?: (listId: string, targetId: string) => void;
  onOpenNewList?: (targetId: string) => void;
  onClearChat?: (member: FriendMember) => void;
}

export function FriendItem({
  member,
  isPinned,
  prefs = DEFAULT_CHAT_PREFS,
  onStartDM,
  onTogglePinFriend,
  onDeleteFriend,
  onBlockUser,
  onPrefsAction,
  onToggleListItem,
  onOpenNewList,
  onClearChat,
}: FriendItemProps) {
  const { t } = useTranslation();
  const isMuted = Boolean(isItemMuted(prefs, member.id));
  const isFavourite = prefs.favouriteIds.includes(member.id);
  const isUnread = prefs.unreadIds.includes(member.id);

  return (
    <div
      onClick={() => onStartDM(member)}
      className="flex items-center justify-between p-2.5 rounded-lg hover:bg-muted/60 border-t border-border/40 transition-colors group cursor-pointer"
    >
      <div className="flex items-center gap-3 min-w-0">
        <CommunityAvatar
          name={member.name}
          imageUrl={member.avatar || member.imageUrl}
          size={40}
          status={member.status as any}
          showStatus
        />
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <DisplayNameText
              name={member.name}
              userId={member.id}
              displayNameStyle={member.displayNameStyle}
              className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate"
            />
            {isPinned && (
              <Pin className="w-3 h-3 text-primary shrink-0 rotate-45" />
            )}
            {isFavourite && (
              <Heart className="w-3 h-3 text-accent-pink-text fill-accent-pink shrink-0" />
            )}
            {isMuted && (
              <BellOff className="w-3 h-3 text-muted-foreground shrink-0" />
            )}
            {isUnread && (
              <span className="size-2 rounded-full bg-success shrink-0" title={t('Belum dibaca')} />
            )}
          </div>
          <span className="text-xs text-muted-foreground truncate">
            {member.username
              ? formatUsername(member.username)
              : member.customStatus || (member.status === 'online' ? t('Online') : t('Offline'))}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
        <ChatItemContextMenu
          targetId={member.id}
          kind="friend"
          prefs={prefs}
          isPinned={isPinned}
          onAction={(id, action, dur) => onPrefsAction?.(id, action, dur)}
          onTogglePin={onTogglePinFriend ? () => onTogglePinFriend(member.id) : undefined}
          onToggleListItem={(listId, id) => onToggleListItem?.(listId, id)}
          onOpenNewList={(id) => onOpenNewList?.(id)}
          onBlock={onBlockUser ? () => onBlockUser(member) : undefined}
          onClearChat={onClearChat ? () => onClearChat(member) : undefined}
          onRemoveOrExit={onDeleteFriend ? () => onDeleteFriend(member.id) : undefined}
        />
      </div>
    </div>
  );
}
