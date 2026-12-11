import type { CopilotMode } from '../entities/copilot-db.types';

export function getDewRatePerMinute(mode: CopilotMode): number {
  if (mode === 'warm_up') return 0;
  if (mode === 'interview') return 0.5;
  return 1.0;
}
