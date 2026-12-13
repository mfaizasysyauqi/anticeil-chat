export interface DetectableGame {
  id: string;
  name: string;
  enabled: boolean;
  icon?: string;
}

export interface RunningGameMatch {
  game: DetectableGame;
  processName: string;
}

interface MatchRegisteredGameParams {
  games: DetectableGame[];
  processes: string[];
}

const SELF_PROCESS_NAMES = new Set(['app', 'anticeil']);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/\.exe$/, '')
    .replace(/[^a-z0-9]/g, '');
}

export function matchRegisteredGame({
  games,
  processes,
}: MatchRegisteredGameParams): RunningGameMatch | null {
  const normalizedProcesses = processes
    .map((processName) => ({ processName, normalized: normalize(processName) }))
    .filter(
      (entry) =>
        entry.normalized.length > 2 && !SELF_PROCESS_NAMES.has(entry.normalized),
    );

  for (const game of games) {
    if (!game.enabled) continue;
    const normalizedGame = normalize(game.name);
    if (normalizedGame.length <= 2) continue;

    const found = normalizedProcesses.find(
      ({ normalized }) =>
        normalized === normalizedGame ||
        normalized.includes(normalizedGame) ||
        (normalized.length >= 4 && normalizedGame.includes(normalized)),
    );
    if (found) {
      return { game, processName: found.processName };
    }
  }

  return null;
}
