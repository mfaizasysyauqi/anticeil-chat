import { useEffect, useMemo, useState } from 'react';
import type { ColonyMessage, DiscordPollData } from '@/features/chat/domain/entities/chat-types';

export function useMessageItemPoll({
  msg,
  t,
}: {
  msg: ColonyMessage;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const pollData = useMemo<DiscordPollData | null>(() => {
    if (msg.poll) return msg.poll;
    const pollAtt = msg.attachments?.find((a) => a.type === 'poll' && a.pollData);
    if (pollAtt?.pollData) return pollAtt.pollData;

    if (msg.content && msg.content.includes('POLL:')) {
      const lines = msg.content.split('\n').map((l) => l.trim()).filter(Boolean);
      const qLine = lines.find((l) => l.includes('POLL:'));
      if (qLine) {
        const qMatch = qLine.match(/📊?\s*\*\*?POLL:\s*(.*?)\*\*?/i);
        const question = qMatch ? qMatch[1].trim() : t('Jajak Pendapat');
        const answerLines = lines.filter((l) => /^[0-9️⃣🔟▫️]+\s+/.test(l));
        if (answerLines.length >= 2) {
          const answers = answerLines.map((l, i) => {
            const clean = l.replace(/^[0-9️⃣🔟▫️]+\s+/, '').trim();
            return { id: i + 1, text: clean, votes: [] };
          });
          return {
            question,
            answers,
            allowMultiselect: false,
            durationHours: 24,
          };
        }
      }
    }
    return null;
  }, [msg.poll, msg.attachments, msg.content]);

  const [currentPoll, setCurrentPoll] = useState<DiscordPollData | null>(pollData);

  useEffect(() => {
    setCurrentPoll(pollData);
  }, [pollData]);

  return { currentPoll, setCurrentPoll };
}
