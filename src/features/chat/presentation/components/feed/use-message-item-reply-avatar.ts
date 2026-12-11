import { useMemo } from 'react';
import type { ColonyMessage } from '@/features/chat/domain/entities/chat-types';

export function useMessageItemReplyAvatar({
  msg,
  currentUser,
  members,
  allMessages,
}: {
  msg: ColonyMessage;
  currentUser: any;
  members?: any[];
  allMessages?: ColonyMessage[];
}) {
  return useMemo(() => {
    if (!msg.replyTo) return null;
    if (msg.replyTo.senderAvatar) return msg.replyTo.senderAvatar;

    if (msg.replyTo.senderId === currentUser?.id) {
      return currentUser?.imageUrl || currentUser?.avatarUrl || null;
    }

    if (
      msg.replyTo.senderId === 'atlas_agent' ||
      msg.replyTo.senderName?.toLowerCase().includes('atlas')
    ) {
      return '/atlas-head.png';
    }

    const foundMember = members?.find(
      (m) =>
        m.id === msg.replyTo?.senderId ||
        (m.username && msg.replyTo?.senderUsername && m.username.replace(/^@/, '').toLowerCase() === msg.replyTo.senderUsername.replace(/^@/, '').toLowerCase()) ||
        m.name === msg.replyTo?.senderName
    );
    if (foundMember) {
      return foundMember.avatar || foundMember.imageUrl || foundMember.avatarUrl || null;
    }

    if (allMessages && allMessages.length > 0) {
      const referencedMsg = allMessages.find((m) => m.id === msg.replyTo?.id);
      if (referencedMsg?.senderAvatar) return referencedMsg.senderAvatar;

      const sameSenderMsg = allMessages.find(
        (m) => m.senderId === msg.replyTo?.senderId && m.senderAvatar
      );
      if (sameSenderMsg?.senderAvatar) return sameSenderMsg.senderAvatar;
    }

    return null;
  }, [msg.replyTo, currentUser, members, allMessages]);
}
