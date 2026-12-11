import type { AiToolCall } from '../types';

export interface LocalIntentResult {
  replyText: string;
  toolCalls: AiToolCall[];
}
