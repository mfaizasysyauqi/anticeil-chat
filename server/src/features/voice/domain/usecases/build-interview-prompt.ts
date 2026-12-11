export function buildInterviewPrompt({
  replyLang,
  roleTitle,
  candidateBio,
  historyContext,
  speaker,
  question,
}: {
  replyLang: string;
  roleTitle: string;
  candidateBio: string;
  historyContext: string;
  speaker: string;
  question: string;
}): string {
  return [
    `Target Language: ${replyLang} (match the language of the interviewer's question if different).`,
    roleTitle ? `Target Role: ${roleTitle}` : '',
    candidateBio ? `Candidate Background / CV / JD:\n${candidateBio}` : '',
    historyContext ? `Previous Interview Context:\n${historyContext}` : '',
    `Detected Speaker: ${speaker}`,
    'Format:',
    '1. **Poin Inti** (2-3 concise scannable bullets)',
    '2. **Draft Jawaban Siap Ucap** (natural spoken answer; use STAR method for behavioral questions, concrete metrics/architecture for technical questions)',
    `Current Question / Context: "${question}"`,
  ]
    .filter(Boolean)
    .join('\n\n');
}
