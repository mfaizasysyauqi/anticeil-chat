import { isEncryptedMessage, getDecryptedCachedText } from '@/shared/crypto/e2ee';
import type { ColonyChannel, Colony, ColonyMember, ColonyMessage, ColonyRole } from '@/features/chat/domain/entities/chat-types';

export function buildMessageSendPayload({
  currentUser,
  activeChannel,
  activeColony,
  members,
  replyingToMessage,
  stagedAttachment,
  stagedAttachments,
  customAttachment,
  isTtsSlashCommand,
  cleanTtsText,
}: {
  currentUser: any;
  activeChannel: ColonyChannel;
  activeColony?: Colony | null;
  members: ColonyMember[];
  replyingToMessage?: ColonyMessage | null;
  stagedAttachment: any;
  stagedAttachments?: any[];
  customAttachment?: any;
  isTtsSlashCommand: boolean;
  cleanTtsText: string;
}) {
  const currentUserId = currentUser?.id || 'anon-user';
  const currentUserName =
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.email?.split('@')[0] ||
    'Pengguna Anticeil';

  const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
  let myRole: ColonyRole = myMemberInfo?.role || 'member';
  if (activeColony?.role === 'owner') {
    myRole = 'owner';
  } else if (activeColony?.role === 'admin') {
    myRole = 'admin';
  }

  // Discord-style model: Text Channels, DMs, and Group DMs are not E2EE
  // so server AutoMod, Trust & Safety reporting, bots, and search stay enabled.
  const contentToSend = cleanTtsText;

  const chosenAttachment = customAttachment || stagedAttachment;
  const finalAttachments = stagedAttachments && stagedAttachments.length > 0
    ? stagedAttachments
    : (chosenAttachment ? [chosenAttachment] : undefined);

  const payload: Partial<ColonyMessage> = {
    ...(isTtsSlashCommand ? { tts: true } : {}),
    channelId: activeChannel.id,
    senderId: currentUserId,
    senderName: currentUserName,
    senderEmail: currentUser?.email || 'user@anticeil.com',
    senderAvatar: currentUser?.imageUrl ?? null,
    senderRole: myRole,
    content: contentToSend,
    attachments: finalAttachments,
    replyTo: replyingToMessage ? {
      id: replyingToMessage.id,
      senderId: replyingToMessage.senderId,
      senderName: replyingToMessage.senderName,
      senderUsername: (replyingToMessage as any).senderUsername?.replace(/^@/, '').trim() || members.find((m) => m.id === replyingToMessage.senderId)?.username?.replace(/^@/, '').trim() || null,
      content:
        (replyingToMessage.content
          ? isEncryptedMessage(replyingToMessage.content)
            ? getDecryptedCachedText(replyingToMessage.content) || replyingToMessage.content
            : replyingToMessage.content
          : null) ||
        (replyingToMessage.attachments && replyingToMessage.attachments.length > 0
          ? (() => {
              const att = replyingToMessage.attachments[0];
              if (att.type === 'activity' || att.activityData) return `[Aktivitas: ${att.activityData?.name || 'Aplikasi'}]`;
              if (att.type === 'image') return '[Gambar]';
              if (att.type === 'video') return '[Video]';
              if (att.type === 'voice-note' || att.type === 'audio') return '[Pesan Suara]';
              if (att.type === 'poll' || att.pollData) return `[Polling: ${att.pollData?.question || 'Polling'}]`;
              if (att.type === 'template' || att.templateData) return `[Template: ${att.templateData?.name || 'Alur'}]`;
              return `[Lampiran: ${att.name || 'File'}]`;
            })()
          : '[Pesan]'),
      senderAvatar:
        replyingToMessage.senderAvatar ||
        (replyingToMessage.senderId === currentUserId ? (currentUser?.imageUrl || (currentUser as any)?.avatarUrl) : null) ||
        members.find((m) => m.id === replyingToMessage.senderId)?.avatar ||
        null,
    } : null,
  };

  return { currentUserId, currentUserName, myRole, contentToSend, chosenAttachment, finalAttachments, payload };
}
