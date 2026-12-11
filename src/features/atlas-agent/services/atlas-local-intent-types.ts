import type { AiToolCall } from '@/features/atlas-agent/domain/entities/index';

export interface LocalIntentResult {
  replyText: string;
  toolCalls: AiToolCall[];
}
