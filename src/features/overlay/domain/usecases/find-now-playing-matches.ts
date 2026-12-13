export interface FriendActivitySnapshot {
  friendId: string;
  friendName?: string;
  appId?: string | null;
  appTitle?: string | null;
}

export interface NowPlayingMatch {
  key: string;
  friendId: string;
  friendName?: string;
  appTitle: string;
}

interface FindNowPlayingMatchesParams {
  myAppId?: string | null;
  myAppTitle?: string | null;
  friends: FriendActivitySnapshot[];
}

export function findNowPlayingMatches({
  myAppId,
  myAppTitle,
  friends,
}: FindNowPlayingMatchesParams): NowPlayingMatch[] {
  if (!myAppId) return [];
  return friends
    .filter((friend) => friend.appId && friend.appId === myAppId)
    .map((friend) => ({
      key: `${friend.friendId}:${friend.appId}`,
      friendId: friend.friendId,
      friendName: friend.friendName,
      appTitle: friend.appTitle || myAppTitle || 'Activity',
    }));
}
