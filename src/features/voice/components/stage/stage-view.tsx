import { useState, useEffect, useMemo } from 'react';
import {
  Podcast,
  Mic,
  MicOff,
  Calendar,
  Users,
  Hand,
  MessageSquare,
  Shield,
  ChevronRight,
} from 'lucide-react';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/lib/layout-constants';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { MediumDialog } from '@/components/ui/medium-dialog';
import { SmallDialog } from '@/components/ui/small-dialog';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useTranslation } from '@/core/i18n';
import { useCallWebRTC } from '../../hooks/use-call-webrtc';
import { LocalVideoView, RemoteVideoView, RemoteAudioView, ScreenVideoView } from '../video-views';
import { ambientSynth } from './stage-ambient-synth';
import type { StageParticipant, StageViewProps } from './stage-types';
import { StageControlDock } from './stage-control-dock';


export function StageView({
  channel,
  activeColony,
  currentUser,
  socket,
  isPlusOrAbove = false,
  onOpenServerEvents,
  onDisconnect,
  onToggleChat,
  isChatOpen = false,
}: StageViewProps) {
  const { t } = useTranslation();
  const userName =
    currentUser?.firstName ||
    currentUser?.email?.split('@')[0] ||
    activeColony?.name ||
    'zmsta';

  // Check if current user is owner or moderator
  const isColonyAdminOrOwner = useMemo(() => {
    if (!currentUser?.id) return false;
    if (activeColony?.ownerId && activeColony.ownerId === currentUser.id) return true;
    const role = (currentUser as any)?.role;
    return role === 'owner' || role === 'admin' || role === 'moderator';
  }, [activeColony?.ownerId, currentUser]);

  // Stage Status ('waiting' | 'live') & Topic
  const initialTopic = channel.topic || channel.description || `Diskusi #${channel.name}`;
  const [stageStatus, setStageStatus] = useState<'waiting' | 'live'>('waiting');
  const [stageTopic, setStageTopic] = useState<string>(initialTopic);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [stageNotifMode, setStageNotifMode] = useState<'all' | 'mentions' | 'muted'>(() => {
    try {
      const saved = localStorage.getItem('anticeil_stage_notif_mode');
      return saved === 'all' || saved === 'muted' ? saved : 'mentions';
    } catch {
      return 'mentions';
    }
  });
  const [showOwnCamera, setShowOwnCamera] = useState<boolean>(() => {
    try {
      return localStorage.getItem('anticeil_stage_show_own_camera') !== 'false';
    } catch {
      return true;
    }
  });
  const [showMessagePreviews, setShowMessagePreviews] = useState<boolean>(() => {
    try {
      return localStorage.getItem('anticeil_stage_msg_previews') !== 'false';
    } catch {
      return true;
    }
  });
  const [userRole, setUserRole] = useState<'moderator' | 'speaker' | 'audience'>(
    isColonyAdminOrOwner ? 'moderator' : 'audience',
  );

  // Raised hands & speaker promote lists tracked via socket / backend
  const [raisedHandUserIds, setRaisedHandUserIds] = useState<Set<string>>(new Set());
  const [speakerUserIds, setSpeakerUserIds] = useState<Set<string>>(new Set());

  // Modals State
  const [isStartStageModalOpen, setIsStartStageModalOpen] = useState(false);
  const [isEndStageModalOpen, setIsEndStageModalOpen] = useState(false);
  const [isChangeTopicModalOpen, setIsChangeTopicModalOpen] = useState(false);
  const [newTopicInput, setNewTopicInput] = useState(initialTopic);
  const [notifyEveryone, setNotifyEveryone] = useState(true);

  // 1. Fullstack WebRTC Call & Audio Hook
  const {
    localStream,
    isMuted,
    isVideoOff,
    isScreenSharing,
    isSpeakingLocal,
    participants,
    isAnyoneScreenSharing,
    activeScreenStream,
    handleToggleMute,
    handleToggleVideo,
    handleToggleScreenShare,
  } = useCallWebRTC({
    channel,
    activeColony,
    currentUser,
    isPlusOrAbove: !!isPlusOrAbove,
    socket: socket ?? null,
    isCallActive: stageStatus === 'live',
  });

  // 2. Load Stage State from PostgreSQL Database
  useEffect(() => {
    let isMounted = true;
    api
      .get(`/v1/colony/channels/${channel.id}/stage`)
      .then((res: any) => {
        if (isMounted && res) {
          if (res.status === 'live' || res.status === 'waiting') {
            setStageStatus(res.status);
          }
          if (res.topic) {
            setStageTopic(res.topic);
            setNewTopicInput(res.topic);
          }
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [channel.id]);

  // 3. Realtime Socket Stage Events Listener
  useEffect(() => {
    if (!socket) return;
    const handleStageEvent = (event: any) => {
      if (!event || event.channelId !== channel.id) return;
      if (event.action === 'STAGE_START') {
        setStageStatus('live');
        if (event.topic) {
          setStageTopic(event.topic);
          setNewTopicInput(event.topic);
        }
        toast.info(t('Stage telah dimulai: {{topic}}', { topic: event.topic || channel.name }));
      } else if (event.action === 'STAGE_END') {
        setStageStatus('waiting');
        toast.info(t('Stage telah diakhiri oleh moderator'));
      } else if (event.action === 'STAGE_TOPIC_CHANGE') {
        if (event.topic) {
          setStageTopic(event.topic);
          setNewTopicInput(event.topic);
        }
      } else if (event.action === 'STAGE_HAND_RAISE') {
        setRaisedHandUserIds((prev) => {
          const next = new Set(prev);
          if (event.isHandRaised) {
            next.add(event.userId);
          } else {
            next.delete(event.userId);
          }
          return next;
        });
      } else if (event.action === 'STAGE_SPEAKER_PROMOTE') {
        if (event.userId === currentUser?.id) {
          setUserRole('speaker');
          toast.success(t('Anda telah dipromosikan menjadi pembicara!'));
        }
        setSpeakerUserIds((prev) => new Set([...prev, event.userId]));
      } else if (event.action === 'STAGE_SPEAKER_DEMOTE') {
        if (event.userId === currentUser?.id) {
          setUserRole('audience');
          toast.info(t('Anda kembali menjadi audiens'));
        }
        setSpeakerUserIds((prev) => {
          const next = new Set(prev);
          next.delete(event.userId);
          return next;
        });
      }
    };

    socket.on('COMMUNITY_STAGE_EVENT', handleStageEvent);
    return () => {
      socket.off('COMMUNITY_STAGE_EVENT', handleStageEvent);
    };
  }, [socket, channel.id, currentUser?.id, t]);

  // 4. Partition Real Speakers & Audience
  const { speakers, audience } = useMemo(() => {
    const spkList: StageParticipant[] = [];
    const audList: StageParticipant[] = [];

    // Local user
    if (userRole === 'moderator' || userRole === 'speaker') {
      spkList.push({
        id: currentUser?.id || 'usr_me',
        name: userName,
        avatar: currentUser?.imageUrl,
        isSpeaking: Boolean(isSpeakingLocal && !isMuted),
        isMuted,
        isCameraOn: !isVideoOff,
        isModerator: isColonyAdminOrOwner,
        isLocal: true,
        stream: localStream,
      });
    } else {
      audList.push({
        id: currentUser?.id || 'usr_me',
        name: userName,
        avatar: currentUser?.imageUrl,
        isHandRaised,
        isLocal: true,
      });
    }

    // Remote participants from WebRTC
    participants.forEach((p) => {
      const isPeerSpeaker =
        speakerUserIds.has(p.userId || p.socketId) ||
        (userRole === 'moderator' && participants.length <= 4); // Small stages treat connected users as speakers by default

      if (isPeerSpeaker) {
        spkList.push({
          id: p.socketId,
          name: p.userName,
          avatar: p.userAvatar,
          isSpeaking: Boolean(p.isSpeaking),
          isMuted: !p.hasAudio,
          isCameraOn: p.hasVideo,
          isModerator: false,
          isLocal: false,
          stream: p.stream,
        });
      } else {
        audList.push({
          id: p.socketId,
          name: p.userName,
          avatar: p.userAvatar,
          isHandRaised: raisedHandUserIds.has(p.userId || p.socketId),
          isLocal: false,
        });
      }
    });

    return { speakers: spkList, audience: audList };
  }, [
    userRole,
    currentUser?.id,
    currentUser?.imageUrl,
    userName,
    isSpeakingLocal,
    isMuted,
    isVideoOff,
    isColonyAdminOrOwner,
    localStream,
    isHandRaised,
    participants,
    speakerUserIds,
    raisedHandUserIds,
  ]);

  const activeSpeakingCount = useMemo(() => {
    return speakers.filter((s) => s.isSpeaking).length;
  }, [speakers]);

  // Discord Stage Quota Parity:
  // Free: 1,000 listeners (50 with video)
  // Lvl 2: 5,000 listeners (150 with video)
  // Lvl 3: 10,000 listeners (300 with video)
  const boostTier = activeColony?.boostTier || 0;
  const isVideoActiveOnStage = speakers.some((s) => s.isCameraOn) || isAnyoneScreenSharing;
  const maxStageAudience =
    boostTier >= 3
      ? isVideoActiveOnStage
        ? 300
        : 10000
      : boostTier >= 2
      ? isVideoActiveOnStage
        ? 150
        : 5000
      : isVideoActiveOnStage
      ? 50
      : 1000;

  const handleStageToggleVideo = () => {
    // Discord Hard-Cap Parity: Max 5 active speakers with video in a Stage
    const currentVideoSpeakers = speakers.filter((s) => s.isCameraOn && !s.isLocal).length;
    if (isVideoOff && currentVideoSpeakers >= 5) {
      toast.error(t('Batas pembicara video di Stage tercapai (Maksimal 5 pembicara dengan video)'));
      return;
    }
    handleToggleVideo();
  };

  // Ambient Music Lifecycle
  useEffect(() => {
    if (isMusicPlaying) {
      ambientSynth.start();
    } else {
      ambientSynth.stop();
    }
    return () => {
      ambientSynth.stop();
    };
  }, [isMusicPlaying]);

  const toggleMusic = () => {
    setIsMusicPlaying((prev) => !prev);
    toast.success(isMusicPlaying ? t('Musik latar dihentikan') : t('Musik latar dimainkan 🎵'));
  };

  const handlePromoteAudienceMember = (targetUserId: string, targetName: string) => {
    setSpeakerUserIds((prev) => new Set([...prev, targetUserId]));
    setRaisedHandUserIds((prev) => {
      const next = new Set(prev);
      next.delete(targetUserId);
      return next;
    });
    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_SPEAKER_PROMOTE',
      userId: targetUserId,
    });
    toast.success(t('{{name}} diundang ke panggung sebagai pembicara', { name: targetName }));
  };

  // Start Stage Action (Persisted to Database & Emitted via Socket)
  const handleStartStage = async () => {
    if (!newTopicInput.trim()) {
      toast.error(t('Topik Stage tidak boleh kosong'));
      return;
    }
    const finalTopic = newTopicInput.trim();
    setStageTopic(finalTopic);
    setStageStatus('live');
    setUserRole(isColonyAdminOrOwner ? 'moderator' : 'speaker');
    setIsStartStageModalOpen(false);

    try {
      await api.post(`/v1/colony/channels/${channel.id}/stage/start`, {
        topic: finalTopic,
        notifyEveryone,
      });
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_START',
      topic: finalTopic,
      startedBy: currentUser?.id,
      notifyEveryone,
    });

    toast.success(t('Stage berhasil dimulai! 🎙️'));
  };

  // End Stage Action (Persisted to Database & Emitted via Socket)
  const handleEndStage = async () => {
    setStageStatus('waiting');
    setIsEndStageModalOpen(false);
    ambientSynth.stop();
    setIsMusicPlaying(false);

    try {
      await api.post(`/v1/colony/channels/${channel.id}/stage/end`);
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_END',
    });

    toast.info(t('Stage telah diakhiri untuk semua orang'));
    onDisconnect?.();
  };

  // Request to speak toggle (Persisted to Database & Emitted via Socket)
  const handleToggleHandRaise = async () => {
    const next = !isHandRaised;
    setIsHandRaised(next);

    try {
      await api.post(`/v1/colony/channels/${channel.id}/stage/hand-raise`, {
        userId: currentUser?.id || 'usr_me',
        isHandRaised: next,
      });
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_HAND_RAISE',
      userId: currentUser?.id,
      isHandRaised: next,
    });

    toast.success(next ? t('Tangan diangkat! Moderator telah diberitahu ✋') : t('Batal mengangkat tangan'));
  };

  // Handle changing topic
  const handleSaveTopic = async () => {
    if (!newTopicInput.trim()) return;
    const finalTopic = newTopicInput.trim();
    setStageTopic(finalTopic);
    setIsChangeTopicModalOpen(false);

    try {
      await api.put(`/v1/colony/channels/${channel.id}/stage/topic`, {
        topic: finalTopic,
      });
    } catch {}

    socket?.emit('COMMUNITY_STAGE_EVENT', {
      channelId: channel.id,
      action: 'STAGE_TOPIC_CHANGE',
      topic: finalTopic,
    });

    toast.success(t('Topik Stage diperbarui!'));
  };

  return (
    <TooltipProvider>
      <div className="flex-1 min-h-0 flex flex-col h-full w-full bg-background text-foreground overflow-hidden relative select-none">
        {/* ───────────────────────────────────────────────────────────── */}
        {/* TOP BAR: Topic, Indicators & Chat Toggle                      */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div className={cn('h-12 border-b border-border flex items-center justify-between shrink-0 bg-background select-none z-10', CHANNEL_HORIZONTAL_PADDING)}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-bold text-foreground truncate">
              <Podcast className="w-4 h-4 text-primary shrink-0" />
              <span className="truncate">{stageStatus === 'live' ? stageTopic : channel.name}</span>
            </div>

            <div className="h-4 w-px bg-border hidden sm:block" />

            {/* Speaking / Audience indicators */}
            <div className="hidden sm:flex items-center gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Mic className="w-3.5 h-3.5 text-success-text" />
                <span>
                  {activeSpeakingCount > 0
                    ? t('{{count}} sedang berbicara', { count: activeSpeakingCount })
                    : t('0 sedang berbicara')}
                </span>
              </div>
              <div className="flex items-center gap-1 font-mono">
                <Users className="w-3.5 h-3.5 text-muted-foreground/60" />
                <span>{t('{{count}}/{{max}} pendengar', { count: audience.length, max: maxStageAudience })}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Hand Raise indicator / button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={handleToggleHandRaise}
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer',
                    isHandRaised
                      ? 'bg-warning/20 text-warning-text'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  <Hand className="w-4 h-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {isHandRaised ? t('Turunkan Tangan') : t('Request to Speak')}
              </TooltipContent>
            </Tooltip>

            {/* Chat Toggle button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleChat}
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer',
                    isChatOpen
                      ? 'bg-primary/20 text-primary'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {t('Buka Chat Saluran')}
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* MAIN BODY                                                     */}
        {/* Symmetrical horizontal & vertical rhythm with app bar         */}
        {/* ───────────────────────────────────────────────────────────── */}
        <div
          className={cn(
            'flex-1 min-h-0 overflow-y-auto max-lg:scrollbar-none custom-scrollbar flex flex-col',
            CHANNEL_HORIZONTAL_PADDING,
            CHANNEL_VERTICAL_PADDING,
          )}
        >
          {/* 1. WAITING STATE */}
          {stageStatus === 'waiting' && (
            <div className="w-full max-w-md mx-auto flex flex-col items-center text-center space-y-6 my-auto animate-in fade-in-50 duration-200">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  {t('Waiting for the Stage to start')}
                </h1>
                <p className="text-sm text-muted-foreground mt-1.5">
                  {t('What will you be talking about today?')}
                </p>
              </div>

              {/* Action Cards */}
              <div className="w-full space-y-2.5">
                {/* Card 1: Start the Stage */}
                <div
                  onClick={() => setIsStartStageModalOpen(true)}
                  className="w-full p-4 rounded-2xl bg-card hover:bg-muted/40 border border-border flex items-center justify-between gap-4 cursor-pointer transition-all text-left group shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Podcast className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                        {t('Start the Stage')}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {t('Pick a topic to start the conversation.')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
                </div>

                {/* Card 2: Create Event */}
                <div
                  onClick={() => {
                    onOpenServerEvents?.();
                  }}
                  className="w-full p-4 rounded-2xl bg-card hover:bg-muted/40 border border-border flex items-center justify-between gap-4 cursor-pointer transition-all text-left group shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-warning/10 text-warning-text flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground group-hover:text-warning-text transition-colors">
                        {t('Create Event')}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {t('Schedule a Stage for a future date.')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
                </div>

                {/* Card 3: Continue without starting */}
                <div
                  onClick={() => {
                    setStageStatus('live');
                    setUserRole('audience');
                    if (!isMuted) {
                      handleToggleMute();
                    }
                    socket?.emit('COMMUNITY_STAGE_EVENT', {
                      channelId: channel.id,
                      action: 'STAGE_SPEAKER_DEMOTE',
                      userId: currentUser?.id,
                    });
                    toast.success(t('Bergabung sebagai audiens'));
                  }}
                  className="w-full p-4 rounded-2xl bg-card hover:bg-muted/40 border border-border flex items-center justify-between gap-4 cursor-pointer transition-all text-left group shadow-xs"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-success/10 text-success-text flex items-center justify-center shrink-0">
                      <Mic className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-foreground group-hover:text-success-text transition-colors">
                        {t('Continue without starting')}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {t("For mic checks. Start when you're ready.")}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
                </div>
              </div>

              {/* Waiting User Status */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
                <CommunityAvatar
                  name={userName}
                  imageUrl={currentUser?.imageUrl}
                  size={20}
                />
                <span>{t('{{name}} is currently waiting', { name: userName })}</span>
              </div>
            </div>
          )}

          {/* 2. LIVE STAGE STATE */}
          {stageStatus === 'live' && (
            <div className="w-full max-w-4xl mx-auto flex-1 flex flex-col justify-start space-y-6 animate-in fade-in-50 duration-200">
              {/* Screen Share on Stage if active */}
              {isAnyoneScreenSharing && activeScreenStream && (
                <div className="w-full aspect-video max-h-[380px] rounded-2xl overflow-hidden bg-card border border-border shadow-2xl relative mb-4">
                  <ScreenVideoView stream={activeScreenStream} className="w-full h-full" />
                </div>
              )}

              {/* Speakers Section */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Mic className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Speakers — {{count}}', { count: speakers.length })}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
                  {speakers.map((speaker) => (
                    <div
                      key={speaker.id}
                      className={cn(
                        'aspect-[4/3] rounded-2xl bg-card hover:bg-muted/30 border transition-all p-4 flex flex-col items-center justify-center relative shadow-xs group overflow-hidden',
                        speaker.isCameraOn && speaker.isSpeaking
                          ? 'border-success ring-2 ring-success/20 shadow-success/20'
                          : 'border-border',
                      )}
                    >
                      {/* Video Stream or Avatar */}
                      {speaker.isCameraOn && speaker.stream && (!speaker.isLocal || showOwnCamera) ? (
                        <div className="absolute inset-0 rounded-2xl overflow-hidden">
                          {speaker.isLocal ? (
                            <LocalVideoView stream={speaker.stream} />
                          ) : (
                            <RemoteVideoView stream={speaker.stream} isMuted={speaker.isMuted} />
                          )}
                        </div>
                      ) : (
                        <div className="relative">
                          <CommunityAvatar
                            name={speaker.name}
                            imageUrl={speaker.avatar}
                            size={64}
                            className={cn(
                              'shrink-0 rounded-full transition-all aspect-square',
                              speaker.isSpeaking
                                ? 'ring-2 ring-success ring-offset-2 ring-offset-card shadow-xs'
                                : 'ring-1 ring-border/40',
                            )}
                          />
                        </div>
                      )}

                      {/* Name Tag */}
                      <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-background/80 backdrop-blur-sm border border-border/40 text-xs font-semibold text-foreground max-w-[80%] truncate z-10">
                        <DisplayNameText name={speaker.name} userId={speaker.id} className="truncate" />
                        {speaker.isMuted && <MicOff className="w-3 h-3 text-destructive shrink-0" />}
                      </div>

                      {/* Moderator Shield Badge */}
                      {speaker.isModerator && (
                        <div
                          className="absolute top-3 right-3 w-6 h-6 rounded-full bg-background/80 border border-border/40 text-primary flex items-center justify-center shadow z-10"
                          title={t('Stage Moderator')}
                        >
                          <Shield className="w-3.5 h-3.5 text-primary" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Audience Section */}
              <div className="space-y-3.5">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <Users className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Audience — {{count}}', { count: audience.length })}</span>
                </div>

                {audience.length > 0 ? (
                  <div className="flex flex-wrap gap-4 items-center">
                    {audience.map((member) => {
                      const canPromote = isColonyAdminOrOwner || userRole === 'moderator';
                      return (
                        <div
                          key={member.id}
                          onClick={() => {
                            if (canPromote && member.id !== currentUser?.id) {
                              handlePromoteAudienceMember(member.id, member.name);
                            }
                          }}
                          title={canPromote && member.id !== currentUser?.id ? t('Klik untuk jadikan pembicara') : member.name}
                          className={cn(
                            'flex flex-col items-center space-y-1.5 group',
                            canPromote && member.id !== currentUser?.id ? 'cursor-pointer' : 'cursor-default',
                          )}
                        >
                          <div className="relative">
                            <CommunityAvatar
                              name={member.name}
                              imageUrl={member.avatar}
                              size={44}
                            />
                            {member.isHandRaised && (
                              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-warning-solid text-warning-foreground flex items-center justify-center shadow text-xs">
                                ✋
                              </div>
                            )}
                          </div>
                          <DisplayNameText name={member.name} userId={member.id} className="text-xs text-muted-foreground group-hover:text-foreground transition-colors truncate max-w-[70px]" />
                          {canPromote && member.isHandRaised && member.id !== currentUser?.id && (
                            <span className="text-xss font-bold text-primary">
                              {t('Jadikan Pembicara')}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5 py-3 px-4 rounded-xl bg-card border border-border text-xs text-muted-foreground">
                    <Users className="w-4 h-4 text-muted-foreground/60 shrink-0" />
                    <span>{t('Belum ada audiens yang bergabung di panggung ini.')}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* BOTTOM CONTROL DOCK - Unified with Voice Channel (DRY)         */}
        {/* ───────────────────────────────────────────────────────────── */}
        <StageControlDock
          stageStatus={stageStatus}
          channel={channel}
          stageTopic={stageTopic}
          stageNotifMode={stageNotifMode}
          userRole={userRole}
          socket={socket}
          currentUser={currentUser}
          onDisconnect={onDisconnect}
          toggleMusic={toggleMusic}
          isMusicPlaying={isMusicPlaying}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          isScreenSharing={isScreenSharing}
          isHandRaised={isHandRaised}
          showOwnCamera={showOwnCamera}
          showMessagePreviews={showMessagePreviews}
          handleToggleMute={handleToggleMute}
          handleStageToggleVideo={handleStageToggleVideo}
          handleToggleScreenShare={handleToggleScreenShare}
          handleToggleHandRaise={handleToggleHandRaise}
          setIsChangeTopicModalOpen={setIsChangeTopicModalOpen}
          setIsEndStageModalOpen={setIsEndStageModalOpen}
          setNewTopicInput={setNewTopicInput}
          setStageNotifMode={setStageNotifMode}
          setUserRole={setUserRole}
          setShowOwnCamera={setShowOwnCamera}
          setShowMessagePreviews={setShowMessagePreviews}
        />

        {/* ───────────────────────────────────────────────────────────── */}
        {/* MODAL 1: START THE STAGE (MEDIUM DIALOG TEMPLATE)              */}
        {/* ───────────────────────────────────────────────────────────── */}
        <MediumDialog
          open={isStartStageModalOpen}
          onOpenChange={setIsStartStageModalOpen}
          title={t('What will you be talking about?')}
          description={t('Write a topic to start your Stage.')}
          icon={
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 shadow-xs">
              <Mic className="w-5 h-5" />
            </div>
          }
          confirmLabel={t('Start Stage')}
          cancelLabel={t('Batal')}
          onConfirm={handleStartStage}
        >
          <div className="space-y-4 py-1">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground flex items-center gap-1">
                <span>{t('Stage Topic')}</span> <span className="text-destructive">*</span>
              </label>
              <Input
                value={newTopicInput}
                onChange={(e) => setNewTopicInput(e.target.value)}
                placeholder={channel.topic || channel.description || t('Topik #{{channel}}', { channel: channel.name })}
                className="bg-card border-border text-foreground text-xs h-9 rounded-lg focus-visible:ring-primary"
                autoFocus
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Checkbox
                id="notify-everyone"
                checked={notifyEveryone}
                onCheckedChange={(c) => setNotifyEveryone(!!c)}
              />
              <label
                htmlFor="notify-everyone"
                className="text-xs text-foreground cursor-pointer font-medium select-none"
              >
                {t('Notify @everyone')}
              </label>
            </div>
          </div>
        </MediumDialog>

        {/* ───────────────────────────────────────────────────────────── */}
        {/* MODAL 2: END STAGE CONFIRMATION (SMALL DIALOG TEMPLATE)        */}
        {/* ───────────────────────────────────────────────────────────── */}
        <SmallDialog
          open={isEndStageModalOpen}
          onOpenChange={setIsEndStageModalOpen}
          title={t('Do you want to also end the Stage?')}
          titleClassName="text-base font-bold text-foreground"
          description={t('A Stage with no speakers will automatically end after a few minutes.')}
          confirmLabel={t('Disconnect and End')}
          cancelLabel={t('No, just disconnect quietly')}
          variant="destructive"
          onConfirm={handleEndStage}
          onClose={() => {
            setIsEndStageModalOpen(false);
            onDisconnect?.();
          }}
        />

        {/* ───────────────────────────────────────────────────────────── */}
        {/* MODAL 3: CHANGE THE TOPIC (MEDIUM DIALOG TEMPLATE)             */}
        {/* ───────────────────────────────────────────────────────────── */}
        <MediumDialog
          open={isChangeTopicModalOpen}
          onOpenChange={setIsChangeTopicModalOpen}
          title={t('Change the topic')}
          description={t('Update the live discussion topic for all audience members.')}
          icon={
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0 shadow-xs">
              <Podcast className="w-4 h-4" />
            </div>
          }
          confirmLabel={t('Simpan Topik')}
          cancelLabel={t('Batal')}
          onConfirm={handleSaveTopic}
        >
          <div className="space-y-1.5 py-1">
            <label className="text-xs font-semibold text-foreground block">
              {t('Topik Baru')}
            </label>
            <Input
              value={newTopicInput}
              onChange={(e) => setNewTopicInput(e.target.value)}
              placeholder={channel.topic || channel.description || t('Topik #{{channel}}', { channel: channel.name })}
              className="bg-card border-border text-foreground text-xs h-9 rounded-lg focus-visible:ring-primary"
              autoFocus
            />
          </div>
        </MediumDialog>

        {/* Continuous Audio Streams for Stage Participants */}
        {participants.map((p) => (
          <RemoteAudioView key={`stage-audio-${p.socketId}`} stream={p.stream} isMuted={!p.hasAudio} />
        ))}
      </div>
    </TooltipProvider>
  );
}
