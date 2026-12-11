import { dispatchMentionNotifications } from './message-actions/dispatch-mention-notifications';
import { useMessageCrud } from './message-actions/use-message-crud';
import { useMessageMedia } from './message-actions/use-message-media';
import { useMessageSchedule } from './message-actions/use-message-schedule';
import type { UseMessageActionsOptions } from './message-actions/types';
import { toast } from 'sonner';
import { checkTextRateLimit, recordTextMessage, validateTextMessage } from '@/features/chat-input';
import { isEncryptedMessage, getDecryptedCachedText } from '@/shared/crypto/e2ee';
import { uploadMediaToR2 } from '@/shared/utils/upload';
import { colonyApi } from '../chat-api';
import type { ColonyMessage, ColonyRole } from '@/chat/chat-types';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import { getStoredAiConfig } from '@/features/atlas-agent/services/ai-storage';
import type { AiSystemContext } from '@/features/atlas-agent/types';
import { getPermissionsFromSettings, isAgeRestrictedAppOrCommand } from '@/features/user-settings/lib/permissions-evaluator';

export function useMessageActions(options: UseMessageActionsOptions) {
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

  const { handleScheduleMessage, handleCreatePoll } = useMessageSchedule(options);
  const { handleSendSticker, handleSendGif, handleSendGift, handleSelectEmoji } = useMessageMedia(options);
  const { handleEditMessage, handleDeleteMessage, handleToggleReaction, handleTogglePin, handleJumpToMessage } = useMessageCrud(options);
  // Send message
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

    if (!customContent) {
      setInputText('');
    }
    setStagedAttachment(null);
    setStagedAttachments?.([]);
    setReplyingToMessage?.(null);

    try {
      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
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

      // ── Atlas AI Agent Mention Handling (@atlas) ──
      const isAtlasMentioned = /@atlas(-agent)?\b/i.test(trimmedContent);
      if (isAtlasMentioned && activeChannel) {
        setTimeout(async () => {
          try {
            const cleanPrompt = trimmedContent.replace(/@atlas(-agent)?\b/gi, '').trim() || trimmedContent;

            const aiContext: AiSystemContext = {
              colonies: activeColony ? [{ id: activeColony.id, name: activeColony.name }] : [],
              channels: activeChannel ? [{ id: activeChannel.id, name: activeChannel.name, colonyId: activeColony?.id }] : [],
              friends: (allFriends || []).map((f: any) => ({
                id: f.id,
                name: f.name || f.username || 'Pengguna',
                username: f.username,
              })),
              apps: (activeColony?.installedApps || []).map((a) => ({ id: a.id, name: a.name, description: a.description })),
              currentUser: currentUser ? {
                id: currentUser.id,
                name: currentUser.name,
                username: currentUser.username,
                email: currentUser.email,
              } : undefined,
            };

            const aiConfig = getStoredAiConfig();
            const result = await executeAtlasAgentCommand({
              messages: [
                {
                  id: `user_prompt_${Date.now()}`,
                  role: 'user',
                  content: cleanPrompt,
                  createdAt: new Date().toISOString(),
                },
              ],
              context: aiContext,
              config: aiConfig,
            });

            const replyContent = result.replyText || 'Halo! Saya Atlas Agent, asisten pintar Anticeil. Ada yang bisa saya bantu?';

            // Optional: execute any direct tool calls from local/groq parsing
            if (result.toolCalls && result.toolCalls.length > 0 && typeof window !== 'undefined') {
              for (const tc of result.toolCalls) {
                if (tc.function?.name === 'launch_application') {
                  const appId = (tc as any).parsedArgs?.appId;
                  if (appId === 'apps-view' || appId === 'apps') {
                    window.location.hash = '#apps';
                    window.dispatchEvent(new CustomEvent('anticeil_navigate_view', { detail: 'apps' }));
                  } else if (appId) {
                    window.dispatchEvent(
                      new CustomEvent('anticeil_launch_activity', {
                        detail: {
                          appId,
                          channelId: activeChannel?.id,
                          mode: (tc as any).parsedArgs?.mode || 'channel',
                        },
                      }),
                    );
                  }
                }
              }
            }

            const botPayload: Partial<ColonyMessage> = {
              channelId: activeChannel.id,
              senderId: 'atlas_agent',
              senderName: 'Atlas Agent',
              senderEmail: 'atlas@bot.anticeil.com',
              senderAvatar: '/atlas-head.png',
              senderRole: 'bot' as ColonyRole,
              content: replyContent,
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
          } catch (agentErr) {
            console.error('Failed to execute Atlas Agent response:', agentErr);
          }
        }, 500);
      }
    } catch (err: any) {
      console.error('Failed to send message', err);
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




  // Voice Note Send
  const handleSendVoiceNote = async (blob: Blob, durationSeconds: number) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Kirim Pesan Suara'),
        desc: t('Masuk ke Anticeil untuk mengirim voice note.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    const isDmChannel = Boolean(
      activeChannel?.category === 'DIRECT MESSAGES' ||
        activeChannel?.id?.startsWith('dm-') ||
        activeChannel?.id?.startsWith('gdm-'),
    );
    const retention = {
      scope: (isDmChannel || !activeColony?.id || activeColony.id === 'anticeil'
        ? 'personal'
        : 'colony') as 'personal' | 'colony',
      colonyId: activeColony?.id,
      channelId: activeChannel?.id,
    };
    const ext = blob.type?.includes('ogg') ? 'ogg' : blob.type?.includes('mp4') ? 'm4a' : 'webm';
    const remote = await uploadMediaToR2(blob, `voice_note_${Date.now()}.${ext}`, retention);
    if (!remote.url) return;

    const voiceAttachment = {
      name: `Voice Note (${Math.round(durationSeconds)}s)`,
      type: 'voice-note' as const,
      url: remote.url,
      ...(remote.s3Key ? { s3Key: remote.s3Key } : {}),
      ...(remote.uploadedAt ? { uploadedAt: remote.uploadedAt } : {}),
      ...(remote.retentionPaused !== undefined ? { retentionPaused: remote.retentionPaused } : {}),
      ...(remote.expiresAt !== undefined ? { expiresAt: remote.expiresAt } : {}),
      duration: durationSeconds,
      size: `${Math.max(1, Math.round(blob.size / 1024))} KB`,
    };
    await handleSendMessage('', voiceAttachment);
  };

  return {
    handleSendMessage,
    handleSendVoiceNote,
    handleScheduleMessage,
    handleCreatePoll,
    handleSendSticker,
    handleSendGif,
    handleSendGift,
    handleSelectEmoji,
    handleEditMessage,
    handleDeleteMessage,
    handleToggleReaction,
    handleTogglePin,
    handleJumpToMessage,
  };
}

export type { UseMessageActionsOptions } from './message-actions/types';
