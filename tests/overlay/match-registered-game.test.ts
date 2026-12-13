import { describe, expect, it } from 'bun:test';
import { matchRegisteredGame } from '../../src/features/overlay/domain/usecases/match-registered-game';

const minecraft = { id: 'game-1', name: 'Minecraft', enabled: true, icon: '⛏️' };
const valorant = { id: 'game-2', name: 'Valorant', enabled: true };
const vscode = { id: 'game-3', name: 'Visual Studio Code', enabled: true };

describe('matchRegisteredGame', () => {
  it('matches an exact process name', () => {
    const match = matchRegisteredGame({
      games: [minecraft],
      processes: ['Minecraft.exe', 'explorer.exe'],
    });

    expect(match?.game.id).toBe('game-1');
    expect(match?.processName).toBe('Minecraft.exe');
  });

  it('ignores disabled games', () => {
    const match = matchRegisteredGame({
      games: [{ ...valorant, enabled: false }],
      processes: ['VALORANT.exe'],
    });

    expect(match).toBeNull();
  });

  it('ignores unrelated processes', () => {
    const match = matchRegisteredGame({
      games: [valorant],
      processes: ['chrome.exe', 'notepad.exe'],
    });

    expect(match).toBeNull();
  });

  it('matches by containment in both directions', () => {
    const match = matchRegisteredGame({
      games: [vscode],
      processes: ['Code.exe'],
    });

    expect(match?.game.id).toBe('game-3');
  });

  it('does not match the app itself for short game names', () => {
    const match = matchRegisteredGame({
      games: [{ id: 'short', name: 'App', enabled: true }],
      processes: ['app.exe'],
    });

    expect(match).toBeNull();
  });

  it('returns null without games or processes', () => {
    expect(matchRegisteredGame({ games: [], processes: ['Minecraft.exe'] })).toBeNull();
    expect(matchRegisteredGame({ games: [minecraft], processes: [] })).toBeNull();
  });
});
