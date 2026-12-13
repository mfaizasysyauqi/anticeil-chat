import { useAuthSession } from '@/shared/hooks/use-auth-session';
import { useState, useRef, useMemo, useCallback, useEffect, type Dispatch, type SetStateAction } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/core/i18n/index';
import { useTheme } from '@/core/theme/index';
import { useSocket } from '@/core/providers/socket-provider';
import { useVoiceCallState } from '@/shared/hooks/use-voice-call-state';
import { DEFAULT_COLONIES } from '@/features/chat/data/chat-defaults';
import type { ColonyAttachment, ColonyMessage } from '@/core/types';
import { useColonyData } from '@/features/chat/presentation/hooks/use-colony-data';
import { useColonyPageContext } from '@/features/chat/presentation/hooks/use-colony-page-context';

export function useColonyPageShell() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [isAddFriendDialogOpen, setIsAddFriendDialogOpen] = useState(false);
  const openCreateColonyRef = useRef<() => void>(() => {});

  const {
    colonies,
    setColonies,
    activeColonyId,
    setActiveColonyId,
    channels,
    setChannels,
    activeChannelId,
    setActiveChannelId,
    members,
    setMembers,
    activeColony,
  } = useColonyData({
    onOpenCreateColony: () => openCreateColonyRef.current?.(),
    onOpenAddFriend: () => setIsAddFriendDialogOpen(true),
  });

  const authSession = useAuthSession({
    t,
    onResetAppState: () => {
      setColonies(DEFAULT_COLONIES);
      setChannels([]);
      setMembers([]);
      setMessagesMap({});
      setActiveColonyId('anticeil');
      setActiveChannelId('');
    },
  });
  const { currentUser } = authSession;

  const [subscriptionPlan, setSubscriptionPlan] = useState<string>('free');
  const platform: any = useMemo(() => ({ name: 'Anticeil', plan: { plan: subscriptionPlan } }), [subscriptionPlan]);
  const isPlusOrAbove = subscriptionPlan !== 'free' && subscriptionPlan !== 'none' && Boolean(subscriptionPlan);
  const socket = useSocket();

  const voiceCallState = useVoiceCallState({ socket });

  const activeCallChannelIdRef = useRef<string | null>(voiceCallState.activeCallChannelId);
  useEffect(() => {
    activeCallChannelIdRef.current = voiceCallState.activeCallChannelId;
  }, [voiceCallState.activeCallChannelId]);

  const setActiveCallChannelId = useCallback(
    (id: string | null) => {
      activeCallChannelIdRef.current = id;
      voiceCallState.setActiveCallChannelId(id);
    },
    [voiceCallState.setActiveCallChannelId],
  );

  const setActiveChannelIdPreservingCall = useCallback<Dispatch<SetStateAction<string>>>(
    (value) => {
      const id = typeof value === 'function' ? value(activeChannelId) : value;
      const callChannelId = activeCallChannelIdRef.current;
      const targetChannel = channels.find((channel) => channel.id === id);
      const isTargetCallChannel = targetChannel?.type === 'voice' || targetChannel?.type === 'stage';
      if (callChannelId && id !== callChannelId && !isTargetCallChannel) {
        voiceCallState.setIsCallPiP(true);
      }
      if (callChannelId && id === callChannelId && voiceCallState.isCallPiP) {
        voiceCallState.setSelectedActivityAppId(null);
      }
      setActiveChannelId(value);
    },
    [
      activeChannelId,
      channels,
      setActiveChannelId,
      voiceCallState.isCallPiP,
      voiceCallState.setIsCallPiP,
      voiceCallState.setSelectedActivityAppId,
    ],
  );

  const [replyingToMessage, setReplyingToMessage] = useState<ColonyMessage | null>(null);
  const [messagesMap, setMessagesMap] = useState<Record<string, ColonyMessage[]>>({});

  const [inputText, setInputText] = useState('');
  const [stagedAttachments, setStagedAttachments] = useState<ColonyAttachment[]>([]);
  const stagedAttachment = stagedAttachments[0] || null;
  const setStagedAttachment = useCallback((att: ColonyAttachment | null) => {
    if (att) setStagedAttachments([att]);
    else setStagedAttachments([]);
  }, []);
  const [showMemberList, setShowMemberList] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isTemplatePopoverOpen, setIsTemplatePopoverOpen] = useState(false);

  const pageContext = useColonyPageContext({
    colonies,
    setColonies,
    channels,
    setChannels,
    members,
    setMembers,
    activeColony,
    activeColonyId,
    setActiveColonyId,
    activeChannelId,
    setActiveChannelId: setActiveChannelIdPreservingCall,
    activeCallChannelId: voiceCallState.activeCallChannelId,
    setActiveCallChannelId,
    setIsCallPiP: voiceCallState.setIsCallPiP,
    selectedActivityAppId: voiceCallState.selectedActivityAppId,
    setSelectedActivityAppId: voiceCallState.setSelectedActivityAppId,
    isActivityOpen: voiceCallState.isActivityOpen,
    setIsActivityOpen: voiceCallState.setIsActivityOpen,
    currentUser,
    socket,
    t,
    setMessagesMap,
  });

  return {
    ...pageContext,
    ...authSession,
    ...voiceCallState,
    setActiveCallChannelId,
    t,
    theme,
    setTheme,
    navigate,
    isAddFriendDialogOpen,
    setIsAddFriendDialogOpen,
    openCreateColonyRef,
    colonies,
    setColonies,
    activeColonyId,
    setActiveColonyId,
    channels,
    setChannels,
    activeChannelId,
    setActiveChannelId: setActiveChannelIdPreservingCall,
    members,
    setMembers,
    activeColony,
    subscriptionPlan,
    setSubscriptionPlan,
    platform,
    isPlusOrAbove,
    socket,
    replyingToMessage,
    setReplyingToMessage,
    messagesMap,
    setMessagesMap,
    inputText,
    setInputText,
    stagedAttachments,
    setStagedAttachments,
    stagedAttachment,
    setStagedAttachment,
    showMemberList,
    setShowMemberList,
    searchQuery,
    setSearchQuery,
    isTemplatePopoverOpen,
    setIsTemplatePopoverOpen,
  };
}
