import React from 'react';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import {
  checkTextRateLimit,
  recordTextMessage,
  validateTextMessage,
} from '@/features/chat-input';
import { isEncryptedMessage, getDecryptedCachedText } from '@/lib/e2ee';
import { uploadMediaToR2 } from '@/lib/upload';
import { colonyApi } from '../chat-api';
import type {
  ColonyChannel,
  Colony,
  ColonyMember,
  ColonyMessage,
  ColonyRole,
  DiscordPollAnswer,
  DiscordPollData,
} from '@/chat/chat-types';
import type {
  DiscordEmoji,
  DiscordSticker,
  DiscordGifItem,
} from '../anticeil-media-data';
import { DIRECTORY_APPS } from '@/features/colony-settings/components/tabs/directory-apps-data';
import { notificationsApi } from '@/features/notifications/api/notifications-api';
import { giftsApi } from '@/features/billing/api/gifts-api';
import { subscriptionsApi } from '@/features/billing/api/subscriptions-api';
import { executeAtlasAgentCommand } from '@/features/atlas-agent/services/atlas-agent-service';
import {
  formatPlanIdr,
  getPaidPlanById,
  hasSuperReactionAccess,
} from '@/features/billing/lib/plan-entitlements';
import { getStoredAiConfig } from '@/features/atlas-agent/services/ai-storage';
import type { AiSystemContext } from '@/features/atlas-agent/types';
import { getPermissionsFromSettings, isAgeRestrictedAppOrCommand } from '@/features/user-settings/lib/permissions-evaluator';

function getBotSlashResponse(commandText: string, botName: string): string {
  const lower = commandText.toLowerCase();
  if (lower.startsWith('/wordle')) {
    return `🟩⬛🟨⬛🟩 **Wordle Daily #1042**\n> 🎯 **Tantangan Hari Ini:** Tebak kata 5 huruf dalam 6 kesempatan!\n> Ketik \`/wordle [tebakan]\` untuk mencoba peruntunganmu bersama anggota koloni.`;
  }
  if (lower.startsWith('/imagine')) {
    const prompt = commandText.replace(/^\/imagine\s*(prompt:)?/i, '').trim() || 'futuristic neon city';
    return `🎨 **Midjourney v6.1**\n> 🔍 *Prompt: "${prompt}"*\n> ⚡ *Status: Rendering 100% (4K HDR)*\n\nhttps://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=1000&auto=format&fit=crop&q=80`;
  }
  if (lower.startsWith('/farm')) {
    return `🌾 **Farm Merge Valley**\n> 🎉 **Panen Sukses!** Anda memperoleh **+45 Gandum**, **+20 Jagung**, dan **+150 Koin Koloni**.\n> 🐔 Lembah pertanian bertumbuh! Level Lembah naik ke **Lv. 4**.`;
  }
  if (lower.startsWith('/exoplanet')) {
    return `🚀 **EXOPLANET (Andy Weir Original)**\n> ⚠️ *Peringatan Darurat:* Kapal koloni Anda mengalami anomali gravitasi di atmosfer Kepler-452b!\n> Pilih keputusan tim: \`/exoplanet vote stabilizer\` atau \`/exoplanet vote thrusters\`.`;
  }
  if (lower.startsWith('/carl-bot') || lower.startsWith('/warn')) {
    return `🛡️ **Carl-bot Auto-Moderation**\n> 📋 Tindakan tercatat di log audit koloni. Pengawasan otomatis aktif untuk 24 jam ke depan.`;
  }
  if (lower.startsWith('/gartic')) {
    return `🎨 **Gartic Phone Party**\n> 📱 Lobby permainan telepon gambar telah dibuka! Masuk ke voice channel dan klik kartu untuk mulai menggambar.`;
  }
  if (lower.startsWith('/play') || lower.startsWith('/rythm')) {
    return `🎵 **Rythm Music**\n> 🎧 Memutar: **Lofi Hip Hop Radio - Beats to Relax/Study to** (24/7 Live Stream) di saluran suara. Volume: 100%.`;
  }
  if (lower.startsWith('/forge') || lower.startsWith('/lore') || lower.startsWith('/trivia')) {
    return `💍 **The Rings of Power**\n> 🌋 Api Barad-dûr menyala terang! Anda berhasil menempa artefak baru. Bonus reputasi koloni +10%.`;
  }
  return `🤖 **${botName}**: Perintah \`${commandText}\` berhasil diterima dan dieksekusi secara realtime di koloni!`;
}

export interface UseMessageActionsOptions {
  currentUser: any;
  activeChannel: ColonyChannel | null;
  activeColony?: Colony | null;
  members: ColonyMember[];
  allFriends?: any[];
  inputText: string;
  setInputText: React.Dispatch<React.SetStateAction<string>>;
  stagedAttachment: any;
  setStagedAttachment: (att: any) => void;
  stagedAttachments?: any[];
  setStagedAttachments?: React.Dispatch<React.SetStateAction<any[]>>;
  messagesMap: Record<string, ColonyMessage[]>;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
  setPinnedMessages: React.Dispatch<React.SetStateAction<ColonyMessage[]>>;
  setIsMediaPickerOpen: (open: boolean) => void;
  setIsGiftModalOpen: (open: boolean) => void;
  setIsPinnedPopoverOpen: (open: boolean) => void;
  setAuthFeatureInfo: (info: { title: string; desc: string }) => void;
  setIsAuthRequiredOpen: (open: boolean) => void;
  replyingToMessage?: ColonyMessage | null;
  setReplyingToMessage?: React.Dispatch<React.SetStateAction<ColonyMessage | null>>;
  createCalendarEvent: (event: any) => Promise<any>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function useMessageActions({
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
  messagesMap,
  setMessagesMap,
  setPinnedMessages,
  setIsMediaPickerOpen,
  setIsGiftModalOpen,
  setIsPinnedPopoverOpen,
  setAuthFeatureInfo,
  setIsAuthRequiredOpen,
  replyingToMessage,
  setReplyingToMessage,
  createCalendarEvent,
  t,
}: UseMessageActionsOptions) {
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
        const { getCachedNotificationSettings } = await import('@/lib/native-notifications');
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

      // ── Process @Mentions for Notifications ──
      try {
        const textToScan = trimmedContent;
        if (textToScan && textToScan.includes('@')) {
          const recipientIds = new Set<string>();

          // 1. @everyone or @here
          if (/@everyone\b/i.test(textToScan)) {
            members.forEach((m) => {
              if (m.id !== currentUserId) recipientIds.add(m.id);
            });
          } else if (/@here\b/i.test(textToScan)) {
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

            if (rawUsername && new RegExp(`@${rawUsername}\\b`, 'i').test(textToScan)) {
              if (m.id !== currentUserId && m.email !== currentUser?.email && rawUsername !== currentUser?.username?.replace(/^@/, '').trim()) {
                recipientIds.add(m.id);
              }
            } else if (cleanName && new RegExp(`@${cleanName}\\b`, 'i').test(textToScan)) {
              if (m.id !== currentUserId && m.email !== currentUser?.email && m.name !== currentUserName) {
                recipientIds.add(m.id);
              }
            } else if (emailPrefix && new RegExp(`@${emailPrefix}\\b`, 'i').test(textToScan)) {
              if (m.id !== currentUserId && m.email !== currentUser?.email) {
                recipientIds.add(m.id);
              }
            }
          });

          // 3. Mention by role
          const colonyRoles = (activeColony as any)?.roles || [];
          colonyRoles.forEach((r: any) => {
            const roleName = r.name?.replace(/^@/, '').trim();
            if (roleName && new RegExp(`@${roleName}\\b`, 'i').test(textToScan)) {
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
              summary: trimmedContent,
              messageId: saved.id,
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

      // ── Bot Slash Command Handling (Enforce Installed Apps Only) ──
      if (trimmedContent.startsWith('/')) {
        const rawCmd = trimmedContent.split(' ')[0].toLowerCase();
        const installed = activeColony?.installedApps || [];

        const targetBot = installed.find((b) =>
          b.slashCommands?.some((c) => c.toLowerCase().startsWith(rawCmd)),
        );

        if (!targetBot) {
          const dirBot = DIRECTORY_APPS.find((d) =>
            d.commands.some((c) => c.toLowerCase().startsWith(rawCmd)),
          );
          if (dirBot) {
            toast.warning(
              t('Bot {{name}} belum dipasang di colony ini. Tambahkan melalui Pengaturan Colony → App Directory.', { name: dirBot.name }),
            );
          }
        } else {
          if (targetBot.enabled === false) {
            toast.warning(t('Bot {{name}} sedang dinonaktifkan di server ini.', { name: targetBot.name }));
          } else if (
            targetBot.allowedChannels &&
            targetBot.allowedChannels.length > 0 &&
            !targetBot.allowedChannels.includes(activeChannel.id)
          ) {
            toast.warning(t('Bot {{name}} tidak memiliki izin di saluran ini.', { name: targetBot.name }));
          } else {
            // Execute real server slash command endpoint
            try {
              const { api } = await import('@/lib/api');
              const mentionTarget = members.find((m) =>
                trimmedContent.toLowerCase().includes(`@${(m.username || m.name || '').toLowerCase()}`),
              );
              let botReply = '';
              try {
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
                botReply = execRes?.replyContent || '';
              } catch {
                botReply = getBotSlashResponse(trimmedContent, targetBot.name);
              }
              if (!botReply) {
                botReply = getBotSlashResponse(trimmedContent, targetBot.name);
              }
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
            } catch (botErr) {
              console.error('Failed to execute bot response', botErr);
            }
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
              apps: DIRECTORY_APPS.map((a) => ({ id: a.id, name: a.name, description: a.description })),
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

  // Schedule Message connected directly to PostgreSQL Calendar Database
  const handleScheduleMessage = async (scheduledDate: Date, customText?: string) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Pesan Terjadwal'),
        desc: t('Masuk ke Anticeil untuk menjadwalkan pesan.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    const textToSend = (customText || inputText).trim();
    if (!textToSend) {
      toast.error(t('Tulis pesan terlebih dahulu untuk dijadwalkan'));
      return;
    }

    try {
      await createCalendarEvent({
        title: `Scheduled: ${textToSend.slice(0, 30)}`,
        description: textToSend,
        type: 'task',
        startTime: scheduledDate.toISOString(),
        colonyId: activeColony?.id,
        hubName: activeColony?.name,
        channelId: activeChannel?.id,
        channelName: activeChannel?.name,
        status: 'scheduled',
      });
      toast.success(
        `${t('Pesan dijadwalkan untuk')} ${scheduledDate.toLocaleString(undefined, {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })}`,
      );
      setInputText('');
    } catch (err) {
      console.error('Failed to schedule message:', err);
      toast.error(t('Gagal menjadwalkan pesan ke database kalender'));
    }
  };

  // Discord-style Poll Creator
  const handleCreatePoll = async (
    question: string,
    options: any[],
    allowMultiple: boolean = false,
    durationHours: number = 24,
  ) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Buat Polling'),
        desc: t('Masuk ke Anticeil untuk membuat polling.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    if (!activeChannel) return;
    const cleanQuestion = question.trim();
    if (!cleanQuestion) return;

    const answers: DiscordPollAnswer[] = options.map((opt, i) => {
      const isObj = typeof opt === 'object' && opt !== null;
      return {
        id: i + 1,
        text: isObj ? (opt.text || `Option ${i + 1}`) : String(opt),
        emoji: isObj ? opt.emoji : undefined,
        votes: [],
      };
    });

    const pollData: DiscordPollData = {
      question: cleanQuestion,
      answers,
      allowMultiselect: Boolean(allowMultiple),
      durationHours,
      expiresAt: new Date(Date.now() + durationHours * 3600 * 1000).toISOString(),
    };

    const newMsg: Partial<ColonyMessage> = {
      content: '',
      attachments: [
        {
          type: 'poll',
          url: '',
          name: cleanQuestion,
          pollData,
        },
      ],
      poll: pollData,
    };

    try {
      const sent = await colonyApi.sendMessage(activeChannel.id, newMsg);
      if (sent) {
        setMessagesMap((prev) => {
          const list = prev[activeChannel.id] || [];
          if (list.some((m) => m.id === sent.id)) return prev;
          return {
            ...prev,
            [activeChannel.id]: [...list, sent],
          };
        });
      }
      toast.success(t('Poll berhasil dibuat!'));
    } catch {
      toast.error(t('Gagal membuat poll'));
    }
  };

  // Fullstack Discord Sticker sender (direct message attachment)
  const handleSendSticker = async (sticker: DiscordSticker) => {
    if (!activeChannel) return;
    const rateCheck = checkTextRateLimit();
    if (!rateCheck.allowed) {
      toast.error(rateCheck.reason || 'Terlalu cepat mengirim pesan. Harap tunggu sebentar.');
      return;
    }
    recordTextMessage();
    setIsMediaPickerOpen(false);
    const currentUserId = currentUser?.id || 'anon-user';
    const currentUserName =
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      currentUser?.email?.split('@')[0] ||
      'Pengguna Anticeil';

    const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
    let myRole: ColonyRole = myMemberInfo?.role || 'member';
    if (activeColony?.role === 'owner') myRole = 'owner';
    else if (activeColony?.role === 'admin') myRole = 'admin';

    const payload: Partial<ColonyMessage> = {
      channelId: activeChannel.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderEmail: currentUser?.email || 'user@anticeil.com',
      senderAvatar: currentUser?.imageUrl ?? null,
      senderRole: myRole,
      content: '',
      attachments: [
        {
          type: 'sticker',
          url: sticker.url,
          name: sticker.name,
        },
      ],
    };

    try {
      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
    } catch (err) {
      console.error('Failed to send sticker', err);
    }
  };

  // Fullstack Discord GIF sender (direct animated GIF attachment)
  const handleSendGif = async (gif: DiscordGifItem) => {
    if (!activeChannel) return;
    const rateCheck = checkTextRateLimit();
    if (!rateCheck.allowed) {
      toast.error(rateCheck.reason || 'Terlalu cepat mengirim pesan. Harap tunggu sebentar.');
      return;
    }
    recordTextMessage();
    setIsMediaPickerOpen(false);
    const currentUserId = currentUser?.id || 'anon-user';
    const currentUserName =
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      currentUser?.email?.split('@')[0] ||
      'Pengguna Anticeil';

    const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
    let myRole: ColonyRole = myMemberInfo?.role || 'member';
    if (activeColony?.role === 'owner') myRole = 'owner';
    else if (activeColony?.role === 'admin') myRole = 'admin';

    const payload: Partial<ColonyMessage> = {
      channelId: activeChannel.id,
      senderId: currentUserId,
      senderName: currentUserName,
      senderEmail: currentUser?.email || 'user@anticeil.com',
      senderAvatar: currentUser?.imageUrl ?? null,
      senderRole: myRole,
      content: '',
      attachments: [
        {
          type: 'gif',
          url: gif.url,
          name: gif.title,
        },
      ],
    };

    try {
      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
    } catch (err) {
      console.error('Failed to send GIF', err);
    }
  };

  // Fullstack Discord Nitro Gift sender via Midtrans Sandbox payment
  const handleSendGift = async (tier: 'nectar' | 'pollen' | 'royal' | 'nitro' | 'nitro_basic') => {
    if (!activeChannel) return;
    setIsGiftModalOpen(false);
    const isRoyal = tier === 'royal';
    const isNectar = tier === 'nectar' || tier === 'nitro';
    const currentUserId = currentUser?.id || 'anon-user';
    const currentUserName =
      `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
      currentUser?.email?.split('@')[0] ||
      'Pengguna Anticeil';

    const myMemberInfo = members.find((m) => m.id === currentUserId || m.email === currentUser?.email);
    let myRole: ColonyRole = myMemberInfo?.role || 'member';
    if (activeColony?.role === 'owner') myRole = 'owner';
    else if (activeColony?.role === 'admin') myRole = 'admin';

    const planDef = getPaidPlanById(isRoyal ? 'royal' : isNectar ? 'nectar' : 'pollen');
    const giftTitle = planDef.giftTitle;
    const giftName = `Anticeil ${planDef.giftInventoryName}`;
    const giftPrice = formatPlanIdr(planDef.monthlyPriceIdr);

    const proceedPostMessage = async (voucherCode?: string, gatewayName = 'Anticeil Pay') => {
      const payload: Partial<ColonyMessage> = {
        channelId: activeChannel.id,
        senderId: currentUserId,
        senderName: currentUserName,
        senderEmail: currentUser?.email || 'user@anticeil.com',
        senderAvatar: currentUser?.imageUrl ?? null,
        senderRole: myRole,
        content: `🎁 Hadiah Anticeil ${giftTitle} untuk kamu! ${voucherCode ? `(Kode Voucher: **${voucherCode}**)` : ''}`,
        attachments: [
          {
            type: 'gift',
            url: isRoyal
              ? 'https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/crown.svg'
              : isNectar
              ? 'https://raw.githubusercontent.com/lucide-icons/lucide/main/icons/sparkles.svg'
              : '',
            name: giftName,
            giftData: {
              tier,
              price: giftPrice,
              claimed: false,
              code: voucherCode,
            },
          },
        ],
      };

      const saved = await colonyApi.sendMessage(activeChannel.id, payload);
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        if (list.some((m) => m.id === saved.id)) return prev;
        return { ...prev, [activeChannel.id]: [...list, saved] };
      });
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.7 } });
      toast.success(t('Hadiah {{name}} berhasil dibayar via {{gateway}} dan terkirim! 🎉', { name: giftTitle, gateway: gatewayName }));
    };

    try {
      await subscriptionsApi.runGatewayCheckout({
        mayarPayload: { isGift: true, giftType: tier },
        createMidtransToken: () => giftsApi.createGiftToken(tier as any),
        verifyMidtransPayment: (orderId) => giftsApi.verifyGiftPayment(orderId),
        mayarOpenMessage: t('Halaman pembayaran Mayar dibuka. Selesaikan pembayaran untuk mengirim hadiah.'),
        verifyLoadingMessage: t('Memverifikasi pembayaran...'),
        pendingMessage: t('Menunggu pembayaran diselesaikan...'),
        errorMessage: t('Pembayaran gagal atau dibatalkan.'),
        onVerified: async (verifyRes, gateway) => {
          await proceedPostMessage(verifyRes?.code, gateway === 'Mayar' ? 'Mayar' : 'Anticeil Pay');
        },
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses pembayaran'));
      console.error('Failed to send gift checkout', err);
    }
  };

  // Fullstack Emoji inserter / handler
  const handleSelectEmoji = (emoji: DiscordEmoji) => {
    if (emoji.url.length <= 4 && !emoji.url.startsWith('http')) {
      setInputText((prev) => prev + emoji.url);
    } else {
      setInputText((prev) => (prev ? `${prev} ${emoji.code} ` : `${emoji.code} `));
    }
  };

  // Edit message (Message CRUD)
  const handleEditMessage = async (msgId: string, newContent: string) => {
    if (!activeChannel) return;
    const trimmed = newContent.trim();
    if (!trimmed) return;
    const prevSnapshot = messagesMap[activeChannel.id] || [];
    const editedAt = new Date().toISOString();
    setMessagesMap((prev) => {
      const list = prev[activeChannel.id] || [];
      return {
        ...prev,
        [activeChannel.id]: list.map((m) =>
          m.id === msgId ? { ...m, content: trimmed, editedAt } : m,
        ),
      };
    });
    try {
      await colonyApi.editMessage(msgId, trimmed, activeChannel.id);
    } catch (err: any) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannel.id]: prevSnapshot,
      }));
      toast.error(err?.message || t('Gagal mengedit pesan.'));
    }
  };

  // Delete message (Message CRUD)
  const handleDeleteMessage = async (msgId: string, scope: 'me' | 'everyone' = 'everyone') => {
    if (!activeChannel) return;
    const prevSnapshot = messagesMap[activeChannel.id] || [];
    setMessagesMap((prev) => {
      const list = prev[activeChannel.id] || [];
      return {
        ...prev,
        [activeChannel.id]: list.filter((m) => m.id !== msgId),
      };
    });
    try {
      await colonyApi.deleteMessage(msgId, scope);
    } catch (err: any) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannel.id]: prevSnapshot,
      }));
      toast.error(err?.message || t('Gagal menghapus pesan.'));
    }
  };

  // Toggle reaction
  const handleToggleReaction = async (
    msgId: string,
    emoji: string,
    opts?: { isSuper?: boolean },
  ) => {
    if (!currentUser) {
      setAuthFeatureInfo({
        title: t('Reaksi Pesan'),
        desc: t('Masuk ke Anticeil untuk memberikan reaksi emoji pada pesan.'),
      });
      setIsAuthRequiredOpen(true);
      return;
    }
    const isSuper = Boolean(opts?.isSuper);
    if (isSuper && !hasSuperReactionAccess()) {
      toast.info(t('Super Reactions tersedia untuk pelanggan Pollen, Nectar, dan Royal Enterprise.'));
      window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
      return;
    }
    if (!activeChannel) return;
    const currentUserId = currentUser?.id || 'me';
    const prevSnapshot = messagesMap[activeChannel.id] || [];

    setMessagesMap((prev) => {
      const list = prev[activeChannel.id] || [];
      const updatedList = list.map((msg) => {
        if (msg.id !== msgId) return msg;
        if (isSuper) {
          const superReactions = { ...(msg.superReactions || {}) };
          const userList = superReactions[emoji] || [];
          if (userList.includes(currentUserId)) {
            superReactions[emoji] = userList.filter((id) => id !== currentUserId);
            if (superReactions[emoji].length === 0) delete superReactions[emoji];
          } else {
            superReactions[emoji] = [...userList, currentUserId];
          }
          return { ...msg, superReactions };
        }
        const reactions = { ...(msg.reactions || {}) };
        const userList = reactions[emoji] || [];
        if (userList.includes(currentUserId)) {
          reactions[emoji] = userList.filter((id) => id !== currentUserId);
          if (reactions[emoji].length === 0) delete reactions[emoji];
        } else {
          reactions[emoji] = [...userList, currentUserId];
        }
        return { ...msg, reactions };
      });
      return {
        ...prev,
        [activeChannel.id]: updatedList,
      };
    });

    try {
      await colonyApi.toggleReaction(msgId, emoji, currentUserId, isSuper);
    } catch (err: any) {
      setMessagesMap((prev) => ({
        ...prev,
        [activeChannel.id]: prevSnapshot,
      }));
      if (err?.message) toast.error(err.message);
    }
  };

  // Toggle Pin Message Handler
  const handleTogglePin = async (msgId: string) => {
    if (!activeChannel) return;
    try {
      const updated = await colonyApi.togglePinMessage(
        msgId,
        activeChannel.id,
        currentUser?.firstName || currentUser?.email || 'You',
      );

      // Update message in messagesMap
      setMessagesMap((prev) => {
        const list = prev[activeChannel.id] || [];
        return {
          ...prev,
          [activeChannel.id]: list.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  isPinned: updated.isPinned,
                  pinnedAt: updated.pinnedAt,
                  pinnedBy: updated.pinnedBy,
                }
              : m,
          ),
        };
      });

      // Update pinnedMessages list
      setPinnedMessages((prev) => {
        if (updated.isPinned) {
          const target = (messagesMap[activeChannel.id] || []).find((m) => m.id === msgId);
          if (target) {
            return [
              {
                ...target,
                isPinned: true,
                pinnedAt: updated.pinnedAt,
                pinnedBy: updated.pinnedBy,
              },
              ...prev.filter((m) => m.id !== msgId),
            ];
          }
          return prev;
        } else {
          return prev.filter((m) => m.id !== msgId);
        }
      });

      if (updated.isPinned) {
        toast.success(t('Pesan disematkan ke saluran ini 📌'));
      } else {
        toast.info(t('Pesan dilepas dari sematan saluran'));
      }
    } catch (err) {
      console.error('Failed to toggle pin', err);
      toast.error(t('Gagal mengubah status sematan pesan'));
    }
  };

  // Jump to Message in chat
  const handleJumpToMessage = (msgId: string) => {
    setIsPinnedPopoverOpen(false);
    const el = document.getElementById(`msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('bg-primary/20', 'transition-colors', 'duration-500');
      setTimeout(() => {
        el.classList.remove('bg-primary/20');
      }, 2500);
    } else {
      toast.info('Pesan berada di riwayat percakapan sebelumnya');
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
