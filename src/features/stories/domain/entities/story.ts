export type StoryPrivacy = 'friends' | 'everyone';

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
  mediaType: 'image' | 'video';
  caption?: string;
  privacy?: StoryPrivacy;
}
