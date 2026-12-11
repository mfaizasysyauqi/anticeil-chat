import { toast } from 'sonner';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { ColonyChannel, Colony, ColonyMember, ColonyMessage, ColonyRole } from '@/features/chat/domain/entities/chat-types';

export async function runSlashCommand({
  trimmedContent,
  activeColony,
  activeChannel,
  members,
  currentUserName,
  currentUserId,
  currentUser,
  saved,
  setMessagesMap,
  t,
}: {
  trimmedContent: string;
  activeColony: Colony | null | undefined;
  activeChannel: ColonyChannel;
  members: ColonyMember[];
  currentUserName: string;
  currentUserId: string;
  currentUser: any;
  saved: ColonyMessage;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  // ── Bot Slash Command Handling (Enforce Installed Apps Only) ──
  if (trimmedContent.startsWith('/')) {
    const rawCmd = trimmedContent.split(' ')[0].toLowerCase();
    const installed = activeColony?.installedApps || [];

    const targetBot = installed.find((b) =>
      b.slashCommands?.some((c) => c.toLowerCase().startsWith(rawCmd)),
    );

    if (!targetBot) {
      toast.warning(t('Tidak ada aplikasi terpasang yang menyediakan perintah {{cmd}}.', { cmd: rawCmd }));
    } else if (targetBot.enabled === false) {
      toast.warning(t('Bot {{name}} sedang dinonaktifkan di server ini.', { name: targetBot.name }));
    } else if (
      targetBot.allowedChannels &&
      targetBot.allowedChannels.length > 0 &&
      !targetBot.allowedChannels.includes(activeChannel.id)
    ) {
      toast.warning(t('Bot {{name}} tidak memiliki izin di saluran ini.', { name: targetBot.name }));
    } else {
      try {
        const { api } = await import('@/core/network/api');
        const mentionTarget = members.find((m) =>
          trimmedContent.toLowerCase().includes(`@${(m.username || m.name || '').toLowerCase()}`),
        );
        const execRes = await api.post<{ executed?: boolean; replyContent?: string }>(
          '/v1/community/slash-command',
          {
            command: trimmedContent,
            channelId: activeChannel.id,
            colonyId: activeColony?.id,
            senderName: currentUserName,
            targetUserId: mentionTarget?.id,
          },
        );
        const botReply = execRes?.replyContent || '';
        if (botReply) {
          const botPayload: Partial<ColonyMessage> = {
            channelId: activeChannel.id,
            senderId: `bot_${targetBot.id}`,
            senderName: targetBot.name,
            senderEmail: `${targetBot.id}@bot.anticeil.com`,
            senderAvatar: targetBot.icon || null,
            senderRole: 'bot' as ColonyRole,
            content: botReply,
            replyTo: {
              id: saved.id,
              senderId: saved.senderId,
              senderName: saved.senderName,
              senderUsername:
                (saved as any).senderUsername?.replace(/^@/, '').trim() ||
                members.find((m) => m.id === saved.senderId)?.username?.replace(/^@/, '').trim() ||
                (saved.senderId === currentUserId ? (currentUser?.username || currentUser?.name) : null) ||
                null,
              senderAvatar:
                saved.senderAvatar ||
                (saved.senderId === currentUserId ? (currentUser?.imageUrl || (currentUser as any)?.avatarUrl) : null) ||
                members.find((m) => m.id === saved.senderId)?.avatar ||
                null,
              content: saved.content,
            },
          };
          const botMsg = await colonyApi.sendMessage(activeChannel.id, botPayload);
          setMessagesMap((prev) => {
            const list = prev[activeChannel.id] || [];
            if (list.some((m) => m.id === botMsg.id)) return prev;
            return {
              ...prev,
              [activeChannel.id]: [...list, botMsg],
            };
          });
        }
      } catch (botErr: any) {
        console.error('Failed to execute bot response', botErr);
        const errMsg = botErr?.response?.data?.message || botErr?.message;
        toast.error(
          typeof errMsg === 'string' && errMsg
            ? errMsg
            : t('Gagal menjalankan perintah slash.'),
        );
      }
    }
  }
}
