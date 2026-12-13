import { describe, expect, it } from 'bun:test';
import { findNowPlayingMatches } from '../../src/features/overlay/domain/usecases/find-now-playing-matches';

describe('findNowPlayingMatches', () => {
  it('matches a friend playing the same app', () => {
    const matches = findNowPlayingMatches({
      myAppId: 'chess',
      myAppTitle: 'Anticeil Chess',
      friends: [
        { friendId: 'friend-1', friendName: 'Ayu', appId: 'chess', appTitle: 'Chess' },
      ],
    });

    expect(matches).toHaveLength(1);
    expect(matches[0].key).toBe('friend-1:chess');
    expect(matches[0].friendName).toBe('Ayu');
    expect(matches[0].appTitle).toBe('Chess');
  });

  it('ignores friends playing another app', () => {
    const matches = findNowPlayingMatches({
      myAppId: 'chess',
      friends: [{ friendId: 'friend-1', appId: 'whiteboard' }],
    });

    expect(matches).toHaveLength(0);
  });

  it('ignores friends with no activity', () => {
    const matches = findNowPlayingMatches({
      myAppId: 'chess',
      friends: [{ friendId: 'friend-1', appId: null }],
    });

    expect(matches).toHaveLength(0);
  });

  it('matches nothing when the user has no running activity', () => {
    const matches = findNowPlayingMatches({
      myAppId: null,
      friends: [{ friendId: 'friend-1', appId: 'chess' }],
    });

    expect(matches).toHaveLength(0);
  });

  it('falls back to the local activity title', () => {
    const matches = findNowPlayingMatches({
      myAppId: 'chess',
      myAppTitle: 'Anticeil Chess',
      friends: [{ friendId: 'friend-1', appId: 'chess' }],
    });

    expect(matches[0].appTitle).toBe('Anticeil Chess');
  });

  it('returns one match per friend', () => {
    const matches = findNowPlayingMatches({
      myAppId: 'chess',
      friends: [
        { friendId: 'friend-1', appId: 'chess' },
        { friendId: 'friend-2', appId: 'chess' },
        { friendId: 'friend-3', appId: 'whiteboard' },
      ],
    });

    expect(matches.map((match) => match.friendId)).toEqual(['friend-1', 'friend-2']);
  });
});
