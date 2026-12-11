import type { MessageRequestItem } from '../entities/index';

export function summarizeMessageRequests(requests: MessageRequestItem[]): {
  pendingCount: number;
  spamCount: number;
} {
  return {
    pendingCount: requests.filter((request) => !request.isSpam).length,
    spamCount: requests.filter((request) => request.isSpam).length,
  };
}
