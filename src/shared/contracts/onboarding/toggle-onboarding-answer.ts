export function toggleOnboardingAnswer(
  answers: Record<string, string>,
  questionId: string,
  optionId: string,
): Record<string, string> {
  return {
    ...answers,
    [questionId]: answers[questionId] === optionId ? '' : optionId,
  };
}
