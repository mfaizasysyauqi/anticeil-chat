import type { AiToolCall } from '@/shared/contracts/atlas-agent/index';

export interface LocalIntentResult {
  replyText: string;
  toolCalls: AiToolCall[];
}
