export interface YouTubeVideoItem {
  id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration: string;
  views?: string;
  uploadedAt?: string;
  addedBy?: string;
}

export interface ChannelWatchStateCache {
  videoId: string | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  playlist?: YouTubeVideoItem[];
  hostUserId?: string;
  hostUserName?: string;
  hostUserAvatar?: string | null;
  allowEveryoneEdit?: boolean;
}

export const channelWatchStateCache = new Map<string, ChannelWatchStateCache>();
export const stoppedActivityChannelIds = new Set<string>();

export function clearChannelWatchCache(channelId?: string) {
  if (channelId) {
    stoppedActivityChannelIds.add(channelId);
    channelWatchStateCache.delete(channelId);
  } else {
    channelWatchStateCache.clear();
    stoppedActivityChannelIds.clear();
  }
}
