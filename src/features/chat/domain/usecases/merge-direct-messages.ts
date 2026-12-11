import type { ColonyMessage } from '../entities/chat-types';

export function mergeDirectMessages(
  results: Array<ColonyMessage[] | null | undefined>,
): ColonyMessage[] {
  const merged: ColonyMessage[] = [];
  const seen = new Set<string>();
  results.forEach((result) => {
    if (Array.isArray(result)) {
      result.forEach((message) => {
        if (message && message.id && !seen.has(message.id)) {
          seen.add(message.id);
          merged.push(message);
        }
      });
    }
  });
  merged.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  return merged;
}
