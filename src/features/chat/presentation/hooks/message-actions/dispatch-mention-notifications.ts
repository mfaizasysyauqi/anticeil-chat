import { notificationsApi } from '@/features/notifications/api/notifications-api';
import type { ColonyChannel, Colony, ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface DispatchMentionNotificationsParams {
  text: string;
  members: ColonyMember[];
  allFriends?: any[];
  activeColony?: Colony | null;
  activeChannel: ColonyChannel | null;
  savedMessageId: string;
  currentUser: any;
  currentUserId: string;
  currentUserName: string;
}

export async function dispatchMentionNotifications({
  text,
  members,
  allFriends,
  activeColony,
  activeChannel,
  savedMessageId,
  currentUser,
  currentUserId,
  currentUserName,
}: DispatchMentionNotificationsParams) {
  if (!activeChannel) return;
// ── Process @Mentions for Notifications ──
try {  if (text && text.includes('@')) {
    const recipientIds = new Set<string>();

    // 1. @everyone or @here
    if (/@everyone\b/i.test(text)) {
      members.forEach((m) => {
        if (m.id !== currentUserId) recipientIds.add(m.id);
      });
    } else if (/@here\b/i.test(text)) {
      members.forEach((m) => {
        if (m.id !== currentUserId && (m.status === 'online' || m.status === 'idle')) {
          recipientIds.add(m.id);
        }
      });
    }

    // 2. Mention by candidate member or friend username, name, or email
    const candidateUsers = [...members, ...(allFriends || [])];
    candidateUsers.forEach((m) => {
      const cleanName = m.name?.trim().replace(/\s+/g, ' ');
      const rawUsername = m.username?.replace(/^@/, '').trim();
      const emailPrefix = m.email?.split('@')[0]?.trim();

      if (rawUsername && new RegExp(`@${rawUsername}\\b`, 'i').test(text)) {
        if (m.id !== currentUserId && m.email !== currentUser?.email && rawUsername !== currentUser?.username?.replace(/^@/, '').trim()) {
          recipientIds.add(m.id);
        }
      } else if (cleanName && new RegExp(`@${cleanName}\\b`, 'i').test(text)) {
        if (m.id !== currentUserId && m.email !== currentUser?.email && m.name !== currentUserName) {
          recipientIds.add(m.id);
        }
      } else if (emailPrefix && new RegExp(`@${emailPrefix}\\b`, 'i').test(text)) {
        if (m.id !== currentUserId && m.email !== currentUser?.email) {
          recipientIds.add(m.id);
        }
      }
    });

    // 3. Mention by role
    const colonyRoles = (activeColony as any)?.roles || [];
    colonyRoles.forEach((r: any) => {
      const roleName = r.name?.replace(/^@/, '').trim();
      if (roleName && new RegExp(`@${roleName}\\b`, 'i').test(text)) {
        members.forEach((m) => {
          if (m.role?.toLowerCase() === roleName.toLowerCase() || (m as any).roleId === r.id) {
            if (m.id !== currentUserId && m.email !== currentUser?.email) {
              recipientIds.add(m.id);
            }
          }
        });
      }
    });

    // Ensure sender is never included as a notification recipient
    recipientIds.delete(currentUserId);
    if (currentUser?.id) recipientIds.delete(currentUser.id);

    if (recipientIds.size > 0) {
      const targetUserIds = Array.from(recipientIds);
      await notificationsApi.createNotification({
        actorId: currentUserId,
        actorName: currentUserName,
        actorAvatar: currentUser?.imageUrl || null,
        type: 'mention',
        title: `@${currentUserName} menyebut Anda di #${activeChannel.name}`,
        summary: text,
        messageId: savedMessageId,
        channelId: activeChannel.id,
        channelName: activeChannel.name,
        colonyId: activeColony?.id,
        hubName: activeColony?.name,
        targetUserIds,
      });
      window.dispatchEvent(new CustomEvent('anticeil_notification_updated'));
    }
  }
} catch (notifErr) {
  console.warn('Failed to dispatch mention notification:', notifErr);
}
}
