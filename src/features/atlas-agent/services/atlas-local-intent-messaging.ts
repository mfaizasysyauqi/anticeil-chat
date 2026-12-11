import type { AiSystemContext, AiToolCall } from '@/features/atlas-agent/domain/entities/index';
import type { LocalIntentResult } from './atlas-local-intent-types';

export function buildMessagingIntent(
  prompt: string,
  context: AiSystemContext,
): LocalIntentResult | null {
  const toolCalls: AiToolCall[] = [];

  const channelMatch =
    prompt.match(/(?:kirim|post|balas|pesan)\s+(?:ke\s+)?(?:channel|saluran\s+)?#?([a-zA-Z0-9_-]+)\s+(?:di|pada|colony\s+)?([a-zA-Z0-9_-]+)?(?:\s*:\s*|\s+bilang\s+|\s+isi\s+)(.+)/i) ||
    prompt.match(/(?:kirim|post)\s+(?:ke\s+colony\s+)?([a-zA-Z0-9_-]+)\s+(?:channel|saluran\s+)?#?([a-zA-Z0-9_-]+)(?:\s*:\s*|\s+bilang\s+|\s+isi\s+)(.+)/i);

  if (channelMatch) {
    const rawColony = channelMatch[2] || context.colonies[0]?.name || 'default';
    const rawChannel = channelMatch[1] || 'general';
    const content = channelMatch[3]?.trim() || '';

    // match against real colonies
    const matchedColony = context.colonies.find(
      (c) => c.name.toLowerCase().includes(rawColony.toLowerCase()) || rawColony.toLowerCase().includes(c.name.toLowerCase()),
    ) || context.colonies[0];

    const matchedChannel = context.channels.find(
      (ch) => ch.name.toLowerCase().includes(rawChannel.toLowerCase()) || rawChannel.toLowerCase().includes(ch.name.toLowerCase()),
    ) || { name: rawChannel };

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
