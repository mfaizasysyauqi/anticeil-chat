import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import type { ColonyMessage, DiscordPollAnswer, DiscordPollData } from '@/core/types';
import type { UseMessageActionsOptions } from '@/features/chat/presentation/hooks/message-actions/types';

export function useMessageSchedule(options: UseMessageActionsOptions) {
  const { currentUser, activeChannel, activeColony, inputText, setInputText, setMessagesMap, setAuthFeatureInfo, setIsAuthRequiredOpen, createCalendarEvent, t } = options;

  const sendPollMutation = useMutation({
    mutationFn: (params: { channelId: string; message: Partial<ColonyMessage> }) =>
      messageApi.sendMessage(params.channelId, params.message),
  });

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
      const sent = await sendPollMutation.mutateAsync({
        channelId: activeChannel.id,
        message: newMsg,
      });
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

  return { handleScheduleMessage, handleCreatePoll };
}
