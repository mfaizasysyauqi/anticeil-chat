import type { AiMessage } from '@/shared/contracts/atlas-agent/index';

const MAX_TITLE_LENGTH = 36;

export function deriveSessionTitle(messages: AiMessage[]): string | undefined {
  const firstUserMessage = messages.find((message) => message.role === 'user');
  if (!firstUserMessage) return undefined;
  const { content } = firstUserMessage;
  return content.slice(0, MAX_TITLE_LENGTH) + (content.length > MAX_TITLE_LENGTH ? '...' : '');
}
