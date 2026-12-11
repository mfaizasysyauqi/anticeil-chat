import React from 'react';
import { Socket } from 'socket.io-client';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

export type TranslateFn = (text: string, params?: Record<string, any>) => string;

export interface UseWatchTogetherActionsOptions {
  channelId: string;
  socket: Socket | null;
  currentUserName: string;
  currentUser?: any;
  canEdit: boolean;
  isMeHost: boolean;
  allowEveryoneEdit: boolean;
  ytVideos: YouTubeVideoItem[];
  ytPlaylist: YouTubeVideoItem[];
  ytSearchQuery: string;
  activeVideoId: string | null;
  setActiveVideoId: (videoId: string | null) => void;
  setIsExpandedVideo: (expanded: boolean) => void;
  setYtPlaylist: React.Dispatch<React.SetStateAction<YouTubeVideoItem[]>>;
  setYtSearchQuery: (query: string) => void;
  setSubmittedSearchQuery: (query: string) => void;
  setSearchTriggerCount: React.Dispatch<React.SetStateAction<number>>;
  ignoreLocalStateChangeUntilRef: React.MutableRefObject<number>;
  initialSeekTimeRef: React.MutableRefObject<number>;
  ytPlaylistRef: React.MutableRefObject<YouTubeVideoItem[]>;
  handleSelectVideoRef: React.MutableRefObject<(video: YouTubeVideoItem) => void>;
  setHostUserId: (userId: string) => void;
  setHostUserName: (userName: string) => void;
  setHostUserAvatar: (avatar: string | null) => void;
  setIsHostMenuOpen: (open: boolean) => void;
  setAllowEveryoneEdit: (allow: boolean) => void;
}

export interface WatchTogetherPlaylistActions {
  handleSelectVideo: (video: YouTubeVideoItem) => void;
  handleAddToQueue: (e: React.MouseEvent, video: YouTubeVideoItem) => void;
  handleReorderPlaylist: (newPlaylist: YouTubeVideoItem[]) => void;
  handleRemovePlaylistItem: (index: number, item: YouTubeVideoItem) => void;
  handlePlayNext: (index: number, item: YouTubeVideoItem) => void;
}

export interface WatchTogetherHostActions {
  handlePlayYouTubeUrl: (urlOrQuery: string) => void;
  handleSearchSubmit: (e?: React.FormEvent) => void;
  handleTransferHost: (participant: any) => void;
  handleClaimHost: () => void;
  handleToggleAllowEveryone: () => void;
}
