import { createContext, useContext, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import type { Colony, ColonyChannel } from '@/core/types';
import { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';
import { useCallRecorder, type CallRecorderControls } from '@/shared/hooks/use-call-recorder';

export type CallSessionRuntime = ReturnType<typeof useCallWebRTC>;

export interface CallSessionValue {
  channelId: string | null;
  call: CallSessionRuntime | null;
  recorder: CallRecorderControls | null;
}

export interface CallSessionProviderProps {
  channel: ColonyChannel | null;
  activeColony?: Colony | null;
  currentUser: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  isPlusOrAbove: boolean;
  socket: Socket | null;
  initialAppId?: string | null;
  onToggleActivity?: (open?: boolean) => void;
  onActivityChange?: (appId: string | null) => void;
  children: ReactNode;
}

const EMPTY_SESSION: CallSessionValue = { channelId: null, call: null, recorder: null };

const CallSessionContext = createContext<CallSessionValue>(EMPTY_SESSION);

export function CallSessionProvider({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove,
  socket,
  initialAppId,
  onToggleActivity,
  onActivityChange,
  children,
}: CallSessionProviderProps) {
  if (!channel) {
    return (
      <CallSessionContext.Provider value={EMPTY_SESSION}>{children}</CallSessionContext.Provider>
    );
  }
  return (
    <ActiveCallSessionProvider
      channel={channel}
      activeColony={activeColony}
      currentUser={currentUser}
      isPlusOrAbove={isPlusOrAbove}
      socket={socket}
      initialAppId={initialAppId}
      onToggleActivity={onToggleActivity}
      onActivityChange={onActivityChange}
    >
      {children}
    </ActiveCallSessionProvider>
  );
}

export function useCallSession(): CallSessionValue {
  return useContext(CallSessionContext);
}

function ActiveCallSessionProvider({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove,
  socket,
  initialAppId,
  onToggleActivity,
  onActivityChange,
  children,
}: CallSessionProviderProps & { channel: ColonyChannel }) {
  const call = useCallWebRTC({
    channel,
    activeColony,
    currentUser,
    isPlusOrAbove,
    socket,
    isCallActive: true,
    initialAppId,
    onToggleActivity,
    onActivityChange,
  });

  const recorder = useCallRecorder({
    participants: call.participants,
    channelId: channel.id,
    channelName: channel.name,
    socket,
    currentUserId: currentUser?.id,
    currentUserName: call.currentUserName,
  });

  return (
    <CallSessionContext.Provider value={{ channelId: channel.id, call, recorder }}>
      {children}
    </CallSessionContext.Provider>
  );
}
