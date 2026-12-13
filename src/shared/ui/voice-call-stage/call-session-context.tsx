import { createContext, useContext, type ReactNode } from 'react';
import type { Socket } from 'socket.io-client';
import type { Colony, ColonyChannel } from '@/core/types';
import { useCallWebRTC } from '@/shared/hooks/use-call-webrtc';

export type CallSessionRuntime = ReturnType<typeof useCallWebRTC>;

export interface CallSessionValue {
  channelId: string | null;
  call: CallSessionRuntime | null;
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
  children: ReactNode;
}

const EMPTY_SESSION: CallSessionValue = { channelId: null, call: null };

const CallSessionContext = createContext<CallSessionValue>(EMPTY_SESSION);

export function CallSessionProvider({
  channel,
  activeColony,
  currentUser,
  isPlusOrAbove,
  socket,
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
  children,
}: CallSessionProviderProps & { channel: ColonyChannel }) {
  const call = useCallWebRTC({
    channel,
    activeColony,
    currentUser,
    isPlusOrAbove,
    socket,
    isCallActive: true,
    initialAppId: null,
  });

  return (
    <CallSessionContext.Provider value={{ channelId: channel.id, call }}>
      {children}
    </CallSessionContext.Provider>
  );
}
