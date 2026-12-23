export type StoryPrivacy = 'friends' | 'everyone';

export interface StoryReaction {
  emoji: string;
  count: number;
  mine: boolean;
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
