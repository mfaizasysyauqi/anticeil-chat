import React from 'react';
import { MessageSquare, MoreVertical, UserMinus, ShieldBan, Pin, PinOff } from 'lucide-react';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { useTranslation } from '@/core/i18n';
import type { FriendMember } from '../types';

interface FriendItemProps {
  member: FriendMember;
  isPinned?: boolean;
  onStartDM: (member: FriendMember) => void;
  onTogglePinFriend?: (friendId: string) => void;
  onDeleteFriend?: (friendId: string) => void;
  onBlockUser?: (member: FriendMember) => void;
}

export function FriendItem({ member, isPinned, onStartDM, onTogglePinFriend, onDeleteFriend, onBlockUser }: FriendItemProps) {
  const { t } = useTranslation();

  return (
    <div
      onClick={() => onStartDM(member)}
      className="flex items-center justify-between p-2.5 rounded-lg hover:bg-[#111214] border-t border-white/[0.04] transition-colors group cursor-pointer"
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
          </div>
          <span className="text-xs text-muted-foreground truncate">
            {member.username
              ? `@${member.username}`
              : member.customStatus || (member.status === 'online' ? t('Online') : t('Offline'))}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              onClick={() => onStartDM(member)}
              className="size-9 rounded-full bg-[#111214] hover:bg-[#1e1f22] hover:text-foreground text-muted-foreground flex items-center justify-center transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
            {t('Pesan')}
          </TooltipContent>
        </Tooltip>

        {(onTogglePinFriend || onDeleteFriend || onBlockUser) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="size-9 rounded-full bg-[#111214] hover:bg-[#1e1f22] hover:text-foreground text-muted-foreground flex items-center justify-center transition-colors cursor-pointer"
                title={t('Lainnya')}
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 bg-popover border-border z-[160]">
              {onTogglePinFriend && (
                <DropdownMenuItem
                  onClick={() => onTogglePinFriend(member.id)}
                  className="text-xs cursor-pointer gap-2 text-foreground"
                >
                  {isPinned ? (
                    <PinOff className="w-3.5 h-3.5 text-muted-foreground" />
                  ) : (
                    <Pin className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                  <span>{isPinned ? t('Lepas Pin') : t('Pin Teman')}</span>
                </DropdownMenuItem>
              )}
              {onDeleteFriend && (
                <DropdownMenuItem
                  onClick={() => onDeleteFriend(member.id)}
                  className="text-xs cursor-pointer gap-2 text-foreground"
                >
                  <UserMinus className="w-3.5 h-3.5 text-muted-foreground" />
                  <span>{t('Remove Friend')}</span>
                </DropdownMenuItem>
              )}
              {onBlockUser && (
                <DropdownMenuItem
                  onClick={() => onBlockUser(member)}
                  className="text-xs cursor-pointer gap-2 text-destructive focus:text-destructive"
                >
                  <ShieldBan className="w-3.5 h-3.5" />
                  <span>{t('Block')}</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
