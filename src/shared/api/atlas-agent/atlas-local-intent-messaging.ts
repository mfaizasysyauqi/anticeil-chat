import type { AiSystemContext, AiToolCall } from '@/shared/contracts/atlas-agent/index';
import type { LocalIntentResult } from './atlas-local-intent-types';

export function buildMessagingIntent(
  prompt: string,
  context: AiSystemContext,
): LocalIntentResult | null {
  const toolCalls: AiToolCall[] = [];

  const channelMatch =
    prompt.match(/(?:kirim|post|balas|pesan)\s+(?:ke\s+)?(?:channel|saluran\s+)?#([a-zA-Z0-9_-]+)\s+(?:di|pada|colony\s+)([a-zA-Z0-9_-]+)(?:\s*:\s*|\s+bilang\s+|\s+isi\s+)(.+)/i) ||
    prompt.match(/(?:kirim|post)\s+(?:ke\s+colony\s+)([a-zA-Z0-9_-]+)\s+(?:channel|saluran\s+)?#([a-zA-Z0-9_-]+)(?:\s*:\s*|\s+bilang\s+|\s+isi\s+)(.+)/i);

  if (channelMatch) {
    const isColonyFirst = /(?:kirim|post)\s+(?:ke\s+colony\s+)/i.test(channelMatch[0]);
    const rawColony = (isColonyFirst ? channelMatch[1] : channelMatch[2])?.trim();
    const rawChannel = (isColonyFirst ? channelMatch[2] : channelMatch[1])?.trim();
    const content = channelMatch[3]?.trim() || '';

    if (!rawColony || !rawChannel || !content) {
      return null;
    }

    const matchedColony = context.colonies.find(
      (c) => c.name.toLowerCase() === rawColony.toLowerCase() || c.name.toLowerCase().includes(rawColony.toLowerCase()),
    );
    if (!matchedColony) {
      return null;
    }

    const colonyChannels = context.channels.filter(
      (ch) => !ch.colonyId || ch.colonyId === matchedColony.id,
    );
    const matchedChannel = colonyChannels.find(
      (ch) => ch.name.toLowerCase() === rawChannel.toLowerCase(),
    );
    if (!matchedChannel) {
      return null;
    }

    toolCalls.push({
      id: `call_${Date.now()}_ch`,
      type: 'function',
      function: {
        name: 'send_colony_channel_message',
        arguments: JSON.stringify({
          colonyName: matchedColony?.name || rawColony,
          channelName: matchedChannel?.name || rawChannel,
          content,
        }),
      },
      parsedArgs: {
        colonyName: matchedColony?.name || rawColony,
        channelName: matchedChannel?.name || rawChannel,
        content,
      },
      status: 'pending',
    });

    return {
      replyText: `Saya telah menyiapkan pengiriman pesan ke saluran **#${matchedChannel?.name || rawChannel}** di colony **${matchedColony?.name || rawColony}**. Silakan konfirmasi kartu di bawah ini:`,
      toolCalls,
    };
  }

  const dmMatch =
    prompt.match(/(?:kirim|balas)\s+(?:dm|pesan\s+langsung|pesan)?\s*(?:ke|kepada)?\s*@?([a-zA-Z0-9_.-]+)(?:\s*:\s*|\s+bilang\s+|\s+isi\s+|\s+)(.+)/i);

  if (dmMatch) {
    const rawRecipient = dmMatch[1];
    const content = dmMatch[2]?.trim() || '';

    const matchedFriend = context.friends.find(
      (f) =>
        f.name.toLowerCase().includes(rawRecipient.toLowerCase()) ||
        f.username?.toLowerCase().includes(rawRecipient.toLowerCase()),
    );

    const recipientName = matchedFriend?.name || rawRecipient;

    toolCalls.push({
      id: `call_${Date.now()}_dm`,
      type: 'function',
      function: {
        name: 'send_direct_message',
        arguments: JSON.stringify({
          recipient: recipientName,
          content,
        }),
      },
      parsedArgs: {
        recipient: recipientName,
        content,
      },
      status: 'pending',
    });

    return {
      replyText: `Siap! Saya telah menyiapkan pesan langsung (DM) untuk **${recipientName}**. Periksa detail di bawah sebelum mengirim:`,
      toolCalls,
    };
  }

  return null;
}
