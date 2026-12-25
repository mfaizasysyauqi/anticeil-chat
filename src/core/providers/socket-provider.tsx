import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { eventBus } from '@/core/events/eventBus';
import { getAuthToken, hasSessionHint } from '@/core/network/api';
import { isOverlayWindowMode } from '@/shared/utils/overlay-window';

export const ORACLE_VM_REALTIME_URL =
  (import.meta.env.VITE_ORACLE_REALTIME_URL as string | undefined) ||
  (import.meta.env.DEV ? 'http://localhost:3000' : typeof window !== 'undefined' ? window.location.origin : '');

const socket: Socket = io(ORACLE_VM_REALTIME_URL, {
  transports: ['websocket', 'polling'],
  path: '/api/socket.io',
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 2000,
  reconnectionDelayMax: 30000,
  randomizationFactor: 0.5,
  timeout: 20000,
  withCredentials: true,
});

export type SocketContextType = {
  socket: Socket;
  isPlanPlusOrAbove: boolean;
  isConnected: boolean;
  oracleVmUrl: string;
};

const SocketContext = createContext<SocketContextType>({
  socket,
  isPlanPlusOrAbove: true,
  isConnected: false,
  oracleVmUrl: ORACLE_VM_REALTIME_URL,
});

export const getSocket = (): Socket => socket;

export const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [isConnected, setIsConnected] = useState(socket.connected);

  useEffect(() => {
    const onConnect = () => {
      setIsConnected(true);
      eventBus.emit('realtime:connected', { sid: socket.id ?? '' });
    };
    const onDisconnect = (reason: string) => {
      setIsConnected(false);
      eventBus.emit('realtime:disconnected', { reason });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    const syncConnection = () => {
      if (isOverlayWindowMode()) return;
      const token = getAuthToken();
      const projectId = localStorage.getItem('projectId') || 'default';

      if (hasSessionHint()) {
        socket.auth = {
          ...(token ? { token } : {}),
          projectId,
        };
        if (!socket.connected) {
          socket.connect();
        }
      } else {
        if (socket.connected) {
          socket.disconnect();
        }
        setIsConnected(false);
      }
    };

    const handleFocusOrOnline = () => {
      if (!socket.connected) {
        syncConnection();
      }
    };

    syncConnection();
    const unsubscribeSession = eventBus.on('auth:session-changed', syncConnection);
    window.addEventListener('storage', syncConnection);
    window.addEventListener('focus', handleFocusOrOnline);
    window.addEventListener('online', handleFocusOrOnline);
    window.addEventListener('visibilitychange', handleFocusOrOnline);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      unsubscribeSession();
      window.removeEventListener('storage', syncConnection);
      window.removeEventListener('focus', handleFocusOrOnline);
      window.removeEventListener('online', handleFocusOrOnline);
      window.removeEventListener('visibilitychange', handleFocusOrOnline);
    };
  }, []);

  return (
    <SocketContext.Provider
      value={{
        socket,
        isPlanPlusOrAbove: true,
        isConnected,
        oracleVmUrl: ORACLE_VM_REALTIME_URL,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocketContext = () => useContext(SocketContext);
export const useSocket = () => useContext(SocketContext).socket;

if (import.meta.hot) {
  import.meta.hot.invalidate();
}
