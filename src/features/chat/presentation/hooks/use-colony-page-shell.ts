import { useAuthSession } from '@/features/auth/index';
import { useState, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '@/core/i18n/index';
import { useTheme } from '@/core/theme/index';
import { useSocket } from '@/core/providers/socket-provider';
import { useVoiceCallState } from '@/features/voice/index';
import { DEFAULT_COLONIES } from '@/features/chat/data/chat-defaults';
import type { ColonyAttachment, ColonyMessage } from '@/features/chat/domain/entities/chat-types';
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
    setActiveChannelId,
    activeCallChannelId: voiceCallState.activeCallChannelId,
    setActiveCallChannelId: voiceCallState.setActiveCallChannelId,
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
    setActiveChannelId,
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
