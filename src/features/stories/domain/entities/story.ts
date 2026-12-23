export type StoryPrivacy = 'friends' | 'everyone';

export interface StoryReaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface StoryReactionUser {
  userId: string;
  emoji: string;
  reactedAt: string;
}

export interface StoryItem {
  id: string;
  userId: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption: string;
  privacy: StoryPrivacy;
  createdAt: string;
  expiresAt: string;
  viewed: boolean;
  viewCount: number;
  reactions?: StoryReaction[];
  reactionUsers?: StoryReactionUser[];
}

export interface StoryViewerEntry {
  userId: string;
  viewedAt: string;
}

export interface StoryGroup {
  userId: string;
  stories: StoryItem[];
  hasUnseen: boolean;
}

export interface StoryCreatePayload {
  mediaUrl: string;
  mediaKey?: string;
  mediaType: 'image' | 'video';
  caption?: string;
  privacy?: StoryPrivacy;
}
