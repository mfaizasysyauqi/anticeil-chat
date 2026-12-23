import { toast } from 'sonner';
import { useMutation } from '@tanstack/react-query';
import { checkTextRateLimit, recordTextMessage, validateTextMessage } from '@/shared/utils/text-limit';;
import { getPermissionsFromSettings, isAgeRestrictedAppOrCommand } from '@/shared/hooks/permissions-evaluator';

import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import { enqueueOutboxMessage } from '@/shared/storage/offline-message-store';
import { notifyOutboxChanged } from '@/features/chat/presentation/hooks/use-offline-outbox';
import type { ColonyMessage } from '@/core/types';
import { dispatchMentionNotifications } from '@/features/chat/presentation/hooks/message-actions/dispatch-mention-notifications';
import type { UseMessageActionsOptions } from '@/features/chat/presentation/hooks/message-actions/types';
import { buildMessageSendPayload } from '@/features/chat/presentation/hooks/message-actions/message-send-payload';
import { runSlashCommand } from '@/features/chat/presentation/hooks/message-actions/message-slash-command';
import { runAtlasAgentMention } from '@/features/chat/presentation/hooks/message-actions/message-atlas-agent';

export function useMessageSend(options: UseMessageActionsOptions) {
  const {
    currentUser,
    activeChannel,
    activeColony,
    members,
    allFriends,
    inputText,
    setInputText,
    stagedAttachment,
    setStagedAttachment,
    stagedAttachments = [],
    setStagedAttachments,
    setMessagesMap,
    setAuthFeatureInfo,
    setIsAuthRequiredOpen,
    replyingToMessage,
    setReplyingToMessage,
    t,
  } = options;

  const { mutateAsync: sendMessageAsync } = useMutation({
    mutationFn: (params: { channelId: string; payload: any }) =>
      messageApi.sendMessage(params.channelId, params.payload),
  });
  const sendMessage = (channelId: string, payload: any) =>
    sendMessageAsync({ channelId, payload });

  const handleSendMessage = async (customContent?: string, customAttachment?: any) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Kirim Pesan'),
        desc: t('Masuk ke Anticeil untuk mengirim pesan di saluran ini.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    if (!activeChannel) return;
    const trimmedContent = (typeof customContent === 'string' ? customContent : inputText).trim();
    const currentAttachments = stagedAttachments && stagedAttachments.length > 0
      ? stagedAttachments
      : (customAttachment || stagedAttachment ? [customAttachment || stagedAttachment] : undefined);
    if (!trimmedContent && (!currentAttachments || currentAttachments.length === 0)) return;

    // Check message character length limit
    if (trimmedContent) {
      const lengthCheck = validateTextMessage(trimmedContent);
      if (!lengthCheck.valid) {
        toast.error(lengthCheck.error);
        return;
      }
    }

    // Check anti-spam rate limit
    const rateCheck = checkTextRateLimit();
    if (!rateCheck.allowed) {
      toast.error(rateCheck.reason || 'Terlalu cepat mengirim pesan. Harap tunggu sebentar.');
      return;
    }

    const isTtsSlashCommand = /^\/tts\s+/i.test(trimmedContent);
    if (isTtsSlashCommand) {
      try {
        const { getCachedNotificationSettings } = await import('@/shared/native/native-notifications');
        if (getCachedNotificationSettings().allowTtsCommand === false) {
          toast.error(t('Perintah /tts dinonaktifkan di Pengaturan Notifikasi Anda.'));
          return;
        }
      } catch {}
    }
    const cleanTtsText = isTtsSlashCommand ? trimmedContent.replace(/^\/tts\s+/i, '').trim() : trimmedContent;
    if (isTtsSlashCommand && !cleanTtsText) {
      toast.error(t('Masukkan pesan setelah perintah /tts.'));
      return;
    }

    recordTextMessage();

    const { currentUserId, currentUserName, myRole, contentToSend, chosenAttachment, finalAttachments, payload } =
      buildMessageSendPayload({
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
      });

    const isDmChannel = Boolean(
      activeChannel.isDirectMessage ||
        activeChannel.category === 'DIRECT MESSAGES' ||
        activeChannel.id?.startsWith('dm-'),
    );
    const isAgeCommand =
      trimmedContent.startsWith('/') && isAgeRestrictedAppOrCommand({ command: trimmedContent });
    if (isDmChannel && isAgeCommand) {
      const perms = getPermissionsFromSettings();
      if (!perms.allowAgeRestrictedCommands) {
        toast.error(t('Perintah aplikasi terbatas usia (18+) dinonaktifkan di pengaturan Izin Pesan Anda.'));
        return;
      }
      (payload as any).isAgeRestrictedCommand = true;
    }

    const outbound = { ...payload, clientMessageId: newClientMessageId() };

    if (!customContent) {
      setInputText('');
    }
    setStagedAttachment(null);
    setStagedAttachments?.([]);
    setReplyingToMessage?.(null);

    try {
      const saved = await sendMessage(activeChannel.id, outbound);
      if ((saved as any)?.queuedAsMessageRequest) {
        toast.info(
          (saved as any).message ||
            t('Pesan dikirim ke Permintaan Pesan penerima menunggu persetujuan.'),
        );
        return;
      }
      const savedMsg: ColonyMessage = {
        ...saved,
        replyTo: saved.replyTo || payload.replyTo || null,
      };
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === savedMsg.id)) {
          return {
            ...prev,
            [activeChannel.id]: list.map((m) => (m.id === savedMsg.id ? savedMsg : m)),
          };
        }
        return {
          ...prev,
          [activeChannel.id]: [...list, savedMsg],
        };
      });

      await dispatchMentionNotifications({
        text: trimmedContent,
        members,
        allFriends,
        activeColony,
        activeChannel,
        savedMessageId: saved.id,
        currentUser,
        currentUserId,
        currentUserName,
      });

      await runSlashCommand({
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
      });

      runAtlasAgentMention({
        trimmedContent,
        activeChannel,
        activeColony,
        allFriends,
        currentUser,
        members,
        saved,
        currentUserId,
        setMessagesMap,
      });
    } catch (err: any) {
      console.error('Failed to send message', err);
      const status = err?.status ?? err?.response?.status;
      const isNetworkError = !status;

      if (isNetworkError) {
        const queued = await enqueueOutboxMessage({ channelId: activeChannel.id, payload: outbound });

        if (queued) {
          const pendingId = `pending_${queued}`;

          setMessagesMap((prev) => {
            const list = prev[activeChannel.id] || [];
            if (list.some((message) => message.id === pendingId)) return prev;

            return {
              ...prev,
              [activeChannel.id]: [
                ...list,
                {
                  id: pendingId,
                  channelId: activeChannel.id,
                  senderId: currentUserId,
                  senderName: currentUserName,
                  senderEmail: currentUser?.email || 'user@anticeil.com',
                  senderAvatar: currentUser?.imageUrl ?? null,
                  senderRole: myRole,
                  content: contentToSend,
                  createdAt: new Date().toISOString(),
                  attachments: finalAttachments,
                  pending: true,
                },
              ],
            };
          });

          notifyOutboxChanged();
          toast.info(t('Tidak ada koneksi. Pesan disimpan dan akan dikirim saat online.'));
          return;
        }
      }

      if (!customContent) {
        setInputText((prev) => prev || contentToSend);
      }
      setStagedAttachment(chosenAttachment);
      if (finalAttachments && finalAttachments.length > 0) {
        setStagedAttachments?.(finalAttachments);
      }
      setReplyingToMessage?.(replyingToMessage ?? null);
      const errMsg = err?.response?.data?.message || err?.data?.message || err?.message;
      if (errMsg && typeof errMsg === 'string') {
        toast.error(errMsg);
      } else {
        toast.error(t('Gagal mengirim pesan'));
      }
    }
  };

  return handleSendMessage;
}

function newClientMessageId(): string {
  return `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
