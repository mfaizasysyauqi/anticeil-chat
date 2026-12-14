export interface MemoryPromptSource {
  id: string;
  content: string;
  pinned?: boolean;
}

export function selectRelevantMemories<T extends MemoryPromptSource>(
  memories: T[],
  query: string,
  maxItems = 40,
): T[] {
  if (memories.length <= maxItems) return memories;

  const words = new Set(
    query
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 4),
  );

  const scored = memories.map((memory, index) => {
    const content = memory.content.toLowerCase();
    let score = memory.pinned ? 100 : 0;
    for (const word of words) {
      if (content.includes(word)) score += 5;
    }
    return { memory, score, index };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, maxItems).map((entry) => entry.memory);
}
