export function formatRecentInterviewHistory(
  recentHistory?: Array<{ question: string; answer: string; speaker?: string }>
): string {
  return Array.isArray(recentHistory)
    ? recentHistory
        .slice(0, 4)
        .reverse()
        .map((h) => `Q (${h.speaker || 'Interviewer'}): ${h.question}\nA: ${String(h.answer || '').slice(0, 500)}`)
        .join('\n---\n')
    : '';
}
