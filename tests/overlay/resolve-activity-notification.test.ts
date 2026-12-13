import { describe, expect, it } from 'bun:test';
import { resolveActivityNotification } from '../../src/features/overlay/domain/usecases/resolve-activity-notification';

describe('resolveActivityNotification', () => {
  it('marks the same running activity as now-playing', () => {
    const result = resolveActivityNotification({
      appId: 'chess',
      appTitle: 'Anticeil Chess',
      currentActivityAppId: 'chess',
    });

    expect(result.category).toBe('now-playing');
    expect(result.isSameActivity).toBe(true);
    expect(result.appTitle).toBe('Anticeil Chess');
  });

  it('keeps a different activity as game-activity', () => {
    const result = resolveActivityNotification({
      appId: 'whiteboard',
      appTitle: 'Jamspace Whiteboard',
      currentActivityAppId: 'chess',
    });

    expect(result.category).toBe('game-activity');
    expect(result.isSameActivity).toBe(false);
  });

  it('keeps game-activity when nothing is running locally', () => {
    const result = resolveActivityNotification({
      appId: 'chess',
      appTitle: 'Anticeil Chess',
      currentActivityAppId: null,
    });

    expect(result.category).toBe('game-activity');
    expect(result.isSameActivity).toBe(false);
  });

  it('falls back to the app id for the title', () => {
    const result = resolveActivityNotification({ appId: 'watch-together' });

    expect(result.appTitle).toBe('watch-together');
  });

  it('falls back to a generic title without any app information', () => {
    const result = resolveActivityNotification({});

    expect(result.appTitle).toBe('Activity');
    expect(result.category).toBe('game-activity');
  });
});
