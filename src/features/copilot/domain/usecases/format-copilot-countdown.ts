export function formatCopilotCountdown(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '∞';
  const clamped = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(clamped / 60);
  const remainder = clamped % 60;
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}
