import { useState, useRef } from 'react';
import { channelWatchStateCache, type YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';

export interface UseWatchTogetherStateParams {
  channelId: string;
  currentUser?: any;
  currentUserName: string;
  participants?: any[];
}

export function useWatchTogetherState({
  channelId,
  currentUser,
  currentUserName,
  participants = [],
}: UseWatchTogetherStateParams) {
  const cachedState = channelWatchStateCache.get(channelId);
  const initialUrlVideoId = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('v') || new URLSearchParams(window.location.search).get('videoId')
    : null;
  const [activeVideoId, setActiveVideoId] = useState<string | null>(
    () => cachedState?.videoId || initialUrlVideoId || null,
  );
  const [ytSearchQuery, setYtSearchQuery] = useState('');
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState('');
  const [searchTriggerCount, setSearchTriggerCount] = useState(0);
  const [ytCategory, _setYtCategory] = useState<string>('semua');
  const [isExpandedVideo, setIsExpandedVideo] = useState(false);
  const [isExpandedPlaylistOpen, setIsExpandedPlaylistOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'browse' | 'playlist'>('browse');

  const [hostUserId, setHostUserId] = useState<string>(
    () => cachedState?.hostUserId || currentUser?.id || 'me',
  );
  const [hostUserName, setHostUserName] = useState<string>(
    () => cachedState?.hostUserName || currentUserName || 'You',
  );
  const [hostUserAvatar, setHostUserAvatar] = useState<string | null>(
    () => cachedState?.hostUserAvatar ?? (currentUser?.imageUrl || currentUser?.avatar || null),
  );
  const [allowEveryoneEdit, setAllowEveryoneEdit] = useState<boolean>(
    () => cachedState?.allowEveryoneEdit ?? true,
  );
  const [isHostMenuOpen, setIsHostMenuOpen] = useState(false);

  const isMeHost = !hostUserId || hostUserId === currentUser?.id || hostUserId === 'me';
  const canEdit = allowEveryoneEdit || isMeHost;

  const [ytPlaylist, setYtPlaylist] = useState<YouTubeVideoItem[]>(() => cachedState?.playlist || []);
  const ytPlaylistRef = useRef<YouTubeVideoItem[]>(ytPlaylist);
  ytPlaylistRef.current = ytPlaylist;

  const isMeHostRef = useRef(isMeHost);
  isMeHostRef.current = isMeHost;
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const activeVideoIdRef = useRef(activeVideoId);
  activeVideoIdRef.current = activeVideoId;
  const participantsRef = useRef(participants);
  participantsRef.current = participants;
  const hostUserIdRef = useRef(hostUserId);
  hostUserIdRef.current = hostUserId;
  const hostUserNameRef = useRef(hostUserName);
  hostUserNameRef.current = hostUserName;
  const hostUserAvatarRef = useRef(hostUserAvatar);
  hostUserAvatarRef.current = hostUserAvatar;
  const allowEveryoneEditRef = useRef(allowEveryoneEdit);
  allowEveryoneEditRef.current = allowEveryoneEdit;

  const handleSelectVideoRef = useRef<(video: YouTubeVideoItem) => void>(() => {});

  return {
    cachedState,
    initialUrlVideoId,
    activeVideoId,
    setActiveVideoId,
    ytSearchQuery,
    setYtSearchQuery,
    submittedSearchQuery,
    setSubmittedSearchQuery,
    searchTriggerCount,
    setSearchTriggerCount,
    ytCategory,
    _setYtCategory,
    isExpandedVideo,
    setIsExpandedVideo,
    isExpandedPlaylistOpen,
    setIsExpandedPlaylistOpen,
    mobileTab,
    setMobileTab,
    hostUserId,
    setHostUserId,
    hostUserName,
    setHostUserName,
    hostUserAvatar,
    setHostUserAvatar,
    allowEveryoneEdit,
    setAllowEveryoneEdit,
    isHostMenuOpen,
    setIsHostMenuOpen,
    isMeHost,
    canEdit,
    ytPlaylist,
    setYtPlaylist,
    ytPlaylistRef,
    isMeHostRef,
    canEditRef,
    activeVideoIdRef,
    participantsRef,
    hostUserIdRef,
    hostUserNameRef,
    hostUserAvatarRef,
    allowEveryoneEditRef,
    handleSelectVideoRef,
  };
}
